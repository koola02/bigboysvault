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
  /* A link on words is in the text as [words](https://…), so it goes along wherever the text goes. untie(): the words alone, and where the links are ([from, to, address]); tie(): the text again; bare(): only the words;
     held(): something done to a text in which each link counts as one letter. */
  const TIED = /\[((?:[^[\]\n]|\[[^[\]\n]*\])+)\]\((https?:\/\/[^\s()<>"]+)\)/g;
  function untie(t) { const s = String(t == null ? '' : t), runs = []; let text = '', at = 0; for (const m of s.matchAll(TIED)) { text += s.slice(at, m.index); runs.push([text.length, text.length + m[1].length, m[2]]); text += m[1]; at = m.index + m[0].length; } return { text: text + s.slice(at), runs }; }
  const ties = (w) => /^(?:[^[\]\n]|\[[^[\]\n]*\])+$/.test(w), bare = (t) => untie(t).text;
  function tie(text, runs) { let out = '', at = 0; runs.forEach(([a, b, u]) => { const w = text.slice(a, b); if (a < at || !ties(w)) return; out += `${text.slice(at, a)}[${w}](${u})`; at = b; }); return out + text.slice(at); }
  const HELD = 0xE000, back = (t, l) => t.replace(/[\uE000-\uF8FF]/g, (x) => l[x.charCodeAt(0) - HELD] || x), hold = (t, l) => String(t == null ? '' : t).replace(TIED, (m) => String.fromCharCode(HELD + l.push(m) - 1)), held = (t, f) => { const l = []; return back(f(hold(t, l)), l); };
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
    for (const t of bare(text).split('\n').map((x) => squash(x.trim().replace(/\t+/g, ' - ')).replace(/^(?:[-–—•*★>]|\d{1,3}[.)])\s*/, '').replace(/\s+[-–—]$/, ''))) {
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
  const HEADS = /^(SLs on shift|FPOC|POC|Planned\/Unplanned Leaves|Total HC|MULTI QUEUE TASK|VR POC|LIVE CHAT RV|RDOT)\s*:\s*(.*)$/i, HEAD = /^([a-z][^:]{1,40}):(?:\s+(\d+))?$/i, SLS = 'sls on shift', AWAY = 'planned/unplanned leaves', HC = 'total hc', MULTI = 'multi queue task', APART = 'under the line', LINE1 = '--------------------';      // (under a line after the leaves: who is away without being on leave, like LOA and offset)
  const whose = (l) => key(squash(bare(l)).replace(/^(?:[-–—•*★>]|\d{1,3}[.)])\s*/, '').replace(/\s+[-–—(].*$/, '')), listed = (t) => squash(bare(t)).split(/\s*,\s*/).filter((x) => x && !/^n\/?a$/i.test(x));
  function parts(text) {
    const out = [{ name: '', lines: [] }];
    for (const l of text.split('\n')) { const t = squash(l), m = HEADS.exec(t) || HEAD.exec(t); if (/^[-_–—]{5,}$/.test(t) && !out.some((x) => x.name === HC || x.name === APART)) out.push({ name: APART, head: l.trimEnd(), rest: '', lines: [] }); else if (m) out.push({ name: key(m[1]), head: l.trimEnd(), rest: (m[2] || '').trim(), lines: [] }); else out[out.length - 1].lines.push(l); }
    return out;
  }
  const whole = (l) => l.flatMap((x) => (x.head == null ? x.lines : [x.head, ...x.lines])).join('\n'), headed = (l, name) => l.find((x) => x.name === name);
  // Who is under a heading. A line after an empty one is a note, but for somebody of the team. `at`: { team: the names known, skip: those the total leaves out }
  function namesIn(x, at) {
    const out = new Set(); let gap = false;
    for (const l of x.lines) { const k = whose(l); if (!l.trim()) gap = out.size > 0; else if (k && (at.team.has(k) || (!gap && !/:(\s|$)/.test(l)))) out.add(k); }
    return out;
  }
  const atWork = (l, at) => new Set(l.flatMap((x) => (['', SLS, AWAY, APART, HC, 'poc'].includes(x.name) ? [] : [...(x.name === 'fpoc' ? listed(x.rest).map(key) : []), ...namesIn(x, at)])).filter((k) => !at.skip.has(k)));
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
        mine.lines = mine.lines.filter((l) => { const k = whose(l); return !k || !((old.has(k) && !next.has(k)) || (name !== AWAY && name !== APART && gone.has(k))); }).map((l) => { const k = whose(l); return old.get(k) === l && next.has(k) ? next.get(k) : l; });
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
  function tidy(t) { return held(t, tidy1); }
  function tidy1(t) {
    const STATE = /(on hold|pending|escalated|open|new)\s*[-:]?\s*(\d+(?:,\d{3})*)?/gi;      // (a count that isn't filled in yet keeps its place in the line)
    return under(t, /^queues? backlog summary:?$/i).split('\n').filter((l) => l.trim()).map((l) => {
      const x = l.trim().replace(/^-\s+/, ''), of = /^\|/.test(x) ? [] : [...x.matchAll(STATE)]; if (of.some((m) => m[2] || /[-:]/.test(m[0])) && !x.replace(STATE, '').replace(/[\s|,-]/g, '')) return `   ${of.map((m) => `${m[1][0].toUpperCase()}${m[1].slice(1).toLowerCase()}:${m[2] ? ` ${m[2]}` : ''}`).join(' | ')}`;
      return squash(x).replace(/^\|\s*([^:]+?)\s*:\s*/, '• $1: ').trimEnd();
    }).join('\n').replace(/\n(?=[^•\s])/g, '\n\n');
  }
  /* The attendance in a few sentences. The wording is the trainer's own (`starts.narrative`); in it these are filled in, with "No" for nothing: [Live Chat] [Leaves] [Kinds] [Lates] [OB] [Lost] [PM].
     Under the sentence of the leaves, of the lates and of the overbreaks: who (`who`), a line for each. */
  const TOLD = 'Team Attendance\n• [Live Chat] agent(s) on Live Chat\n• [Leaves] agent(s) on leave ([Kinds])\n• [Lates] late login(s) in the [PM] shift.\n• [OB] overbreak(s) in the [PM] shift.\n• Lost: [Lost] mins';
  const ONES = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'], TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
  const inWords = (n) => (n < 20 ? ONES[n] : n < 100 ? TENS[Math.floor(n / 10)] + (n % 10 ? `-${ONES[n % 10]}` : '') : ''), told = (n) => (!n ? 'no' : n < 100 ? `${inWords(n)} (${n})` : String(n));
  function narrate(wording, v) {
    const put = { 'live chat': told(v.chat), leaves: told(v.leaves), kinds: v.kinds, lates: told(v.lates), ob: told(v.ob), lost: String(v.lost), pm: v.pm }, left = { ...(v.who || {}) };
    const under1 = (l) => [['leaves', /\[(leaves|kinds)\]/i], ['lates', /\[lates\]/i], ['ob', /\[ob\]/i]].flatMap(([k, f]) => { const x = f.test(l) && left[k]; if (!x) return []; delete left[k]; return x; });
    return (wording.trim() ? wording : TOLD).split('\n').map((l) => l.replace(v.kinds ? /$^/ : /\s*\(\s*\[kinds\]\s*\)/gi, '').replace(/\[(live chat|leaves|kinds|lates|ob|lost|pm)\]/gi, (_, k, i) => { const t = put[k.toLowerCase()]; return /[a-z0-9]/i.test(l.slice(0, i)) ? t : t.charAt(0).toUpperCase() + t.slice(1); }).trimEnd() + under1(l).map((x) => `\n${x}`).join('')).join('\n');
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
    const pm = v.shift === 'PM', of = d.hours.find((h) => !h.lead && h.pm === pm), who = { leaves: x.leaves.filter((y) => SUDDEN.test(y.beside)), lates, ob }, late = lates.reduce((a, y) => a + lateBy(y, y.p && y.p.from != null ? y.p.from : of ? of.from : pm ? 1200 : 480), 0);
    // (somebody who was written in it by hand already isn't in it a second time)
    const based = typed.narr ? typed.narr.base.split('\n') : [], as = (y) => `${y.p ? y.p.name : y.name} ${SUDDEN.test(y.beside) ? 'away' : mins(y)}`, own = new Set((typed.narr ? typed.narr.text.split('\n') : []).filter((l) => !based.includes(l)).flatMap((l) => names(all, l)).filter((y) => y.p).map(as));
    const says = (w) => narrate((d.starts && d.starts.narrative) || '', { chat: x.n.chat, leaves: x.leaves.length, kinds: [...kinds].map(([k, n]) => `${n} ${k}`).join(', '), lates: lates.length, ob: ob.length, lost: lost + late, pm: v.shift, who: w }), lines = (skip) => Object.fromEntries(Object.entries(who).map(([k, l]) => [k, l.filter((y) => !skip || !own.has(as(y)) || based.includes(withTeam(y))).map(withTeam)])), tale = says(lines());
    const narr = { auto: tale, ...(typed.narr ? (says() === tale && based.length === tale.split('\n').length ? renew : weave)(typed.narr, says(lines(true))) : { text: tale, left: [] }) };
    const auto = ['ENDORSEMENT REPORT', x.title, '', `SLs on shift: ${x.leads.join(', ') || 'NA'}`, `FPOC: ${x.fpoc.join(', ') || 'NA'}`, ...(x.poc.length ? [`POC: ${x.poc.join(', ')}`] : []), `Total headcount: ${x.total}`, tasks, '', RULE, ...narr.text.split('\n'),
      '', RULE, 'ATTENDANCE', '', ...list('Planned/Unplanned Leaves', x.leaves.map((y) => y.line)), ...(x.others.length ? ['', LINE1, ...x.others.map((y) => `• ${y.line}`)] : []), '', ...list('Late Logins', lates.map(withTeam)), '', ...list('Overbreaks', ob.map(withTeam)), ...piece('HUDDLE UPDATES & ACTIVITIES', huddle), ...piece('FYIs ON SLs END', fyi.trim() ? fyi : '• None'), ...piece('OTHER ISSUES/NOTABLES', notable), ...piece('TASK ALLOCATION', tasksOf(x.text)), ...piece('QUEUES BACKLOG SUMMARY', backlog || '• None')].join('\n'), w = typed.ends ? weave(typed.ends, auto) : { text: auto, left: [] };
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
    const day = new Date(`${date}T00:00:00Z`), team = d.people.filter((p) => !p.off), due = team.filter((p) => p.shift === half && p.days & (1 << day.getUTCDay())), [others, onLeave, vr, rdot, forDay] = ['others', 'leaves', 'vr', 'rdot', 'poc'].map((k) => names(team, typed[k]).map((x) => (k === 'others' || (k === 'leaves' && SUDDEN.test(x.beside)) ? { ...x, line: withTeam(x) } : x))), aside = new Set(others.map((x) => key(x.name))), leaves = onLeave.filter((x) => !aside.has(key(x.name)));      // (`others`: LOA, offset and the like, neither at work nor on leave, the whole day)
    const away = new Set([...leaves.filter((x) => !x.half), ...others].map((x) => x.p)), on = due.filter((p) => !away.has(p)), agents = on.filter((p) => !p.lead).sort((a, b) => a.name.localeCompare(b.name)), poc = new Set(vr.map((x) => x.p)), task = (p) => taskOn(p, day.getUTCDay()), by = (t) => agents.filter((p) => task(p) === t).map((p) => p.name);
    const bosses = on.filter((p) => p.lead).sort((a, b) => (b.id === d.me) - (a.id === d.me) || a.name.localeCompare(b.name)), leads = bosses.map((p) => p.name.split(' ')[0]), fpoc = by('fpoc'), multi = agents.filter((p) => !task(p) && !poc.has(p)).map((p) => p.name), chat = by('chat'), more = rdot.filter((x) => !aside.has(key(x.name)) && (!x.p || !on.includes(x.p)));
    const some = (name, l) => (l.length ? ['', `${name}: ${l.length}`, ...l.map((x) => x.line || x)] : []), total = agents.length + more.filter((x) => !x.p || !x.p.lead).length;
    const title = `${day.toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })} | ${half === 'PM' ? 'GY' : 'AM'} Shift`, text = [title, '', `SLs on shift: ${leads.join(' ') || 'NA'}`, '', `FPOC: ${fpoc.join(', ') || 'NA'}`, ...(forDay.length ? [`POC: ${forDay.map((x) => x.line).join(', ')}`] : []), ...some('Planned/Unplanned Leaves', leaves), ...(others.length ? ['', LINE1, ...others.map((x) => x.line)] : []), '', `Total HC: ${total}`, '', `MULTI QUEUE TASK: ${multi.length}`, ...multi, ...some('VR POC', vr), '', `LIVE CHAT RV: ${chat.length}`, ...chat, ...some('RDOT', rdot)].join('\n');
    const tell = (l, f, why) => { const x = l.filter(f).map((y) => y.name); return x.length ? [`${why}: ${x.join(', ')}`] : []; }, strange = (l) => tell(l, (x) => !x.p, 'Not on your team list'), extra = new Set(more.map((x) => x.p)), apart = (l) => tell(l, (x) => aside.has(key(x.name)), 'Also in LOA, Offset And Others'), gone = (x) => x.p && away.has(x.p) && !aside.has(key(x.name));
    const odd = { others: [...strange(others), ...tell(others, (x) => x.p && !due.includes(x.p), 'No shift that day anyway')], poc: [...strange(forDay), ...apart(forDay), ...tell(forDay, gone, 'On leave'), ...tell(forDay, (x) => x.p && !away.has(x.p) && !on.includes(x.p) && !extra.has(x.p), 'No shift that day')], leaves: [...strange(leaves), ...apart(onLeave), ...tell(leaves, (x) => x.p && !due.includes(x.p), 'No shift that day anyway')], vr: [...strange(vr), ...apart(vr), ...tell(vr, gone, 'On leave'), ...tell(vr, (x) => x.p && !away.has(x.p) && !on.includes(x.p) && !extra.has(x.p), 'No shift that day, so not in the total')], rdot: [...strange(rdot), ...apart(rdot), ...tell(rdot, (x) => x.p && on.includes(x.p), 'Has a shift already, so not counted twice')] };
    const made = { text, auto: text, title, total, leads, fpoc, poc: forDay.map((x) => x.line), leaves, others, n: { multi: multi.length, vr: vr.length, chat: chat.length, rdot: rdot.length }, multi, chat, vr: vr.map((x) => x.line), rdot: rdot.map((x) => x.line), count: { others: others.length, poc: forDay.length, leaves: leaves.length, vr: vr.length, rdot: rdot.length }, unknown: Object.fromEntries([['others', others], ['poc', forDay], ['leaves', leaves], ['vr', vr], ['rdot', rdot]].map(([k, l]) => [k, l.filter((x) => !x.p).length])), odd };
    const at = { team: new Set(d.people.flatMap((p) => [key(p.name), key(p.alias)]).filter(Boolean)), skip: new Set([...vr.filter((x) => x.p && !away.has(x.p) && !on.includes(x.p) && !extra.has(x.p)), ...more.filter((x) => x.p && x.p.lead), ...rdot.filter((x) => aside.has(key(x.name)))].map((x) => key(x.name))) };
    let sls = [...bosses.filter((p) => p.id !== d.me), ...bosses.filter((p) => p.id === d.me)], pocs = agents.filter((p) => p.task === 'fpoc'), day1 = forDay.map((x) => x.p || { name: x.name });
    // changed by hand: everything that is made from the report is made from that
    if (typed.edit) {
      const t = carry(typed.edit, text, at), l = parts(t), own = parts(text), of = (name) => headed(l, name), rest = (name) => { const x = of(name); return x ? x.rest : ''; }, n = (name) => { const x = of(name); return x ? (/^\d+/.test(x.rest) ? parseInt(x.rest, 10) : namesIn(x, at).size) : 0; }, same = (name) => rest(name) === (headed(own, name) || { rest: '' }).rest;
      Object.assign(made, { text: t, title: (l[0].lines.find((x) => x.trim()) || title).trim(), total: of(HC) ? n(HC) : total, leaves: of(AWAY) ? names(team, of(AWAY).lines.join('\n')) : [], others: of(APART) ? names(team, of(APART).lines.join('\n')) : [], n: { multi: n(MULTI), vr: n('vr poc'), chat: n('live chat rv'), rdot: n('rdot') } });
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
    for (const l of tidy(bare(text)).split('\n')) {
      const t = l.trim(), under1 = last && /^\s/.test(l), as = /\bas of\s+(.+?)\s*:?$/i.exec(t), one = !under1 && !as && /^(?:•\s*)?([^:•]{1,60}):\s*([\d,]*)(?:\s+[^:]*)?$/.exec(t), two = /^(?:•\s*)?([^:•]{1,80}):.*\bend(?:ing)? count\s*\(?\s*([\d,]+)/i.exec(t);
      if (two) { last = [two[1].trim(), two[2].replace(/,/g, '')]; out.more.push(last); } else if (as && !out.at) out.at = as[1]; else if (last && t && !one) last.push(t); else if (one) { last = null; if (one[2] || !/\b(?:status|summary)\b/i.test(one[1])) out.rows.push([squash(one[1]), one[2].replace(/,/g, '')]); }
    }
    return out;
  }
  /* A text with the places where only a number is typed: { lines: each an array of words and of places ({ v, time }) in turn }. A place is the number after "Name:", after "Pending -" and in "Start Count (8)", also while
     it is empty, and the time after "as of". Times ("8:15 PM") and what is said in a sentence are no places. */
  const COUNTS = /((?:on hold|pending|escalated|open|new)(?:\s*[-:][ \t]*|[ \t]+(?=\d|\||$))|\bcount\s*:?\s*\([ \t]*|[^\d\s:]\s*:[ \t]*)([\d,]*)/gi;
  function places(text) {
    const ties1 = []; return hold(text, ties1).split('\n').map((l) => {
      const as = /^(.*\bas of[ \t]*)(.{0,14}?)([ \t]*:?[ \t]*)$/i.exec(l); if (as) return [as[1], { v: as[2].trim(), time: true }, as[3]];
      const out = []; let from = 0;
      for (const m of l.matchAll(COUNTS)) {
        const end = m.index + m[0].length, rest = l.slice(end), state = /^(?:on hold|pending|escalated|open|new)/i.test(m[1]) && !/[a-z]/i.test(l[m.index - 1] || ''), count = /\($|\([ \t]+$/.test(m[1]);
        if (state && !/[-:]/.test(m[1]) && !(/^\W*(?:on hold|pending|escalated|open|new)\b/i.test(l) && /^\s*(?:$|[|,]|(?:on hold|pending|escalated|open|new)\b)/i.test(rest))) continue;      // ("New 0", only in a line of counts)
        if (!(m[2] ? !/^(?::?\d|\s*[ap]m\b|[./-]\d)/i.test(rest) : count ? /^\s*\)/.test(rest) : state ? /^\s*(?:$|[|,]|(?:on hold|pending|escalated|open|new)\b)/i.test(rest) : /^\s*(?:$|\|)/.test(rest) && !/\b(?:status|summary)\b/i.test(l) && l.length < 80)) continue;
        out.push(l.slice(from, end - m[2].length), { v: m[2] }); from = end;
      }
      return [...out, l.slice(from)];
    }).map((l) => l.map((x) => (typeof x === 'string' ? back(x, ties1) : x)));
  }
  const placed = (lines) => lines.map((l) => l.map((x, i) => (typeof x === 'string' ? x : x.set && x.v && /[^\s(]$/.test(l[i - 1]) ? ` ${x.v}` : x.v)).join('')).join('\n');
  /* What each slide says, in the order it is talked about: the queues at the two checks, who was there, the attendance in a few sentences, who was late, the huddle, the FYIs, the issues. What is empty isn't in it, but for the attendance, the lates and the OB: those are always talked about. `x`: the report; `e`: the endorsement;
     `kept.first`: the numbers of the first check, typed on the slide itself. */
  function deck(v, x, e, kept = {}) {
    e = { ...e, narr: { ...e.narr, text: bare(e.narr.text) }, parts: Object.fromEntries(Object.entries(e.parts).map(([k, t]) => [k, typeof t === 'string' ? bare(t) : t])) };
    const list = (l) => l.join('\n'), pm = v.shift === 'PM', said = (n) => `${n} min${n === 1 ? '' : 's'}`, slide = (id, title, parts, fig) => { const l = parts.filter((p) => (p.text || '').trim()).map((p) => ({ num: '', ...p })), f = fig && fig.num ? fig : null; return { id, title, parts: l.length || !f ? l : [{ text: '', ...f }], fig: l.length ? f : null }; };
    const q = queuesIn(e.parts.backlog), first = kept.first || {}, names = [...new Set([...q.rows.map((r) => r[0]), ...Object.keys(first)])], i = e.parts.huddle.search(/^.*\btopics? discussed\b.*$/im), topics = i < 0 ? '' : e.parts.huddle.slice(i).replace(/^.*\n?/, '').trim(), lost = e.lost + e.late;
    return [
      { id: 'queues', title: 'SF Queues Backlog', parts: [], queues: { at: [`9:00 ${pm ? 'PM' : 'AM'}`, q.at || `6:45 ${pm ? 'AM' : 'PM'}`], rows: names.map((n) => [n, first[n] || '', (q.rows.find((r) => r[0] === n) || [])[1] || '']) } },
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
  window.shiftDesk = { report, queuesIn, places, placed, untie, tie, bare, deck, pasted, breaks, endorse, withTeam, weave, renew, narrate, lateBy, tidy, shiftFor, names, find, days, hours, shift, spell, nowIs };      // (for the checks: tests/browser/shift-desk.mjs)

  // ---------------------------------------------------------------- the page
  const root = $('shiftDesk'); if (!root) return;
  const body = $('sdBody'), state = $('sdState'), store = window.shiftStore, team = window.shiftTeam;      // (`team`: in the Sheet and on its link, the reports that are saved for everybody)
  // text on the desk can't be dragged: a selection pressed on and moved a little would drop all of it into the box under the mouse (text from elsewhere can still be dropped in)
  const noDrag = (e) => e.preventDefault(); root.addEventListener('dragstart', noDrag);
  let rev = 0, desk = null, tab = 'task', view = 'alloc', job = null, typed = null, busy = false, panel = null, side = false, left = 0;
  // The repository is no tab: the dashboard's numbers open it, to look at only, for the lists are the Sources tab.
  // The agents' table (false), of them those on Live Chat, and the shift leads' (true): each with its own search, filters and order
  const SIDES = [[false, 'Agents', (p) => !p.lead], ['chat', 'Live Chat', (p) => !p.lead && p.task === 'chat'], [true, 'Shift Leads', (p) => p.lead]], TASKS = [['', 'Multi Queue'], ['chat', 'Live Chat'], ['fpoc', 'FPOC']];
  const VIEW = new Map(SIDES.map((x) => x[0]).map((k) => [k, { find: '', only: {}, sort: { by: 'name', way: 1 } }]));
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; if (tag === 'textarea' && desk && desk.view) n.readOnly = true; return n; };
  const CHANGE = new Set(['Undo Edit', 'Reset', 'Edit Wording', 'Make This My Default', 'Skip This Slide', 'Reset This Slide']);
  const face = (n, cls) => (window.shiftFace ? window.shiftFace(n, cls) : el('span'));
  const btn = (text, cls, go) => { const b = el('button', `btn ${cls}`.trim(), text); b.type = 'button'; b.dataset.b = text; b.onclick = go; if (CHANGE.has(text)) b.classList.add('sd-change'); return b; };      // (`sd-change`: not there for somebody who only looks)
  const toast = (t, bad) => { if (window.bbvToast) window.bbvToast(t, bad); };
  /* Small movements: each one says something (it worked, it is on its way, this is where it went), lasts a fifth of a second, and nothing waits for it. Not for somebody who turned movement off. */
  const EASE = 'cubic-bezier(.2, .7, .2, 1)', still1 = matchMedia('(prefers-reduced-motion: reduce)'), move = (n, frames, ms, more) => (n && n.animate && !still1.matches ? n.animate(frames, { duration: ms, easing: EASE, ...more }) : null);
  // the button itself says that it is done, in its own place and as wide as it was (only the tick where the word has no room)
  const did = (b, word) => { if (!b || !b.isConnected) return; clearTimeout(b.okLate); b.classList.remove('sd-ok'); b.style.setProperty('--okc', getComputedStyle(b).color); b.dataset.ok = b.offsetWidth >= word.length * 6.6 + 15 ? `✓ ${word}` : '✓'; b.classList.add('sd-ok'); b.okLate = setTimeout(() => b.classList.remove('sd-ok'), 1400); };
  // while it is on its way to the Sheet: a line runs along the button when it takes longer than a moment
  const wait = (b, yes) => { b.disabled = yes; b.classList.toggle('sd-wait', yes); };
  // the mark of the chosen one goes from where it was to where it is now
  const hop = (was, now) => {
    if (!was || !now || was === now || still1.matches || was.parentNode !== now.parentNode || !was.offsetWidth || !now.offsetWidth) return; const s = getComputedStyle(now), m = el('i', 'sd-hop'); now.querySelectorAll('.sd-hop').forEach((x) => x.remove());
    Object.assign(m.style, { background: s.background, boxShadow: s.boxShadow, borderRadius: s.borderRadius, borderBottom: s.borderBottom }); const w = now.offsetWidth, h = now.offsetHeight, a = move(m, [{ left: `${was.offsetLeft - now.offsetLeft}px`, top: `${was.offsetTop - now.offsetTop}px`, width: `${was.offsetWidth}px`, height: `${was.offsetHeight}px` }, { left: 0, top: 0, width: `${w}px`, height: `${h}px` }], 180);
    now.prepend(m); now.classList.add('sd-hopping'); const end = () => { m.remove(); if (!now.querySelector('.sd-hop')) now.classList.remove('sd-hopping'); }; if (a) a.onfinish = a.oncancel = end; else end(); setTimeout(end, 400);
  };
  // a page with nothing in it: what it is, and the button that begins it
  const nil = (text, ...acts) => { const d = el('div', 'sd-nil1'); d.append(el('p', 'sd-none', text), ...acts); return d; }, cta = (text, go, on) => btn(text, `sd-cta${on ? ' on' : ''}`, go);
  const say = (t, bad) => { [state, ...document.querySelectorAll('.sl-state')].forEach((x) => { if (t === 'Saved' && x.textContent === 'Saving…') move(x, [{ transform: 'none' }, { transform: 'scale(1.08)' }, { transform: 'none' }], 240); x.textContent = t; x.classList.toggle('bad', !!bad); }); };
  // One thing at a time. False: it didn't work, and the lists are as they were.
  async function send(what, doing, done, not) {
    if (busy) return false; busy = true; say(doing);
    try { const r = await store(what), old = desk; ({ rev, desk } = r); if (!what && old && typed) inward(old); say(done); return true; } catch (e) { say(not, true); toast(e.message, true); return false; } finally { busy = false; }
  }
  // What is in the Sheet now came while they may be typing: a box they changed stays as it is, every other one becomes what the Sheet has.
  function inward(old) {
    const id = typed.id, a = old.alloc[id]; if (a && !desk.alloc[id] && (desk.older || []).includes(id)) { desk.alloc[id] = a; desk.older = desk.older.filter((x) => x !== id); }
    const J = JSON.stringify, now = desk.alloc[id] || BLANK, was = pack(a || BLANK), mine = pack(typed), is = pack(now); let more1 = false; Object.keys(BLANK).forEach((k) => { if (J(mine[k]) === J(was[k]) && J(is[k]) !== J(mine[k])) { typed[k] = now[k] ?? BLANK[k]; more1 = true; } });
    if (more1 && tab === 'task' && view === 'alloc' && soft) soft();
  }
  // a shift from long ago, from the Sheet (once: if it doesn't open, picking its date again tries again)
  const tried = new Set(), opening = async (id) => { tried.add(id); while (busy) await new Promise((done) => setTimeout(done, 40)); if (await send({ rev, load: id }, 'Opening…', '', 'Not Opened')) { tried.delete(id); draw(); } else draw(); };
  // (what was typed while it was being saved is saved next: not "Saved" yet)
  const keep = async (change) => { const ok = await send({ rev, desk: { ...desk, ...change } }, 'Saving…', 'Saved', 'Not Saved'); if (ok && unkept()) say('Typing…'); return ok; };
  const field = (name, node) => { const l = el('label', 'sd-f'); l.append(el('span', '', name), node); return l; };
  const group = (name, node) => { const g = el('div', 'sd-f'); node.setAttribute('role', 'group'); node.setAttribute('aria-label', name); g.append(el('span', '', name), node); return g; };
  function picks(l, is, set) {
    const g = el('div', 'sd-pick'), all = l.map(([v, t]) => { const b = el('button', 'chip', t); b.type = 'button'; b.dataset.v = v; b.onclick = () => { set(v); show(); }; g.append(b); return [b, v]; });
    const on = () => all.filter(([b]) => b.getAttribute('aria-pressed') === 'true').map(([b]) => b), show = () => { const was = on(); all.forEach(([b, v]) => b.setAttribute('aria-pressed', String(is(v)))); const now = on(); if (g.isConnected && was.length === 1 && now.length === 1) hop(was[0], now[0]); }; show(); return g;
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
  function drawDays(today, to) {
    const box = el('div', 'sd-box'), t = el('table', 'sd-days'), hd = el('thead'), hr = el('tr'), tb = el('tbody'), on = desk.people.filter((p) => !p.off);
    hr.append(el('td')); DAYS.forEach((d, i) => { const h = el('th', i === today ? 'now' : '', d); h.scope = 'col'; hr.append(h); }); hd.append(hr);
    for (const [name, lead, s] of [['Agents AM', false, 'AM'], ['Agents PM', false, 'PM'], ['Leads AM', true, 'AM'], ['Leads PM', true, 'PM']]) {
      const r = el('tr'), h = el('th', '', name); h.scope = 'row'; r.append(h);
      DAYS.forEach((_, i) => r.append(cell(on.filter((p) => p.lead === lead && p.shift === s && p.days & (1 << i)), () => open({ shift: [s], on: [i] }, lead), i === today ? 'now' : ''))); tb.append(r);
    }
    t.append(hd, tb); box.append(el('h2', 'h2', 'Scheduled Each Day'), t); to.append(box);
  }
  // ---- the dashboard: what is in the lists, at a glance
  const many = (n, one, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
  const open = (f = {}, lead = false) => { side = lead; left = scrollY; Object.assign(VIEW.get(lead), { find: '', only: Object.fromEntries(Object.entries({ ...f, ...(desk.people.some((p) => p.off) ? { off: ['Active'] } : {}) }).map(([k, l]) => [k, new Set(l)])) }); const n = nowIs(desk.hours), d = new Date(n.date); if (f.on) d.setUTCDate(d.getUTCDate() + (f.on[0] - d.getUTCDay() + 7) % 7); dateAt = f.on ? d.toISOString().slice(0, 10) : ''; tab = 'people'; draw(); scrollTo(0, 0); };
  function wording(name, what, value, blanks, about, change) {
    const { n, close } = sheet(`Wording: ${name}`), a = el('textarea', 'sd-paste'), ul = el('ul', 'sd-steps'), go = btn('Save Wording', '', async () => { wait(go, true); if (await keep(change(a.value))) { close(); draw(); } else wait(go, false); });
    a.value = value; a.maxLength = 4000; blanks.forEach(([k, t]) => ul.append(el('li', '', `${k}: ${t}`))); n.append(field(what, a), el('p', '', about), ul, go); a.focus();
  }
  const letter = (m) => wording(m.name, 'What Is On Top', m.top, [['[evening]', 'evening or morning'], ['[GY]', 'GY or AM'], ['[PM]', 'PM or AM'], ['[SLs]', 'the shift leads on shift'], ['[POC]', 'the FPOC on shift']],
    `These are filled in by themselves. ${m.tasks ? 'The lists, from Multi Queue on, come under it.' : 'The whole Task Allocation comes under it.'}`, (top) => ({ messages: desk.messages.map((x) => (x.id === m.id ? { ...x, top } : x)) }));
  const narrative = () => wording('EOS Attendance Narrative', 'Wording', desk.starts.narrative || TOLD, [['[Live Chat]', 'how many are on Live Chat'], ['[Leaves]', 'how many are on leave, with the names of SL and EL under it'], ['[Kinds]', 'which leaves, like 1 VL, 1 SL'], ['[Lates]', 'how many were late, with their names under it'], ['[OB]', 'how many had an overbreak, with their names under it'], ['[Lost]', 'minutes lost, from Lates and OB together'], ['[PM]', 'PM or AM']],
    'These are filled in by themselves, for every shift.', (t) => ({ starts: { ...desk.starts, narrative: t } }));
  // ---- the first tab: one button, and the report is there
  const SIDES3 = ['alloc', 'send', 'board'];
  function drawTask() {
    const leads = desk.people.filter((p) => p.lead && !p.off && (!desk.fixed || p.id === desk.me)), me = leads.find((p) => p.id === desk.me), fresh = () => shiftFor(me && me.shift ? me.shift : nowIs(desk.hours).shift); const f0 = fresh(), v = desk.only ? { date: desk.only.slice(0, 10), shift: desk.only.slice(11), on: true } : job || { ...f0, on: begun(desk.alloc[`${f0.date} ${f0.shift}`]) };
    // Start becomes Reset on the shift that is on now, once it is begun; on another date it stays Start and goes to the one of now, so an old shift is not emptied by mistake
    const again = v.on && !desk.only && !desk.view && v.date === f0.date && v.shift === f0.shift && !(desk.older || []).includes(`${v.date} ${v.shift}`);
    const top = el('div', 'sd-box sd-start'), start = again ? btn('Reset', 'sd-go sd-go2', () => restart(v)) : btn('Start', 'sd-go', async () => { if (!await flush()) return; openFor = ''; job = { ...fresh(), on: true }; if (view === 'board') view = 'alloc'; draw(); }), set = async (x) => { if (!await flush()) return; job = { ...v, ...x }; draw(); }, who = el('select'), date = el('input');
    if (again) start.title = 'Begin This Shift Again';
    who.append(...[[0, desk.fixed && !me ? desk.name : 'Choose Your Name'], ...leads.map((p) => [p.id, p.name])].map(([id, name]) => { const o = el('option', '', name); o.value = id; o.selected = id === (me ? me.id : 0); return o; })); who.disabled = !!desk.fixed; who.onchange = async () => { if (await keep({ me: +who.value })) { job = job && { ...shiftFor((desk.people.find((p) => p.id === desk.me) || {}).shift || v.shift), on: job.on }; draw(); } };
    date.type = 'date'; date.value = v.date; date.onchange = () => { if (date.value) { tried.delete(`${date.value} ${v.shift}`); set({ date: date.value }); } };
    top.append(start, ...(me || desk.fixed ? [] : [field('Shift Lead', who)]), field('Date', date), group('Shift', picks([['AM', 'AM'], ['PM', 'PM']], (x) => x === v.shift, (x) => set({ shift: x })))); if (desk.only) { start.hidden = date.disabled = true; top.querySelectorAll('.chip').forEach((b) => { b.disabled = true; }); } const head = el('div', 'sd-hd'); head.append(top); body.append(head);
    // three pages of it: the report with all that is typed in for it and during the shift, the messages that carry it, and the dashboard, which is there before a shift is begun too
    const tabs = el('div', 'sd-sides'), id = `${v.date} ${v.shift}`, board = view === 'board'; head.append(tabs);
    [['alloc', 'Task Allocation'], ['send', 'Templates'], ['board', 'Dashboard']].forEach(([k, name]) => { const b = el('button', 'sd-side', name); b.type = 'button'; b.dataset.b = name; b.setAttribute('aria-pressed', String(k === view)); b.onclick = () => { const was = SIDES3.indexOf(view); view = k; draw(); { const l = body.querySelectorAll('.sd-hd .sd-side'); hop(l[was], l[SIDES3.indexOf(k)]); } if (k === 'board') lists(onBoard); else flush(); }; tabs.append(b); });
    if (!v.on) { if (board) drawBoard(v); else { { const e = nil('Press Start to begin your shift.', ...(desk.view ? [] : [cta('Start My Shift', () => start.click(), true)])); e.classList.add('me-empty'); body.append(e); } if (gone && gone.id === id && gone.name === (desk.name || '') && !begun(desk.alloc[id])) { const b = el('div', 'sd-acts sd-undo'); b.append(btn('Undo Reset', 'ghost sm', async () => { typed = { id, steps: { edit: [], ends: [], narr: [] }, ...BLANK, ...gone.was }; job = { ...v, on: true }; if (!await flush()) return; gone = null; draw(); toast('Everything is back.'); })); body.append(b); } } return; }
    // a shift from long ago isn't read with the others: it is opened from the Sheet first, so nothing typed in it is put over what it has there
    if (!desk.alloc[id] && (desk.older || []).includes(id)) { if (board) { drawBoard(v); return; } body.append(el('p', 'me-empty', tried.has(id) ? 'This shift didn’t open. Pick its date again.' : 'Opening this shift…')); if (!tried.has(id)) opening(id); return; }
    if (!typed || typed.id !== id) typed = { id, steps: { edit: [], ends: [], narr: [] }, ...BLANK, ...(desk.alloc[id] || {}) };
    const go = btn('Present', 'sm sd-present', () => { flush(); present({ ...v, title: report(desk, v, typed).title }, () => { const x = report(desk, v, typed); return deck(v, x, endorse(desk, v, now(), x), typed.slides || {}); }); }); tabs.append(go);
    if (team) {
      // (`behalf`: the shift lead whose desk the owner has open; the report goes in under that name, saved by the owner)
      const behalf = desk.fixed && !desk.link && !desk.only ? desk.name : '', done = btn(`Save Endorsement${behalf ? ` For ${behalf === 'SL Test' ? behalf : behalf.split(/\s+/)[0]}` : ''}`, 'sm sd-done', async () => { if (done.disabled || !await flush()) return; wait(done, true); say('Saving…'); let ok = false; try { const x = report(desk, v, typed), k = await team.endorse(id, endorse(desk, v, now(), x).text); more = ok = true; say('Saved'); toast(k.same ? `Nothing is new since version ${k.version}, so that one stays.` : `Saved in Daily Endorsement Reports${behalf ? ` for ${behalf}` : ''}${k.version > 1 ? `, version ${k.version}` : ''}.`); } catch (e) { say('Not Saved', true); toast(e.message, true); } wait(done, false); if (ok) did(done, 'Saved'); });
      done.title = 'It goes to Daily Endorsement Reports'; tabs.append(done);
      // others of the shift leads in this one shift: each with their own password, and only until some hours after it
      if (!desk.only && !behalf && desk.team.length) { const on = (desk.shared[id] || []), sh = btn(on.length ? `Shared With ${on.map((n) => (n === 'SL Test' ? n : n.split(/\s+/)[0])).join(', ')}` : 'Share This Shift', 'sm sd-share', async () => { if (await flush()) sharing(id, desk.shared[id] || []); }); tabs.append(sh); }
    }
    if (board) { drawBoard(v); return; }
    if (desk.edited && desk.edited[id]) body.append(el('p', 'sd-by', `${desk.edited[id]}.`));
    // what is made follows every letter that is typed
    const tell = [], now = () => ({ ...typed, huddle: typed.huddle ?? desk.starts.huddle, notable: typed.notable ?? desk.starts.notable, backlog: typed.backlog ?? desk.starts.backlog }), show = () => { const x = report(desk, v, typed), e = view === 'alloc' ? endorse(desk, v, now(), x) : null; tell.forEach((f) => f(x, e)); };
    const copy = (what) => btn('Copy', 'sm', async (e) => { const b = e.currentTarget; try { await copied(what()); did(b, 'Copied'); toast('Copied. Paste it in Slack.'); } catch (_) { toast('Select the text and copy it.', true); } });
    const fit = (a) => { if (CSS.supports('field-sizing', 'content')) return; const y = scrollY; a.style.height = '0'; a.style.height = `${a.scrollHeight + a.offsetHeight - a.clientHeight}px`; scrollTo(0, y); }, later = () => { say('Typing…'); if (soon && (desk.only || desk.shared && desk.shared[id])) return; clearTimeout(late); soon = true; late = setTimeout(flush, desk.only || desk.shared && desk.shared[id] ? 500 : 1200); };      // (with others on the shift it is saved also while the typing goes on)
    const made = (name, text, ...more) => { const b = el('div', 'sd-box sd-report sd-pg pg-send'), h = el('div', 'sd-h'), o = el('pre', 'sd-out'); h.append(el('h2', 'h2', name), ...more, copy(() => o.said)); b.append(h, o); tell.push((x, e) => { const t = text(x, e); if (o.said !== t) { o.said = t; o.replaceChildren(...bolder(t)); } }); return b; };
    /* A report that can be changed by hand (`k`: where that is kept; `of`: which one). When the typing is over the numbers follow, in the one that has `settle`; Undo Edit goes back one change,
       Reset to the report as it is made. */
    const hand = (name, k, of, ...more) => {
      const b = el('div', `sd-box sd-report sd-pg pg-${k}`), h = el('div', 'sd-h'), a = wordy(el('textarea', 'sd-names sd-whole')), t = el('h2', 'h2', name), w = el('div', 'sd-odd'), steps = typed.steps[k]; let from = null, was = null, x0 = null;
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
      const b = el('div', `sd-box sd-pg pg-${k}`), h = el('div', 'sd-h'), t = el('h2', 'h2'), a = wordy(el('textarea', `sd-names ${cls}`.trim())), w = el('div', 'sd-odd'), own = k in desk.starts; a.value = typed[k] ?? desk.starts[k]; a.maxLength = own || k === 'fyi' ? 20000 : 6000; a.placeholder = hint; a.spellcheck = false; a.setAttribute('aria-label', name); h.append(t);
      const def = own && btn('Make This My Default', 'ghost sm', async () => { if (!await flush()) return; const was = typed[k]; typed[k] = null; if (await keep({ starts: { ...desk.starts, [k]: a.value }, alloc: { ...desk.alloc, [id]: pack(typed) } })) toast('From now on it begins like this.'); else typed[k] = was; show(); }); if (def) h.append(def);
      a.oninput = () => { typed[k] = a.value; show(); later(); }; a.onblur = flush; tell.push((x, e) => { if (document.activeElement !== a && !late1(k)) a.value = typed[k] ?? desk.starts[k]; fit(a); t.textContent = `${name}${head(x, e)}`; w.replaceChildren(...odd(x, e).map((m) => el('p', '', m))); if (def) def.hidden = a.value === desk.starts[k] || !a.value.trim(); }); b.append(h, a, w); return b;
    };
    /* The same box with a small one for each number in it; Edit Text shows the whole text, to change its words or paste a new one. What is typed goes into the text, so everything else works with that alone. */
    const counted = (b) => {
      const a = b.querySelector('textarea'), wrap = el('div', 'sd-nums'), swap = btn('Edit Text', 'ghost sm sd-swap', () => { asText = !(asText || document.activeElement === a); if (document.activeElement) document.activeElement.blur(); show(); if (asText) a.focus(); }); let lines = [], bones = null, inputs = [], said = null; b.querySelector('.h2').after(swap); a.before(wrap); swap.onmousedown = (e) => e.preventDefault(); a.addEventListener('blur', () => setTimeout(() => { if (a.isConnected) show(); }));
      const only = (l) => JSON.stringify(l.map((r) => r.map((x) => (typeof x === 'string' ? x : x.time ? 1 : 0)))), clean = (t) => t.replace(/^[\s)|,•▪★*–-]+/, '').replace(/[\s(:–-]+$/, '');
      // (somebody else changed the text while this one types: the number goes into theirs, as long as it has the same places)
      const put = (at, v) => { const t = typed.backlog ?? desk.starts.backlog; if (t !== said) { const now = places(t); if (only(now) !== bones) return; lines = now; } const x = lines.flat().filter((y) => typeof y !== 'string')[at]; if (!x) return; x.v = v; x.set = true; a.value = placed(lines); typed.backlog = said = a.value; };
      const place = (x, label, all) => {
        const w = el('label', `sd-n1${x.time ? ' time' : ''}`), i = el('input', 'sd-nb'), at = inputs.length; i.type = 'text'; i.inputMode = x.time ? 'text' : 'numeric'; i.autocomplete = 'off'; i.maxLength = x.time ? 12 : 7; i.setAttribute('aria-label', bare(all)); i.readOnly = !!desk.view; if (x.time) i.placeholder = '0:00 AM'; const lab = el('span'); lab.append(...tied(label)); w.append(lab, i); inputs.push(i);
        i.onfocus = () => setTimeout(() => { if (document.activeElement === i) i.select(); }); i.onblur = flush;
        i.oninput = () => { if (!x.time) { const v = i.value.replace(/[^\d,]/g, ''); if (v !== i.value) i.value = v; } put(at, i.value.trim()); show(); later(); };
        i.onkeydown = (e) => { const go = e.key === 'Enter' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0; if (!go) return; e.preventDefault(); const to = inputs[at + go]; if (to) to.focus(); };
        // a column of numbers fills the boxes from here on
        i.onpaste = (e) => { const t = e.clipboardData.getData('text/plain').trim(), l = t.split(/\s+/); if (l.length < 2 || x.time) return; e.preventDefault(); if (!l.every((y) => /^[\d,]+$/.test(y))) { toast('Only numbers go in here. Press Edit Text to paste a whole summary.', true); return; } l.slice(0, inputs.length - at).forEach((y, k) => { inputs[at + k].value = y.slice(0, 7); put(at + k, y.slice(0, 7)); }); show(); later(); };
        return w;
      };
      const build = () => {
        inputs = []; const out = []; let g = null, named = ''; const group = (head) => { g = el('div', 'sd-ng'); named = head; if (head) { const b1 = el('b'); b1.append(...tied(head)); g.append(b1); } out.push(g); };
        lines.forEach((l, k) => {
          if (l.length < 2) { g = null; const t = l[0].trim(); if (t && !/^queues? backlog summary:?$/i.test(t)) { const p = el('p'); p.append(...tied(t)); out.push(p); } return; }
          let head = ''; const first = clean(l[0]), cut = first.lastIndexOf(': '); if (cut > 0) head = first.slice(0, cut); if (!g || head || (named && /^\s*[|•]/.test(l[0]))) group(head);
          l.forEach((x, i) => { if (typeof x === 'string') { if (i === l.length - 1 && clean(x)) { const t = el('span'); t.append(...tied(clean(x))); g.append(t); } return; } const label = i === 1 && cut > 0 ? first.slice(cut + 2) : clean(l[i - 1]); g.append(place(x, label, named ? `${named}, ${label}` : label)); }); if (l[1].time) g = null; });
        wrap.replaceChildren(...out);
      };
      tell.push(() => {
        const t = typed.backlog ?? desk.starts.backlog, now = t === said ? lines : places(t), any = now.some((l) => l.length > 1), typing = document.activeElement === a; wrap.hidden = !any || asText || typing; a.hidden = !wrap.hidden; swap.hidden = !any; swap.textContent = asText || typing ? 'Number Boxes' : 'Edit Text'; if (wrap.hidden) { said = null; fit(a); return; }
        if (t !== said || !inputs.length) { const is = only(now); lines = now; said = t; if (is !== bones || !inputs.length || !wrap.contains(document.activeElement)) { bones = is; build(); } }
        now.flat().filter((x) => typeof x !== 'string').forEach((x, i) => { if (inputs[i] !== document.activeElement && inputs[i].value !== x.v) inputs[i].value = x.v; });
      }); return b;
    };
    /* The boxes in the middle begin compressed, only their names: the arrow, or a click on the name, opens one, and the arrow up closes it. What is open stays open until another shift is begun. A box that has a warning, or somebody else typing in it, says so also while it is closed. */
    if (openFor !== `${desk.name || ''} ${id}`) { openFor = `${desk.name || ''} ${id}`; opened.clear(); }
    const grow = (b, h0) => { const h1 = b.offsetHeight; if (Math.abs(h1 - h0) > 4) move(b, [{ height: `${h0}px` }, { height: `${h1}px` }], 170); };
    const fold = (k, b) => {
      const h = b.querySelector('.sd-h'), a = b.querySelector('textarea'), name = a.getAttribute('aria-label'), c = el('button', 'sd-fold'), set = () => { const on = opened.has(k), what = on ? 'Compress' : 'Expand'; b.classList.toggle('sd-shut', !on); c.setAttribute('aria-expanded', String(on)); c.setAttribute('aria-label', `${what} ${name}`); c.title = what; };
      h.onclick = (e) => { if (e.target.closest('button, a') && e.target !== c) return; const h0 = b.offsetHeight; if (opened.has(k)) opened.delete(k); else opened.add(k); set(); if (!opened.has(k)) { grow(b, h0); return; } show(); grow(b, h0); if (e.detail && k !== 'narr' && !a.hidden && !a.readOnly) a.focus({ preventScroll: true }); };
      c.type = 'button'; h.append(c); set(); if (['huddle', 'fyi', 'notable', 'backlog'].includes(k)) tell.push(() => { const t = typed[k]; b.classList.toggle('sd-full', !!t && !!t.trim() && t !== '(Empty)' && t !== desk.starts[k]); }); return b;
    };
    const n = (c) => (c ? ` (${c})` : ''), line = (k, name, hint) => fold(k, box(k, name, hint, '', (x) => `${n(x.count[k])}${x.unknown[k] ? ` · ${x.unknown[k]} not on your team list` : ''}`, (x) => x.odd[k])), log = (k, name, hint, head) => fold(k, box(k, name, hint, '', head, (_, e) => (e.odd[k].length ? [`Not on your team list: ${e.odd[k].join(', ')}`] : [])));
    if (view === 'send') { const c = el('div', 'sd-line2 sd-tp sd-pack'); desk.messages.forEach((m) => c.append(packed(made(m.name, (x) => x.message(m), btn('Edit Wording', 'ghost sm', async () => { if (await flush()) letter(m); }))))); if (!desk.messages.length) c.append(el('p', 'sd-none', 'No templates yet.')); body.append(c); }
    else {
      const c = el('div', 'sd-work'), l = el('div', 'sd-col'), m = el('div', 'sd-col'), two = el('div', 'sd-line2'), who = el('div', 'sd-line2');
      const w1 = el('div', 'sd-col'), w2 = el('div', 'sd-col'); who.append(w1, w2); l.append(hand('Task Allocation', 'edit', (x) => x)); w1.append(line('poc', 'POC', 'One name on each line. They stay in their own task.'), line('vr', 'VR POC', 'One name on each line'), line('rdot', 'RDOT', 'One name on each line. Added to the Total HC.')); w2.append(line('leaves', 'Planned/Unplanned Leaves', 'One name on each line:\nFull Name - VL\nHalf day: add 1H or 2H, like VL1H'), line('others', 'LOA, Offset And Others', 'One name on each line:\nFull Name - LOA\nNot in the leaves or the Total HC.'));
      two.append(log('lates', 'Lates', 'One name on each line:\nFull Name - 15 mins', (_, e) => (e.count.lates ? ` (${e.count.lates}, ${e.late} min${e.late === 1 ? '' : 's'})` : '')), log('ob', 'OB', 'One name on each line:\nFull Name - 9 mins', (_, e) => (e.count.ob ? ` (${e.count.ob}, ${e.lost} min${e.lost === 1 ? '' : 's'})` : '')));
      m.append(who, el('div', 'sd-cut'), two, ...[['huddle', 'Huddle Updates & Activities'], ['fyi', 'FYIs On SLs End'], ['notable', 'Other Issues/Notables']].map(([k, name]) => fold(k, box(k, name, 'Type Or Paste Here', ''))), fold('backlog', counted(box('backlog', 'Queues Backlog Summary', 'Type Or Paste Here', ''))), fold('narr', hand('EOS Attendance Narrative', 'narr', (_, e) => e.narr, btn('Edit Wording', 'ghost sm', async () => { if (await flush()) narrative(); })))); c.append(l, m, hand('Endorsement Report', 'ends', (_, e) => e)); body.append(c);
    }
    soft = show; show();
  }
  /* Reset: the shift is empty again, as before Start. First it says what is in it. Until the page is closed Undo Reset brings it all back; a report that was saved stays saved. */
  const FILLED = [['poc', 'POC'], ['vr', 'VR POC'], ['rdot', 'RDOT'], ['leaves', 'Planned/Unplanned Leaves'], ['others', 'LOA, Offset And Others'], ['lates', 'Lates'], ['ob', 'OB'], ['huddle', 'Huddle Updates & Activities'], ['fyi', 'FYIs On SLs End'], ['notable', 'Other Issues/Notables'], ['backlog', 'Queues Backlog Summary'], ['edit', 'Your edits in Task Allocation'], ['ends', 'Your edits in the Endorsement Report'], ['narr', 'Your edits in EOS Attendance Narrative'], ['slides', 'Your edits on the slides']];
  const begun = (a) => !!a && JSON.stringify(pack({ ...BLANK, ...a })) !== JSON.stringify(pack(BLANK)); let gone = null;
  async function restart(v) {
    if (!await flush() || !typed) return; const id = typed.id, was = pack(typed), l = FILLED.filter(([k]) => was[k]), on = (desk.shared && desk.shared[id]) || [], { n, close } = sheet(`Reset ${desk.name && !desk.link ? `The Shift Of ${desk.name}` : 'This Shift'}?`), acts = el('div', 'sd-acts sd-ask');
    const go = btn('Yes, Reset', 'ghost sd-red', async () => {
      go.disabled = stay.disabled = true; go.textContent = 'Resetting…'; typed = { id, steps: { edit: [], ends: [], narr: [] }, ...BLANK }; if (!await flush()) { typed = { id, steps: { edit: [], ends: [], narr: [] }, ...BLANK, ...was }; close(); draw(); return; }
      gone = l.length ? { id, name: desk.name || '', was } : null; typed = null; openFor = ''; view = 'alloc'; job = { ...v, on: false }; close(); draw();
    }), stay = btn(l.length ? 'Keep My Work' : 'Cancel', '', close);
    if (l.length) { const u = el('ul', 'sd-lost'); u.append(...l.map(([, name]) => el('li', '', name))); n.append(el('p', 'sd-warn', 'You already made edits. Reset removes everything in:'), u); if (on.length) n.append(el('p', 'sd-warn', `This shift is shared with ${on.join(', ')}. What they typed in it is removed too.`)); n.append(el('p', '', 'Reports in Daily Endorsement Reports stay.')); }
    else n.append(el('p', '', 'Nothing is typed in yet. This takes you back to the beginning.'));
    acts.append(stay, go); n.append(acts); stay.focus();
  }
  let soft = null, asText = false, openFor = ''; const opened = new Set(); const late1 = (k) => { const a = document.activeElement; return !!a && !!a.closest && !!a.closest(`.pg-${k}`); };
  function sharing(id, on) {
    const { n, close } = sheet('Share This Shift'), l = el('div', 'sd-mates'), all = desk.team.map((name) => { const c = el('input'), w = el('label', 'sd-mate'); c.type = 'checkbox'; c.checked = on.includes(name); w.append(c, face(name), el('span', '', name)); l.append(w); return [c, name]; });
    const put = async (names) => { [go, stop].forEach((b) => { b.disabled = true; }); try { await team.share(id, names); close(); draw(); toast(names.length ? 'Shared. It shows at the top of their Task Allocation and Reports in a few seconds.' : 'This shift is not shared anymore.'); } catch (e) { toast(e.message, true); [go, stop].forEach((b) => { b.disabled = false; }); } }, go = btn('Share', '', () => { const x = all.filter(([c]) => c.checked).map((y) => y[1]); if (!x.length && !on.length) return toast('Choose who works on it with you.', true); put(x); }), stop = btn('Stop Sharing', 'ghost', () => put([])), acts = el('div', 'sd-acts'); stop.hidden = !on.length; acts.append(go, stop);
    n.append(el('p', '', 'Who works on this shift with you? They open this shift with their own password. It ends by itself 3 hours after the shift.'), l, acts);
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
    /* The queues at the two checks beside each other, and under them the wait of the VR queue. A whole check can be pasted into any box of the first one. */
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
      // the wait of the VR queue: typed by hand, for this shift
      const w = el('label', 'sl-awt'), k = 'queues.awt:', awt = box1('', read(k, '', true), 'SF VR AWT', (y) => write(k, '', y.trim())); awt.placeholder = '–'; awt.maxLength = 40; w.style.setProperty('--n', rows.length); w.append(el('span', 'sl-qn', 'SF VR AWT:'), awt);
      const box = el('div', 'sl-queues'); if (rows.length) box.append(t); box.append(w); return box;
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
  function drawBoard(at) {      // (`at`: the date chosen above it, whose day is marked)
    const on = desk.people.filter((p) => !p.off), agents = on.filter((p) => !p.lead), leads = on.filter((p) => p.lead), teams = [...new Set(agents.map((p) => p.team || 'No Team Yet'))].sort((a, b) => a.localeCompare(b));
    const tiles = el('div', 'sd-tiles'), pair = el('div', 'sd-duo'), tile = (n, name, go) => { const b = el('button', 'sd-tile'); b.append(el('b', '', String(n)), el('span', '', name)); b.type = 'button'; b.onclick = go; tiles.append(b); };
    tile(agents.length, 'Agents', () => open()); tile(agents.filter((p) => p.shift === 'AM').length, 'Agents AM', () => open({ shift: ['AM'] })); tile(agents.filter((p) => p.shift === 'PM').length, 'Agents PM', () => open({ shift: ['PM'] })); tile(leads.length, 'Shift Leads', () => open({}, true));
    body.append(tiles, pair); drawDays(new Date(`${at.date}T00:00:00Z`).getUTCDay(), pair);
    // the schedules and the teams, each with how many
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
    const acts = el('div', 'sd-acts'), box = el('div', 'sd-box'), head = el('h2', 'h2 sd-t1'), q = el('input'), picked = el('div', 'sd-filters'), all = btn('Clear Filters', 'ghost sm', () => { v.only = {}; v.find = q.value = ''; list(); }), chosen = el('div', 'sd-chosen'), fold = el('div', 'sd-fold'), press = btn('Filters', 'ghost', () => show(picked.hidden)), t = el('table', 'sd-table'), hd = el('thead'), hr = el('tr'), tb = el('tbody');
    acts.append(btn('Back To Dashboard', 'sm', () => { tab = 'task'; view = 'board'; draw(); scrollTo(0, left); }), el('span', 'sd-note', desk.link ? `${desk.owner || 'The owner of the Sheet'} keeps these lists. Tell them if something has changed.` : 'To change somebody, use the Sources tab of your Sheet.')); body.append(acts);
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
      add('In Shift Desk, Not In Your File', missing.map((p) => { const y = typedIn(p, 'others') || typedIn(p, 'leaves'); return `${p.name}${team(p)}${y ? `: ${y}` : ''}`; })); add('In Your File, Not In Shift Desk', extra.map((p) => `${p.name}${team(p)}: ${why(p)}`));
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
    const copy = (what) => btn('Copy', 'sm', async (e) => { const b = e.currentTarget; try { await navigator.clipboard.writeText(what()); did(b, 'Copied'); toast('Copied. Paste it in Slack.'); } catch (_) { toast('Select the text and copy it.', true); } });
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
    const day = 1 << new Date(`${g.date}T00:00:00Z`).getUTCDay(), here = new Set(g.all.map((x) => x.p)), away = new Set([...names(desk.people, (desk.alloc[g.id] || {}).leaves).filter((y) => !y.half), ...names(desk.people, (desk.alloc[g.id] || {}).others)].map((y) => y.p)), due = desk.people.filter((x) => !x.off && !x.lead && x.shift === g.shift && x.days & day);
    const lacks = (x) => { const n = (of) => x.list.filter((b, i) => { const c = x.list[i - 1]; return b.of === of && !(c && c.of === of && b.at - c.at - c.tagged - c.high < 300); }).length, k = [n('Break') < 2 && (n('Break') ? '1 Break' : '2 Breaks'), !n('Lunch') && 'Lunch'].filter(Boolean); return k.join(' and '); }, some = l.filter((x) => x.list.length);
    add('No Break Or Lunch Tagged', l.filter((x) => !x.list.length).map(nameOf)); add('Missing A Tag', some.filter(lacks).map((x) => `${nameOf(x)}: ${lacks(x)}`));
    add('No Status After Their Break', l.filter((x) => x.gone).map((x) => { const b = x.list[x.list.length - 1]; return `${nameOf(x)}: ${b.of} at ${hm(b.at)}`; }));
    add('Scheduled, But Not In The Report', due.filter((x) => !here.has(x) && !away.has(x)).map((x) => `${x.name}${x.team ? ` (Team ${x.team.replace(/^team\s+/i, '')})` : ''}`));
    add('SF Name Not In Your Sources Tab', l.filter((x) => !x.p).map((x) => x.who)); ch.append(el('h2', 'h2', 'Please Check'), copy(() => told.join('\n').trim())); check.append(ch, told.length ? ul : el('p', 'ob-fine', 'Nothing to check.'));
    const two = el('div', 'ob-two'); two.append(box, check); body.append(two);
  }
  // Boxes of different heights packed together (`.sd-pack`, with rows of 1 px): each takes as many rows as it is high, so there is no empty space under a short one beside a long one
  const fit1 = (x) => { const s = getComputedStyle(x), n = `span ${Math.ceil(x.offsetHeight + parseFloat(s.marginTop) + parseFloat(s.marginBottom)) + 18}`; if (x.offsetHeight && x.style.gridRowEnd !== n) x.style.gridRowEnd = n; }, packing = new ResizeObserver((l) => l.forEach(({ target: x }) => fit1(x))), settle = (g) => { [...g.children].forEach(fit1); }, packed = (x) => { packing.observe(x, { box: 'border-box' }); return x; };
  /* ---- The endorsement reports that were saved: to read and copy, by everybody. Who a report is of, and the owner, can correct the latest version where it stands (`fixing`: what is typed there and not saved yet, by report). Each report is whole, in a box of its own; who, when and the versions before it are behind Other Details. */
  let saved = null, more = false, sift = { q: '', date: '', half: '', who: '' }; const spread = new Set(), older = new Map(), fixing = new Map(), unfixed = () => [...fixing.values()].some((f) => f.text !== f.was);      // (`spread`: whose Other Details are open; `older`: where a version before the latest is shown)
  function drawReps() {
    const box = el('div', 'sd-box sd-reps'), bar = el('div', 'sd-sift'), all1 = el('div', 'sd-rs sd-pack'), q = el('input'), date = el('input'), who = el('select'), none = el('p', 'sd-none'), of = (x) => `${x.date} ${x.shift} ${key(x.name.split(' + ')[0])}`;
    q.type = 'search'; q.placeholder = 'Find A Name Or Word'; q.setAttribute('aria-label', 'Find A Name Or Word'); q.value = sift.q; q.oninput = () => { sift.q = q.value; list(); }; date.type = 'date'; date.setAttribute('aria-label', 'Date'); date.value = sift.date; date.onchange = () => { sift.date = date.value; list(); }; who.setAttribute('aria-label', 'Shift Lead'); who.onchange = () => { sift.who = who.value; list(); };
    const half = picks([['', 'All'], ['AM', 'AM'], ['GY', 'GY']], (x) => x === sift.half, (x) => { sift.half = x; list(); }); half.setAttribute('role', 'group'); half.setAttribute('aria-label', 'Shift'); const all = btn('Clear Filters', 'ghost sm', () => { sift = { q: '', date: '', half: '', who: '' }; draw(); });
    bar.append(q, date, half, who, all); box.append(el('h2', 'h2 sd-t1', 'Daily Endorsement Reports'), bar, all1, none); body.append(box);
    const long = (d, o) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', ...o });
    // one report: `l`: all its versions, the latest first
    function one(l, x) {
      const r = el('article', 'sd-rep'), k = of(x), h = el('div', 'sd-h'), d = el('dl', 'sd-more'), row = (name, ...c) => { const v = el('dd'); v.append(...c); d.append(el('dt', '', name), v); }, by = el('span', 'sd-by1', x.by), late = x.n === l[0].n; by.prepend(face(x.by));
      const see = btn('Other Details', 'ghost sm', () => { if (spread.has(k)) spread.delete(k); else spread.add(k); d.hidden = !spread.has(k); see.setAttribute('aria-expanded', String(!d.hidden)); }); d.hidden = !spread.has(k); see.setAttribute('aria-expanded', String(!d.hidden));
      const at = `${k} ${x.n}`, may = late && team.mayEdit && team.mayEdit(x), fix = may && fixing.get(at), again = (f) => { const n = one(l, x); r.replaceWith(n); if (f) n.querySelector(f).focus({ preventScroll: true }); };
      h.append(el('h3', 'h2', `${long(x.date, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })} | ${x.shift} Shift${late ? '' : ` | Version ${x.n}`}`), see); if (may && !fix) { const b = btn('Edit', 'ghost sm sd-fixb', () => { fixing.set(at, { was: x.text, text: x.text }); again('.sd-fix'); }); b.setAttribute('aria-label', 'Edit This Report'); h.append(b); }
      if (!fix) h.append(btn('Copy', 'sm', async (e) => { const b = e.currentTarget; try { await copied(x.text); did(b, 'Copied'); toast('Copied.'); } catch (_) { toast('Select the text and copy it.', true); } }));
      row('Shift Lead', x.name); row('Saved By', by); row('Saved', x.at); if (x.edited) row('Edited', x.edited.replace(/^Edited by /, '')); const vs = el('span', 'sd-vs'); if (l.length > 1) vs.append(...l.map((y, i) => { const b = btn(`${y.n}${i ? '' : ' (Latest)'}`, 'ghost sm', () => { if (i) older.set(k, y.n); else older.delete(k); const n = one(l, y); r.replaceWith(n); n.querySelector('.sd-vs [aria-pressed="true"]').focus(); }); b.setAttribute('aria-label', `Version ${y.n}`); b.setAttribute('aria-pressed', String(y === x)); return b; })); else vs.textContent = String(x.n); row('Version', vs);
      r.x = x; const mark = el('p', 'sd-ed', x.edited || ''); mark.hidden = !x.edited;
      if (fix) {
        const a = wordy(el('textarea', 'sd-out sd-fix')), cancel = btn('Cancel', 'ghost sm', () => { fixing.delete(at); again('.sd-fixb'); load(); }); a.readOnly = false; a.maxLength = 49000; a.setAttribute('aria-label', 'Endorsement Report'); a.value = fix.text; a.setSelectionRange(0, 0); a.oninput = () => { fix.text = a.value; };
        const keep = btn('Save', 'sm', async () => {
          if (!a.value.trim()) { toast('The report is empty.', true); return; } if (a.value === fix.was) { cancel.click(); return; } keep.disabled = cancel.disabled = a.readOnly = true; keep.textContent = 'Saving…';
          try { const y = await team.editReport(x, fix.was, a.value); x.text = y.text; x.edited = y.edited; fixing.delete(at); toast('Saved.'); if (r.isConnected) again('.sd-fixb'); } catch (e) { toast(e.message, true); keep.disabled = cancel.disabled = a.readOnly = false; keep.textContent = 'Save'; }
        }); h.append(cancel, keep); r.append(h, d, mark, a); return packed(r);
      }
      const pre = el('pre', 'sd-out'); pre.append(...bolder(x.text)); r.append(h, d, mark, pre); return packed(r);
    }
    let shown = 12; function list() {
      const have = saved || [], groups = new Map(), names1 = [...new Map(have.flatMap((x) => x.name.split(' + ')).map((x) => [key(x), x])).values()].sort((a, b) => a.localeCompare(b)), words = key(sift.q).split(' ').filter(Boolean); have.forEach((x) => groups.set(of(x), [...(groups.get(of(x)) || []), x])); groups.forEach((l) => l.sort((a, b) => b.n - a.n));
      who.replaceChildren(...['', ...names1].map((n) => { const o = el('option', '', n || 'All Shift Leads'); o.value = n; o.selected = n === sift.who; return o; })); all.hidden = !(sift.q || sift.date || sift.half || sift.who);
      const fits = (x) => (!sift.date || x.date === sift.date) && (!sift.half || x.shift === sift.half) && (!sift.who || x.name.split(' + ').includes(sift.who)) && words.every((w) => key(`${x.name} ${x.text} ${long(x.date, { month: 'long', day: 'numeric', year: 'numeric' })}`).includes(w));
      // each shift once, with its latest version (or the one that was chosen, or the latest one that has the words in it)
      const l = [...groups].map(([k, g]) => [g, g.find((x) => x.n === older.get(k) && fits(x)) || g.find(fits)]).filter((y) => y[1]); all1.replaceChildren(...l.slice(0, shown).map(([g, x]) => one(g, x))); if (l.length > shown) all1.append(packed(btn(`Show More (${l.length - shown})`, 'ghost sm sd-rm', () => { shown += 24; list(); }))); settle(all1);
      none.hidden = !!l.length; none.textContent = !saved || (more && !l.length) ? 'Opening…' : have.length ? 'No report fits these filters.' : 'No reports yet. At the end of a shift, press Save Endorsement in Task Allocation and Reports.';
    }
    const load = () => { more = true; team.reports((l, on) => { const was = JSON.stringify(saved); saved = [...l].sort((a, b) => b.date.localeCompare(a.date) || b.shift.localeCompare(a.shift)); more = on; if (box.isConnected && (was !== JSON.stringify(saved) || !saved.length)) { if (document.activeElement === who || document.activeElement.matches('.sd-fix')) return; list(); } }).catch((e) => { more = false; none.hidden = false; none.textContent = e.message; toast(e.message, true); }); };
    list(); if (!saved || more) load();
  }
  // ---- Personal Notes: a board of sticky notes, and a diary with a page for each day. Each note and each page is saved by itself, while they type. `was`: its text as it is in the Sheet
  const INKS = ['yellow', 'pink', 'blue', 'green', 'purple', 'orange'], isDay = (x) => /^d\d{4}-/.test(x.k), isSnap = (x) => /^f/.test(x.k), sig1 = (x) => JSON.stringify([x.text, x.c, !!x.gone, x.p || '']), ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  let pad = null, padView = 'sticky', page1 = '', padOff = false, noteLate = 0, padding = false, look1 = false, moving = false, padPaste = null, padSet = false;      // (`look1`: look whether the Sheet has something newer)
  const unnoted = () => !!pad && pad.some((x) => sig1(x) !== x.kept), noting = () => { say('Typing…'); clearTimeout(noteLate); noteLate = setTimeout(keepNote, 1200); };
  async function keepNote() {
    clearTimeout(noteLate); while (padding) await new Promise((done) => setTimeout(done, 40)); if (!unnoted()) return true; const all = pad; padding = true; say('Saving…');
    try {
      const l = all.filter((y) => sig1(y) !== y.kept), sent = l.map((x) => [x, x.text, sig1(x)]), back = await team.keepPad(l.map((x) => ({ k: x.k, text: x.text, c: x.c, gone: !!x.gone, p: x.p || '', was: x.was, ...(x.up ? { data: photos.get(x.text) } : {}) })));
      sent.forEach(([x, t, s], i) => { const got = back[i]; x.up = false; x.was = got; x.kept = JSON.stringify([got, ...JSON.parse(s).slice(1)]); if (x.text === t && got !== t) { x.text = got; if (x.box && x.box.isConnected) x.box.value = got; } else if (x.text !== t) x.was = t; });
      say(unnoted() ? 'Typing…' : 'Saved'); return true;
    } catch (e) { say('Not Saved', true); toast(e.message, true); return false; } finally { padding = false; }
  }
  document.addEventListener('paste', (e) => { if (padPaste && tab === 'notes') padPaste(e); }); let wide1 = innerWidth; addEventListener('resize', () => { if (tab === 'notes' && pad && !moving && innerWidth !== wide1 && !(document.activeElement && (document.activeElement.tagName === 'TEXTAREA' || document.activeElement.isContentEditable))) { wide1 = innerWidth; draw(); } });
  // how the board and the diary look: one line in the Sheet, `s`, with these seven in it
  const LOOK = { board: 'cork', cover: 'red', page: 'cream', font: 'hand', size: 'm', tilt: 'on', next: 'turn' }, BOARDS = { cork: '#b98a5b', white: '#f1f2ee', green: '#33513f', black: '#23262d', grey: '#8b93a1', blue: '#7fb0d8', pink: '#eeb0c4', mint: '#a3d0a6', purple: '#b9a5dc' }, COVERS = { red: '#7a3731', brown: '#6b4a2f', navy: '#2b3f6b', green: '#2f5a45', purple: '#5a3d78', pink: '#b85f80', black: '#2a2a2e' }, PAGES = { cream: '#fdf8ea', white: '#ffffff', pink: '#fdeef2', blue: '#ecf4fc', green: '#eef7ec', yellow: '#fff6c9' }, FONTS = { hand: ['Handwriting', ''], plain: ['Plain', 'var(--font)'], type: ['Typewriter', '"Courier New", monospace'], book: ['Story Book', 'Georgia, serif'] }, SIZES = { s: ['Small', .88], m: ['Normal', 1], l: ['Big', 1.25] };
  const lookOf = () => { const x = pad && pad.find((y) => y.k === 's'), v = x ? x.text.split('|') : []; return Object.fromEntries(Object.keys(LOOK).map((k, i) => [k, v[i] || LOOK[k]])); }, hue1 = (l, v) => (/^#[0-9a-f]{6}$/.test(v) ? v : l[v] || Object.values(l)[0]);
  const relook = (k, v) => { let x = pad.find((y) => y.k === 's'); const l = { ...lookOf(), [k]: v }; if (!x) { x = { k: 's', text: '', c: 'yellow', gone: false, was: '', p: '' }; x.kept = sig1(x); pad.push(x); } x.text = Object.keys(LOOK).map((y) => l[y]).join('|'); noting(); };
  function dress(n) { const l = lookOf(), b = hue1(BOARDS, l.board), [r, g, a] = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16)); n.classList.toggle('cork', l.board === 'cork'); n.classList.toggle('light', r * .3 + g * .59 + a * .11 > 150); n.classList.toggle('level', l.tilt === 'off'); [['--board', b], ['--cover', hue1(COVERS, l.cover)], ['--page', PAGES[l.page] || PAGES.cream], ['--fs', (SIZES[l.size] || SIZES.m)[1]]].forEach(([k, v]) => n.style.setProperty(k, v)); const f = (FONTS[l.font] || FONTS.hand)[1]; if (f) n.style.setProperty('--hand', f); else n.style.removeProperty('--hand'); }
  const padded = (l) => l.map((x) => ({ ...x, was: x.text, kept: sig1(x) }));
  function drawNotes() {
    const box = el('div', 'sd-box sd-notes'), head = el('div', 'sd-h'), room1 = el('div', `sd-pad ${padView}`), what = picks([['sticky', 'Sticky Notes'], ['diary', 'Diary']], (x) => x === padView, (x) => { padView = x; draw(); keepNote(); }); what.setAttribute('role', 'group'); what.setAttribute('aria-label', 'Personal Notes'); head.append(el('h2', 'h2 sd-t1', 'Personal Notes'), what); box.append(head, room1); body.append(box);
    const area1 = (x, name, hint) => { const t = wordy(el('textarea')); t.setAttribute('aria-label', name); t.maxLength = 48000; t.placeholder = hint; t.value = x.text; t.oninput = () => { x.text = t.value; if (!pad.includes(x)) pad.push(x); noting(); }; x.box = t; return t; };
    // a note is as big as what is in it: wider and higher while they type
    const fitted = (n) => { const x = n.x; if (isSnap(x) || flow() || (place(x) || [])[4]) return; const l = lookOf(), fs = (SIZES[l.size] || SIZES.m)[1], rows1 = x.text.split('\n').map((r) => { const p = partsOf(r).map(([t, m]) => [bare(t).length, SCALE[(/s(\d)/.exec(m) || [0, 3])[1]]]); return [p.reduce((a, [n1, k]) => a + n1 * k, 0), Math.max(p.length ? .8 : 1, ...p.map((y) => y[1]))]; }), ch = (l.font === 'type' ? 9.8 : 8.8) * fs; let w = 250; while (w < 600 && rows1.reduce((a, [n1, k]) => a + Math.max(1, Math.ceil(n1 * ch / (w - 34))) * k, 0) * 25.6 * fs + 60 > w * 1.1) w += 25; w = Math.min(w, room1.clientWidth - 16); if (n.offsetWidth !== w) { n.style.width = `${w}px`; if (n.style.left && n.offsetLeft + w + 8 > room1.clientWidth) { const p = place(x); n.style.left = `${Math.max(8, room1.clientWidth - w - 8)}px`; if (p) x.p = [Math.max(8, room1.clientWidth - w - 8), p[1], w, p[3]].join(','); } } };
    // the board: a note or a photo lies where it was put (`p`: how far from the left, from the top, how wide, and what lies on what; and how high, when they chose the size of a note); one that was never moved gets the first free place. On a phone they are under one another.
    const flow = () => innerWidth < 700, place = (x) => (x.p ? x.p.split(',').map(Number) : null), topZ = () => Math.max(0, ...pad.map((x) => (place(x) || [0, 0, 0, 0])[3])), tall = () => { if (!flow()) room1.style.height = `${Math.max(innerHeight - 170, 420, ...[...room1.querySelectorAll('.sd-put')].map((n) => n.offsetTop + n.offsetHeight + 40))}px`; };
    const put = (n, x, l, top, w, z, h = (place(x) || [])[4]) => { x.p = [l, top, w, z, ...(h ? [h] : [])].map(Math.round).join(','); if (!isSnap(x)) sized(n, h); n.style.left = `${Math.round(l)}px`; n.style.top = `${Math.round(top)}px`; n.style.width = `${Math.round(w)}px`; n.style.zIndex = z; };
    const sized = (n, h) => { n.classList.toggle('sized', !!h); n.style.minHeight = h && !flow() ? `${h}px` : ''; };
    // from now on every one of them stays where it is, also those that were never moved
    const fix = () => room1.querySelectorAll('.sd-put').forEach((n) => { if (!n.x.p && !n.x.gone) put(n, n.x, n.offsetLeft, n.offsetTop, n.offsetWidth, 1); });
    // `by`: what it is held by (`all`: also by its whole edge). While it moves only the picture of it is shifted, once for each frame
    function movable(n, x, by, all) {
      by.classList.add('sd-grab'); (all ? n : by).onpointerdown = (e) => {
        if (flow() || x.gone || e.button || e.target.closest('button, .sd-nt, .sd-pop, .sd-size, a') || (e.pointerType === 'touch' && !by.contains(e.target))) return; e.preventDefault(); by.setPointerCapture(e.pointerId); const l = n.offsetLeft, top = n.offsetTop, y0 = scrollY, w = n.offsetWidth, far = room1.clientWidth - w - 8; const band = (v) => Math.sign(v) * Math.min(14, Math.abs(v) * .18); let dx = 0, dy = 0, ox = 0, oy = 0, due = 0, last = [e.clientX, e.clientY]; moving = true; n.classList.add('up'); n.style.zIndex = topZ() + 1; by.focus({ preventScroll: true });
        const show = () => { due = 0; const x1 = last[0] - e.clientX, y1 = last[1] - e.clientY + scrollY - y0; dx = Math.max(8 - l, Math.min(far - l, x1)); dy = Math.max(8 - top, y1); ox = still1.matches ? 0 : band(x1 - dx); oy = still1.matches ? 0 : band(y1 - dy); n.style.translate = `${dx + ox}px ${dy + oy}px`; const need = top + dy + n.offsetHeight + 40; if (need > room1.offsetHeight) room1.style.height = `${need}px`; if (last[1] > innerHeight - 50) { scrollBy(0, 12); due = requestAnimationFrame(show); } else if (last[1] < 60 && scrollY) { scrollBy(0, -12); due = requestAnimationFrame(show); } };
        by.onpointermove = (m) => { last = [m.clientX, m.clientY]; if (!due) due = requestAnimationFrame(show); };
        by.onpointerup = by.onpointercancel = () => { cancelAnimationFrame(due); if (dx || dy || due) show(); cancelAnimationFrame(due); by.onpointermove = by.onpointerup = by.onpointercancel = null; moving = false; n.style.translate = ''; n.classList.remove('up'); if (ox || oy) move(n, [{ translate: `${ox}px ${oy}px` }, { translate: '0 0' }], 260, { easing: 'cubic-bezier(.3, 1.5, .5, 1)' }); if (Math.abs(dx) + Math.abs(dy) < 3) return; fix(); put(n, x, l + dx, top + dy, w, topZ() + 1); tall(); noting(); };
      };
      by.tabIndex = 0; by.onkeydown = (e) => { const s = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] }[e.key]; if (!s || e.target !== by || flow() || x.gone) return; e.preventDefault(); fix(); put(n, x, Math.max(8, Math.min(room1.clientWidth - n.offsetWidth - 8, n.offsetLeft + s[0])), Math.max(8, n.offsetTop + s[1]), n.offsetWidth, topZ() + 1); tall(); noting(); };
    }
    // the corner: a photo keeps its shape, a note gets as wide and as high as they like, but never too low for its words. A double-click on it, and the note fits its words by itself again
    function sizing(size, n, x) {
      const note = !isSnap(x); size.onpointerdown = (e) => {
        if (flow() || x.gone || e.button) return; e.preventDefault(); e.stopPropagation(); size.setPointerCapture(e.pointerId); const w0 = n.offsetWidth, h0 = n.offsetHeight, most = Math.min(1000, room1.clientWidth - n.offsetLeft - 8); let last = [e.clientX, e.clientY], due = 0, went = false; moving = true; n.classList.add('up');
        const show = () => { due = 0; const dx = last[0] - e.clientX, dy = last[1] - e.clientY; if (note && !went && Math.abs(dx) + Math.abs(dy) < 3) return; went = true; n.style.width = `${Math.max(note ? 150 : 100, Math.min(most, w0 + dx))}px`; if (note) sized(n, Math.max(80, Math.min(3000, h0 + dy))); tall(); };
        size.onpointermove = (m) => { last = [m.clientX, m.clientY]; if (!due) due = requestAnimationFrame(show); };
        size.onpointerup = size.onpointercancel = () => { cancelAnimationFrame(due); show(); size.onpointermove = size.onpointerup = size.onpointercancel = null; moving = false; n.classList.remove('up'); if (!went) return; fix(); put(n, x, n.offsetLeft, n.offsetTop, n.offsetWidth, topZ() + 1, note ? n.offsetHeight : 0); tall(); noting(); };
      };
      if (note) size.ondblclick = () => { if (!(place(x) || [])[4]) return; const p = place(x); put(n, x, p[0], p[1], p[2], p[3], 0); fitted(n); x.p = [p[0], p[1], n.offsetWidth, p[3]].map(Math.round).join(','); tall(); noting(); };
    }
    const tear = (x, small) => { const act = el('button', 'sd-tear', x.gone ? 'Bring Back' : small ? '×' : 'Remove'); act.type = 'button'; act.title = x.gone ? 'Bring Back' : 'Remove'; act.setAttribute('aria-label', act.title); act.classList.toggle('x', !!small && !x.gone); act.onclick = () => { fix(); x.gone = !x.gone; noting(); board(); }; return act; };
    // a note: the day and × are all it shows. Clicked, its small tools are in that line, at the very top
    function sticky(x, i) {
      const n = el('article', `sd-stick sd-put ${x.c}`), top = el('div', 'sd-st'), on = x.at ? new Date(x.at) : null, time = el('time', '', on ? onDay(on, true) : ''), t = noteBox(x.text, 'Sticky Note', 'Type here', x.gone || desk.view); n.x = x; x.box = t; n.style.setProperty('--tilt', `${[-1.1, .8, -.5, 1.2, -.9, .4][i % 6]}deg`); time.title = 'Drag to move'; top.setAttribute('aria-label', 'Move this note'); top.setAttribute('role', 'group');
      t.oninput = () => { x.text = t.value; if (!pad.includes(x)) pad.push(x); noting(); fitted(n); tall(); state1(); }; if (x.gone || desk.view) { top.append(time, tear(x, true)); n.append(top, t); movable(n, x, top, true); return n; }
      const tls = el('div', 'sd-tls'), pop = el('div', 'sd-pop'), openers = []; tls.setAttribute('role', 'toolbar'); tls.setAttribute('aria-label', 'Note Tools'); pop.hidden = true; pop.onmousedown = (e) => e.preventDefault();
      const tool = (cls, title, go, word) => { const b = el('button', `sd-tool ${cls}`, word || ''); b.type = 'button'; b.title = title; b.setAttribute('aria-label', title.replace(/ \(.*/, '')); b.onmousedown = (e) => e.preventDefault(); b.onclick = () => { if (!openers.includes(b)) shut(); go(b); state1(); }; tls.append(b); return b; };
      const shut = () => { pop.hidden = true; openers.forEach((b) => b.setAttribute('aria-expanded', 'false')); }, opens = (cls, title, name, fillIn, word) => { const b = tool(cls, title, () => { const was = b.getAttribute('aria-expanded') === 'true'; shut(); if (was) return; pop.className = `sd-pop ${cls}p`; pop.setAttribute('role', 'group'); pop.setAttribute('aria-label', name); pop.replaceChildren(...fillIn()); pop.style.top = `${top.offsetTop + top.offsetHeight + 2}px`; pop.hidden = false; b.setAttribute('aria-expanded', 'true'); tall(); }, word); b.setAttribute('aria-expanded', 'false'); openers.push(b); return b; };
      const dot = (cls, name, on1, go) => { const b = el('button', cls); b.type = 'button'; b.title = name; b.setAttribute('aria-label', name); b.setAttribute('aria-pressed', String(on1)); b.onclick = () => { go(); shut(); state1(); }; return b; };
      opens('t-paper', 'Note Color', 'Note Color', () => INKS.map((c) => dot(`sd-ink ${c}`, c[0].toUpperCase() + c.slice(1), c === x.c, () => { n.classList.replace(x.c, c); x.c = c; noting(); })));
      tool('t-less', 'Smaller Letters', () => t.grow(-1), 'A'); tool('t-more', 'Bigger Letters', () => t.grow(1), 'A'); const marks = [['f-bold', 'Bold (Ctrl + B)', 'bold', 'B'], ['f-italic', 'Italic (Ctrl + I)', 'italic', 'I']].map(([c, title, what, w]) => [tool(c, title, () => t.mark(what), w), what]);
      const ink = opens('t-ink', 'Letter Color', 'Letter Color', () => Object.entries(HUES).map(([k, [name, c]]) => { const b = dot('sd-ink', name, t.hue() === k, () => t.paint(k)); b.style.setProperty('--paper', c); return b; }), 'A');
      [['Bullets', 'insertUnorderedList', 'dots'], ['Numbers', 'insertOrderedList', 'numbers']].forEach(([title, what, kind]) => { const b = tool('t-list', title, () => t.mark(what)); draw1(b, kind); marks.push([b, what]); });
      opens('t-face', 'Emoji', 'Emoji', () => [['For Notes', '📌 📍 📎 🔖 🚩 ⭐ ❗ ✅ 💡 ⏰ 📅 🔔'], ...EMOJI].map(([name, l]) => { const g = el('div'); g.append(el('b', '', name), ...l.split(' ').map((w) => { const b = el('button', 'sd-face', w); b.type = 'button'; b.setAttribute('aria-label', w); b.onclick = () => { t.add(w); state1(); }; return b; })); return g; }), '📌');
      function state1() { marks.forEach(([b, what]) => b.setAttribute('aria-pressed', String(t.is(what)))); ink.style.setProperty('--ink', HUES[t.hue()][1]); }
      t.onkeyup = t.onmouseup = t.onfocus = state1; n.addEventListener('focusout', (e) => { if (!n.contains(e.relatedTarget)) shut(); }); n.onkeydown = (e) => { if (e.key === 'Escape' && !pop.hidden) { e.preventDefault(); e.stopPropagation(); shut(); t.focus(); } };
      const size = el('span', 'sd-size'); size.title = 'Drag to change the size. Double-click: as big as the words'; sizing(size, n, x); top.append(time, tls, tear(x, true)); n.append(top, pop, t, size); state1(); movable(n, x, top, true); return n;
    }
    function snap(x, i) {
      const n = el('figure', 'sd-snap sd-put'), b = el('div', 'sd-pin1', photos.has(x.text) ? '' : 'Opening…'), size = el('span', 'sd-size'), [w, h] = x.text.slice(1).split('-')[0].split('x').map(Number); n.x = x; n.style.setProperty('--tilt', `${[1.3, -1, .7][i % 3]}deg`); if (!x.p) n.style.width = `${Math.min(300, Math.max(140, w))}px`; b.dataset.p = x.text; b.own = true; b.style.aspectRatio = `${w} / ${h}`; b.title = 'Drag to move, double-click to see it bigger'; b.setAttribute('role', 'img'); b.setAttribute('aria-label', 'Photo'); if (photos.has(x.text)) drawPhoto(b, photos.get(x.text)); else looked.observe(b);
      b.ondblclick = () => { const p = photos.get(x.text); if (!SMALL.test(p || '')) return; const { n: s } = sheet('Photo'), im = el('img'); im.alt = 'Photo'; im.src = p; s.classList.add('sd-big'); s.append(im); }; size.title = 'Drag to change the size'; n.append(b, tear(x), size); movable(n, x, b);
      sizing(size, n, x); return n;
    }
    const isNew = (k, text, c, rest) => { const x = { k: `${k}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`, text, c, gone: false, at: Date.now(), was: '', p: '', ...rest }; x.kept = ''; return x; };
    function board() {
      dress(room1); const l = pad.filter((x) => !isDay(x) && x.k !== 's'), here = l.filter((x) => !x.gone), off = l.filter((x) => x.gone && x.text.trim()), draw1 = (x, i) => (isSnap(x) ? snap : sticky)(x, i), ns = here.map(draw1); room1.classList.toggle('flow', flow()); room1.style.height = ''; room1.replaceChildren(...ns);
      if (!here.length) room1.append(el('p', 'sd-hint', 'Press New Note, or paste a photo with Ctrl + V.'));
      if (!flow()) { const W = room1.clientWidth, laid1 = []; ns.forEach(fitted); ns.forEach((n) => { const p = place(n.x); if (!p) return; if (!isSnap(n.x)) sized(n, p[4]); const w = Math.min(isSnap(n.x) || p[4] ? p[2] : n.offsetWidth, W - 16); n.style.width = `${w}px`; n.style.left = `${Math.max(8, Math.min(p[0], W - w - 8))}px`; n.style.top = `${p[1]}px`; n.style.zIndex = p[3]; laid1.push(n); });
        ns.forEach((n) => { if (place(n.x)) return; const w = n.offsetWidth, h = n.offsetHeight; for (let y = 28; ; y += 24) { for (let x = 24; x + w + 16 <= W || x === 24; x += 24) { if (laid1.some((m) => x < m.offsetLeft + m.offsetWidth + 20 && x + w + 20 > m.offsetLeft && y < m.offsetTop + m.offsetHeight + 22 && y + h + 22 > m.offsetTop)) continue; n.style.left = `${x}px`; n.style.top = `${y}px`; n.style.zIndex = 1; laid1.push(n); return; } } }); tall(); }
      offs.replaceChildren(); if (off.length) { offs.append(btn(`${padOff ? 'Hide' : 'Show'} Removed (${off.length})`, 'ghost sm sd-offs', () => { padOff = !padOff; board(); })); if (padOff) { const g = el('div', 'sd-pad sticky flow'); dress(g); g.append(...off.map((x, i) => { const n = draw1(x, i); n.classList.add('gone'); return n; })); offs.append(g); } }
    }
    const offs = el('div', 'sd-offl'), pick = el('input'), plus = btn('New Note', 'sm sd-plus', () => { const last = pad.filter((x) => /^(n|$)/.test(x.k)).at(-1), x = isNew('n', '', last ? INKS[(INKS.indexOf(last.c) + 1) % INKS.length] : 'yellow'), own1 = lookOf().next; if (INKS.includes(own1)) x.c = own1; x.kept = sig1(x); fix(); pad.push(x); board(); x.box.focus({ preventScroll: true }); x.box.scrollIntoView({ block: 'nearest' }); }), cam = btn('Add A Photo', 'ghost sm sd-cam1', () => pick.click()); pick.type = 'file'; pick.accept = 'image/*'; pick.multiple = true; pick.hidden = true; pick.setAttribute('aria-label', 'Choose Photos');
    // photos: chosen, pasted, or dropped on the board (`at`: where)
    const snaps = async (files, at) => { for (const f of files) { try { const id = await shrink(f); if (!pad || !box.isConnected) return; fix(); const [w, h] = id.slice(1).split('-')[0].split('x').map(Number), wide = Math.min(300, Math.max(140, w)), x = isNew('f', id, 'yellow', { up: true }); if (at && !flow()) { x.p = [Math.round(Math.max(8, Math.min(room1.clientWidth - wide - 8, at[0] - wide / 2))), Math.round(Math.max(8, at[1] - wide * h / w / 2)), wide, topZ() + 1].join(','); at = [at[0] + 30, at[1] + 30]; } pad.push(x); board(); noting(); } catch (e) { toast(e.message, true); } } };
    pick.onchange = () => { const l = [...pick.files]; pick.value = ''; snaps(l); }; padPaste = (e) => { if (!box.isConnected) { padPaste = null; return; } if (padView !== 'sticky' || !pad || document.querySelector('.sd-sheet')) return; const d = e.clipboardData, l = d ? [...d.files].filter((f) => f.type.startsWith('image/')) : []; if (!l.length || (d.getData('text/plain') || '').trim()) return; e.preventDefault(); snaps(l); };
    room1.ondragover = (e) => { if (padView === 'sticky') e.preventDefault(); }; room1.ondrop = (e) => { if (padView !== 'sticky' || !pad) return; const l = [...e.dataTransfer.files].filter((f) => f.type.startsWith('image/')), r = room1.getBoundingClientRect(); if (!l.length) return; e.preventDefault(); snaps(l, [e.clientX - r.left, e.clientY - r.top]); };
    if (padView === 'sticky') head.append(plus, cam, pick); [plus, cam].forEach((b) => { b.disabled = !pad; }); box.append(offs);
    // the settings of the notes: what is chosen shows at once behind them
    const gear1 = btn('Notes Settings', 'ghost sm sd-pgear', () => { padSet = !padSet; settings1(); }), panel1 = el('section', 'sd-pset'); panel1.setAttribute('aria-label', 'Notes Settings'); head.append(gear1); head.after(panel1); gear1.disabled = !pad;
    function settings1() {
      gear1.setAttribute('aria-expanded', String(padSet)); panel1.hidden = !padSet || !pad; if (panel1.hidden) return; const l = lookOf(), say1 = (t) => t[0].toUpperCase() + t.slice(1), was = document.activeElement && panel1.contains(document.activeElement) ? document.activeElement.getAttribute('aria-label') || document.activeElement.textContent : '';
      const put1 = (k, v) => { relook(k, v); fix(); fill(); settings1(); }, line1 = (name, n) => { const w = el('div', 'sd-set1'); n.setAttribute('role', 'group'); n.setAttribute('aria-label', name); w.append(el('b', '', name), n); return w; };
      const dots = (name, k, list, any) => { const w = el('div', 'sd-dots'); w.append(...Object.entries(list).map(([v, c]) => { const b = el('button', `sd-dot${v === 'cork' ? ' cork' : ''}`); b.type = 'button'; b.style.setProperty('--dot', c); b.title = say1(v); b.setAttribute('aria-label', `${name}: ${say1(v)}`); b.setAttribute('aria-pressed', String(l[k] === v)); b.onclick = () => put1(k, v); return b; })); if (any) { const c = el('input'), t = el('label', 'sd-any', 'Any Color'); c.type = 'color'; c.value = hue1(list, l[k]); c.setAttribute('aria-label', `${name}: Any Color`); t.classList.toggle('on', /^#/.test(l[k])); c.oninput = () => { relook(k, c.value); dress(room1); t.classList.add('on'); w.querySelectorAll('.sd-dot').forEach((b) => b.setAttribute('aria-pressed', 'false')); }; t.prepend(c); w.append(t); } return line1(name, w); };
      const some = (name, k, list) => line1(name, picks(list, (x) => x === l[k], (x) => put1(k, x)));
      panel1.replaceChildren(...(padView === 'diary' ? [dots('Cover Color', 'cover', COVERS, true), dots('Page Color', 'page', PAGES)] : [dots('Pad Color', 'board', BOARDS, true), dots('New Notes', 'next', Object.fromEntries(INKS.map((c) => [c, { yellow: '#ffe979', pink: '#ffbcd3', blue: '#b3dcff', green: '#c5ecae', purple: '#d9c6ff', orange: '#ffcd96' }[c]]))), some('Tilted Notes', 'tilt', [['on', 'On'], ['off', 'Off']])]), some('Writing', 'font', Object.entries(FONTS).map(([k, [t]]) => [k, t])), some('Text Size', 'size', Object.entries(SIZES).map(([k, [t]]) => [k, t])));
      if (padView !== 'diary') { const t = el('button', 'sd-turn', 'Take Turns'); t.type = 'button'; t.setAttribute('aria-pressed', String(l.next === 'turn')); t.onclick = () => put1('next', 'turn'); panel1.children[1].lastChild.prepend(t); }
      if (was) { const b = [...panel1.querySelectorAll('button, input')].find((x) => (x.getAttribute('aria-label') || x.textContent) === was); if (b) b.focus({ preventScroll: true }); }
    }
    function diary() {
      dress(room1); const today = ymd(new Date()); if (!page1) page1 = today; const d = new Date(`${page1}T12:00:00`), go = (n) => { const x = new Date(d); x.setDate(x.getDate() + n); page1 = ymd(x); keepNote(); diary(); }, has = new Set(pad.filter((x) => isDay(x) && x.text.trim()).map((x) => x.k.slice(1)));
      const left = el('div', 'sd-page left'), right = el('div', 'sd-page'), book = el('div', 'sd-book'), bar = el('div', 'sd-dh'), cal = el('div', 'sd-cal'), month = (n) => { const x = new Date(d.getFullYear(), d.getMonth() + n, 1, 12); page1 = ymd(x); keepNote(); diary(); };
      bar.append(btn('‹', 'ghost sm', () => month(-1)), el('h3', '', d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })), btn('›', 'ghost sm', () => month(1))); bar.firstChild.setAttribute('aria-label', 'Month Before'); bar.lastChild.setAttribute('aria-label', 'Next Month'); ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].forEach((x) => cal.append(el('span', '', x)));
      const first = new Date(d.getFullYear(), d.getMonth(), 1, 12), long1 = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); for (let i = 0; i < first.getDay(); i++) cal.append(el('i')); for (let i = 1; i <= long1; i++) { const k = ymd(new Date(d.getFullYear(), d.getMonth(), i, 12)), b = el('button', `${has.has(k) ? 'has' : ''}${k === today ? ' now' : ''}`.trim(), String(i)); b.type = 'button'; b.setAttribute('aria-pressed', String(k === page1)); if (has.has(k)) b.title = 'Something is written here'; b.onclick = () => { page1 = k; keepNote(); diary(); }; cal.append(b); }
      const lately = el('div', 'sd-late'), l = [...has].sort().reverse().slice(0, 6); if (l.length) lately.append(el('h3', '', 'Last Pages'), ...l.map((k) => { const x = pad.find((y) => y.k === `d${k}`), b = el('button'); b.type = 'button'; b.append(el('b', '', onDay(new Date(`${k}T12:00:00`), true)), el('span', '', bare(x.text).trim().replace(/\s+/g, ' ').slice(0, 80))); b.onclick = () => { page1 = k; keepNote(); diary(); }; return b; }));
      const x = pad.find((y) => y.k === `d${page1}`) || { k: `d${page1}`, text: '', c: 'yellow', gone: false, was: '', kept: '["","yellow",false,""]' }, h = el('div', 'sd-dh'), back = btn('Day Before', 'ghost sm', () => go(-1)), next = btn('Next Day', 'ghost sm', () => go(1)), now = btn('Today', 'ghost sm', () => { page1 = today; keepNote(); diary(); }); now.hidden = page1 === today; h.append(el('h3', '', `${d.toLocaleDateString('en-US', { weekday: 'long', month: 'long' }).replace(/(\S+) (\S+)/, (m, a, b) => (a.endsWith('day') ? `${a}, ${b}` : `${b}, ${a}`))} ${nth(d.getDate())}`), back, now, next);
      left.append(bar, cal, lately); right.append(h, area1(x, 'Diary Page', 'Dear diary…')); book.append(left, right); room1.replaceChildren(book);
    }
    const fill = () => { room1.classList.remove('wait'); [plus, cam, gear1].forEach((b) => { b.disabled = false; }); if (padView === 'diary') diary(); else board(); }; if (pad) { fill(); settings1(); } else { panel1.hidden = true; room1.classList.add('wait'); room1.append(el('p', 'sd-none', 'Opening…')); } if (pad && !look1) return; look1 = false; const p0 = pad, s0 = pad && pad.map(sig1).join('\n');
    team.pad().then((l) => { if (pad !== p0) return; if (!pad) { pad = padded(l); if (box.isConnected) { fill(); settings1(); } return; } if (padding || moving || unnoted() || pad.map(sig1).join('\n') !== s0 || box.contains(document.activeElement) && (document.activeElement.tagName === 'TEXTAREA' || document.activeElement.isContentEditable)) return; const n = padded(l), same1 = n.map(sig1).join('\n') === pad.filter((x) => x.text || x.gone).map(sig1).join('\n'); if (same1) return; pad = n; if (box.isConnected) { fill(); settings1(); } }).catch((e) => { if (!pad) room1.replaceChildren(el('p', 'sd-none', e.message)); toast(e.message, true); });
  }
  // ---- How Tos And FAQs, from the settings: one list for everybody, which everybody can change. `B`: whose Sheet it is. What is not changed is as it is here.
  const OWNERS = 'For You, The Owner', guideOf = (B) => [
    ['Your Shift', [
      ['begin', 'How do I begin a shift?', 'Open Task Allocation and Reports and choose the Date and the Shift. Start opens the shift that is on now.'],
      ['boxes', 'How do I fill in the boxes?', 'Type or paste one name on each line, like “Full Name - 15 mins”. The reports on the same page follow what you type.'],
      ['loa', 'Where do I put somebody on LOA or offset?', 'In LOA, Offset And Others, under Planned/Unplanned Leaves. One name on each line, with what it is, like “Full Name - OFFSET”. They are out of the task lists, the Total HC and the leaves, for the whole day. Their names stand under a line after the leaves, in Task Allocation and in the Endorsement Report.'],
      ['numbers', 'How do I fill in the Queues Backlog Summary?', 'Type each number in its own small box. Enter or Tab goes to the next one. To change the words or paste a whole summary, press Edit Text. Number Boxes brings the small boxes back.'],
      ['words', 'How do I make a word a link in the boxes?', 'Highlight the word or the phrase and paste the address on it with Ctrl + V. It works in all boxes of Task Allocation and in Personal Notes. Click the word to open the link. To take the link off, point at the word and press Remove Link. When you copy the report to Slack, the links come along.'],
      ['reports', 'Where do I see who saved a report, and when?', 'In Daily Endorsement Reports, press Other Details above the report. It also has the versions before, and pressing one shows it.'],
      ['duty', 'How do I mark the tasks I did?', 'In SL Tasks, press Current Shift. Click your name beside each task you did, and click it again to take it out. All puts in everyone on shift, Other is for somebody who isn’t on it, and Note is for a few words, like what the ad hoc task was. Then press Save, and you are back on the whole month.'],
      ['missed', 'How do I fill in a shift I missed?', 'In SL Tasks, press Current Shift, then choose the date and AM or GY at the top. Click the names and press Save.'],
      ['month', 'Where do I see the tasks of the whole month?', 'SL Tasks opens with the whole month. Choose AM, GY or one name at the top, and use the arrows for other months. A yellow corner means there is a note: click it to read it.'],
      ['poct', 'How do I add who was the POC?', 'In POC Tracker, press Add A POC. Choose the date and the shift and type the name; the TL fills in by itself. Names from the POC box of your Task Allocation are there to click. To change or delete one, click it.'],
      ['often', 'Where do I see who was the POC the most?', 'In POC Tracker, the graph beside the calendar shows the ten who were it the most: So Far, or in the month you chose. All Names, under it, counts everybody. Click a name to see a list of those days, and Back To Calendar to go back.'],
      ['save', 'Do I have to save?', 'No. It saves by itself while you type, and the upper right says Saved. If it says Not Saved, check your internet and type again.'],
      ['windows', 'Can I have my desk open in two windows?', 'Yes. What you save in one comes to the other in a few seconds, and if you type in the same box in both, the lines of both stay.'],
      ['wording', 'Can I change the wording of a report?', 'Yes. Type in the report itself. Undo Edit takes back your last change, and Reset takes back all of them.'],
      ['slack', 'Where are the messages for Slack?', 'In Templates, beside Task Allocation. Copy takes the whole text, and Edit Wording changes how it begins.'],
      ['board', 'Where do I see who is scheduled?', 'In Dashboard, beside Templates. The day of the Date at the top is marked in Scheduled Each Day. Click a number to see the names it counts.'],
      ['colors', 'What do the colors mean?', 'AM is amber and GY is blue on every page. Red is for lates and overbreaks, and green is for what is done. In SL Tasks each name has its own color.'],
      ['copied', 'How do I know that Copy worked?', 'The button says Copied for a moment. Save Endorsement says Saved and Send says Sent in the same way.'],
      ['present', 'How do I show the endorsement in a meeting?', 'Press Present. The arrow keys go from slide to slide, and Escape closes it.'],
      ['awt', 'Where do I type SF VR AWT and the first check of the queues?', 'Press Present. On SF Queues Backlog, type SF VR AWT in the box under the table. The first check goes in the first column: type its numbers, or paste the whole check into any box of that column.'],
      ['attend', 'Which names are in the EOS Attendance Narrative?', 'Under the leaves: those on SL or EL, half days too. Under the lates and the overbreaks: everybody who is in those boxes. The team comes from the team list, or type it beside the name, like (Team Red).'],
      ['endorse', 'How do I hand in my endorsement?', 'Press Save Endorsement. It goes to Daily Endorsement Reports. If you change something later, press it again: that is a new version, and the one before stays.'],
      ['begin', 'How do I begin my shift again from the start?', 'Press Reset, where Start was. It shows which boxes have something in them, and asks first. Then the shift is empty, and Start begins it again. Pressed by mistake? Press Undo Reset right away, before you press Start.'],
      ['fold', 'How do I open a box in Task Allocation?', 'Press the arrow down beside its name, or the name itself. The arrow up compresses it again. The number beside a name says how many are in the box, and a dot says that something was typed in it.'],
      ['fixrep', 'How do I correct a report I already saved?', 'In Daily Endorsement Reports, press Edit above it, change the text, then press Save. A small line under its date says who edited it and when. This changes only the saved report, not your boxes in Task Allocation.']]],
    ['Working Together', [
      ['links', 'Where do we keep the files we always use?', 'In Links, beside Daily Endorsement Reports. Press Add A Link, type a name and paste the link. A group, like Reports, keeps some of them together. Edit and Delete change the list of the whole team; Deleted, at the bottom, brings one back.'],
      ['share', 'How do two of us work on the same shift?', 'Press Share This Shift, tick who works on it with you, then press Share. At the top of their Task Allocation and Reports it says Shared, with your pictures, in a few seconds and with no refresh. They click it.'],
      ['held', 'Why can’t I type in a box?', 'Somebody else is typing there, and the box says who. It opens again when they are done.'],
      ['stop', 'How do I stop sharing?', 'Press the same button, now called Shared With, then Stop Sharing. It also ends by itself 3 hours after the shift. What you both typed stays.'],
      ['message', 'How do I message another shift lead or an FPOC?', 'Open Messages and choose a name, a group or All Shift Leads. Enter sends, and Shift + Enter makes a new line.'],
      ['photo', 'How do I send a photo or a screenshot?', 'In Messages, press the camera and choose it, or paste a screenshot into the message with Ctrl + V. Then press Send. Click a photo to see it bigger.'],
      ['reply', 'How do I reply to one message?', 'Point at the message. Reply answers it in the chat, with that message shown above yours. Thread keeps the answers together at the side.'],
      ['find', 'How do I find a message from before?', 'In Messages, type a word or a phrase in the box at the top of the chat. All Chats looks in all of your chats. Click a message in the list to go to it.'],
      ['react', 'How do I react to a message or forward it?', 'Point at the message. Press React and choose an emoji, or press Forward and tick who gets it.'],
      ['amend', 'How do I edit a message I sent?', 'Point at your message and press Edit. Change the words, then press Save or Enter. It says (edited) beside it, and pointing at that shows when.'],
      ['unsend', 'How do I delete a message or a photo I sent?', 'Point at your message, press Delete, then Delete again. In its place it says This message was deleted, and you can’t bring it back. With words and a photo in one message, you can delete only the photo. Replies to it stay, and so does what somebody forwarded.'],
      ['wordlink', 'How do I turn a word into a link?', 'Highlight the word or phrase in your message, then paste the address with Ctrl + V. Or press the chain under the message. Press it again on the link to change it or take it off.'],
      ['style', 'How do I make words bold, or write a list?', 'Select the words, then press B, I or U under the message. The two list buttons beside them make points or numbers; Shift + Enter begins the next one.'],
      ['emoji', 'How do I add an emoji to a message?', 'Press the smiley beside Send and choose one. An emoji alone shows bigger.'],
      ['notsent', 'My message says Not Sent. What now?', 'Check your internet, then press Try Again under the message. Remove takes it away.'],
      ['group', 'How do I make a group?', 'In Messages, press New Group, type a name and tick who is in it. With Edit Group, everybody in it can rename it, add a group photo, change who is in it, or leave.']]],
    ['Your Page', [
      ['design', 'How do I change the design?', 'Press the gear, then the name under Design, and choose another one. It changes only your own page.'],
      ['mynotes', 'Where can I keep my own notes?', 'Open Personal Notes. New Note puts a sticky note on the board. Add A Photo, or paste one with Ctrl + V. Drag a note by its top or its edge, or a photo anywhere, to move it. A note grows with what you type, and dragging the corner of a note or a photo changes its size. Diary has a page for each day. Everything saves by itself.'],
      ['notewords', 'How do I change the color, the letters or the size of the words in a sticky note?', 'Click the note, and its small buttons show at the very top: the color of the note, smaller and bigger letters, bold, italic, the color of the letters, bullets, numbers and emoji, with the pin first. Highlight words to change only those. With nothing highlighted, the size and the color of the letters change in the whole note.'],
      ['notelook', 'How do I change the color of my notes board or diary?', 'In Personal Notes, press Notes Settings. Choose the color of the pad, the color of new notes, the writing and the text size. With Diary open, it has the colors of the cover and the pages.'],
      ['picture', 'How do I add my picture?', 'Press the circle beside the gear, then Choose A Picture. Move it and change its size until it fits, then press Save. It shows beside your name.']]],
    ['Passwords And Problems', [
      ['password', 'How do I change my password?', 'On your page, press the gear, then Change Password.'],
      ['forgot', 'I forgot my password. What now?', `Ask ${B} for a new code. On the login page, press First Time, Or Forgot It, enter the code and choose a new password. Your work stays.`],
      ['updates', 'Where do I see what is new?', 'Press the gear, then Version Updates. It lists each version and what came with it, the newest first.'],
      ['logout', 'How do I log out?', 'Press the gear, then Logout. Do it on a computer that others use too. What you typed is saved first.'],
      ['locked', 'Why does it ask for my password again?', 'It locks after 5 hours with no activity. A refresh keeps you logged in until then. In another browser you log in again.'],
      ['wrong', 'Something doesn’t work. What now?', `Refresh the page first; what says Saved is safe. If it happens again, message ${B}. Tell them what you did just before.`]]],
    ['More From The Team', []],
    [OWNERS, [
      ['own-access', 'How do I give a shift lead access?', 'In the Shift Desk menu of the Sheet, open SL Access and press Create Code beside their name. Send them the link and the code. A code works once, for 7 days.'],
      ['own-reset', 'Somebody forgot their password. What now?', 'Open SL Access and press Reset beside their name, then send them the new code. Their work stays.'],
      ['own-help', 'How do I help a shift lead with their desk?', 'Click their name at the top. You are only looking until you press Edit. What went wrong on their page is listed in SL Errors.'],
      ['own-endorse', 'How do I save the endorsement report of another shift lead?', 'Click their name at the top, choose the date and the shift, and press Save Endorsement For, with their name on it. It goes to Daily Endorsement Reports under their name, and Saved By is you.'],
      ['own-tasks', 'How do I change the list in SL Tasks?', 'Press the gear, then Change SL Task List. Type in it, one task on each line, then press Save. The days that are filled in stay.'],
      ['own-leads', 'How do the Team Leads open it?', 'In the Shift Desk menu of the Sheet, open SL Access and press Turn On beside Team Leads. Send them the same link: they choose Team Leads and press Open, with no password. They get SL Tasks, POC Tracker and Daily Endorsement Reports, to look at only. Turn Off closes it.'],
      ['own-fpoc', 'How do I give an FPOC access?', 'In the Sources tab, their Task has to be FPOC. Then open SL Access in the Shift Desk menu, press Create Code beside their name, and send them the link and the code. They get SL Tasks, Personal Notes and Messages.'],
      ['own-photos', 'How many photos do Messages keep?', 'The newest 300. They are in the hidden tab SL Photos.'],
      ['own-update', 'How do I update Shift Desk?', 'Paste the new code in Apps Script and save it. For the link, open Deploy, then Manage deployments, click the pencil, choose New version, and press Deploy. The link stays the same.']]]];
  let faq = null, asked = null;                                                      // (`faq`: what was changed or added, as the Sheet has it; `asked`: the one being written, still there after Close)
  // an FPOC has SL Tasks, Personal Notes and Messages: only the questions about those, as they are in here
  const POC_ASKS = ['duty', 'missed', 'month', 'message', 'photo', 'reply', 'find', 'react', 'amend', 'unsend', 'wordlink', 'style', 'emoji', 'notsent', 'group', 'design', 'mynotes', 'notewords', 'notelook', 'picture', 'password', 'forgot', 'logout', 'locked', 'wrong'];
  const forPoc = (l) => l.map(([p, qs]) => [p === 'Working Together' ? 'Messages' : p, qs.filter(([k]) => POC_ASKS.includes(k)).map((x) => (x[0] === 'message' ? ['message', 'How do I send a message?', 'Open Messages and choose a name or a group. Enter sends, and Shift + Enter makes a new line.'] : x))]).filter(([, qs]) => qs.length);
  function guide(boss) {
    const { n } = sheet('How Tos And FAQs'), box = el('div', 'sd-faq'), opened = new Set(), MORE = 'More From The Team'; n.classList.add('sd-guide'); n.append(box);
    // every question as it is now: { k, part, q, a, by, when, at, gone, first } (`first`: as it is in here, for one of these)
    const list = () => {
      const rows = new Map((faq ? faq.rows : []).map((x) => [x.k, x])), own = faq ? faq.owner : team.owner, parts = desk.poc ? forPoc(guideOf(boss || 'the owner of the Sheet')) : guideOf(boss || 'the owner of the Sheet').filter(([p]) => own || p !== OWNERS), l = parts.flatMap(([part, qs]) => qs.map(([k, q, a]) => { const x = rows.get(k); rows.delete(k); return { q, a, ...(x && x.q ? x : { at: x ? x.at : '' }), k, part, first: true }; }));
      rows.forEach((x) => x.q && l.push({ ...x, part: parts.some(([p]) => p === x.part) ? x.part : MORE })); return { parts: parts.map(([p]) => p), l };
    };
    const words = (text) => { const p = el('p', 'sd-fa'); p.append(...linked(text)); return p; };
    async function keep(x, b) {
      if (b.disabled) return; wait(b, true);
      try { faq = await team.keepFaq({ k: x.k, part: x.part, q: x.q, a: x.a, gone: !!x.gone }, x.at || ''); if (asked && asked.k === x.k) asked = null; paint(); return; }
      catch (e) { toast(e.message, true); wait(b, false); try { const m = await team.faqs(); if (m) faq = m; const now = list().l.find((y) => y.k === x.k); if (asked && now && now.at !== asked.at) { asked.at = now.at; asked.theirs = now; paint(); } } catch (_) { /* it is said above */ } }
    }
    function form(x, parts) {
      const f = el('form', 'sd-ff'), row = (name, c) => { const w = el('label', 'sd-field'); c.readOnly = false; w.append(el('span', '', name), c); f.append(w); return c; };
      if (!x.first) { const s = row('Part', el('select')); parts.forEach((p) => { const o = el('option', '', p); o.value = p; s.append(o); }); s.value = x.part; s.onchange = () => { x.part = s.value; }; }
      const q = row('Question', el('input')), a = row('Answer', el('textarea')); q.type = 'text'; q.maxLength = 300; a.maxLength = 5000; a.rows = 5; q.value = x.q; a.value = x.a; q.oninput = () => { x.q = q.value; }; a.oninput = () => { x.a = a.value; };
      if (x.theirs) f.append(el('p', 'sd-fb', `${x.theirs.by || 'Somebody'} changed it while you were typing. Save puts your text in place of theirs:`), el('p', 'sd-fa', x.theirs.gone ? 'It was removed.' : `${x.theirs.q}\n${x.theirs.a}`));
      const go = btn('Save Question', 'sm', () => {}), acts = el('div', 'sd-acts'); go.type = 'submit'; acts.append(go, btn('Cancel', 'ghost sm', () => { asked = null; paint(); }));
      if (x.first && x.by) acts.append(btn('Original Text', 'ghost sm', (e) => keep({ ...x, q: '', a: '', gone: false }, e.currentTarget))); if (x.k) acts.append(btn('Remove', 'ghost sm sd-del', (e) => { const was = list().l.find((y) => y.k === x.k); keep({ ...was, gone: true, at: x.at }, e.currentTarget); }));
      f.append(acts); f.onsubmit = (e) => { e.preventDefault(); if (!x.q.trim() || !x.a.trim()) { toast('Type both the question and the answer.', true); (x.q.trim() ? a : q).focus(); return; } if (x.k) opened.add(x.k); keep(x, go); }; return f;
    }
    const write = (x) => { asked = x; paint(); const f = box.querySelector('.sd-ff'); f.scrollIntoView({ block: 'nearest' }); f.querySelector('input').focus(); };
    function paint() {
      const { parts, l } = list(), gone = l.filter((x) => x.gone), out = []; if (asked && !asked.k) out.push(form(asked, parts)); else { const add = btn('Add A Question', 'sm', () => write({ k: '', part: MORE, q: '', a: '', at: '' })), top = el('div', 'sd-acts'); add.disabled = !faq; top.append(add); if (!desk.poc) out.push(top); }
      parts.forEach((p) => { const qs = l.filter((x) => x.part === p && !x.gone); if (!qs.length) return; out.push(el('h3', '', p)); qs.forEach((x) => {
        if (asked && asked.k === x.k) { out.push(form(asked, parts)); return; }
        const d = el('details'), foot = el('div', 'sd-fe'), edit = btn('Edit', 'ghost sm', () => write({ ...x })); edit.disabled = !faq; d.open = opened.has(x.k); d.ontoggle = () => { if (d.open) opened.add(x.k); else opened.delete(x.k); }; const said = el('small', '', x.by ? `Changed by ${x.by}, ${x.when}` : ''); if (x.by) said.prepend(face(x.by)); foot.append(said, edit); d.append(el('summary', '', x.q), words(x.a)); if (!desk.poc) d.append(foot); out.push(d); }); });
      if (gone.length) { const d = el('details', 'sd-gone'); d.open = opened.has(' gone'); d.ontoggle = () => { if (d.open) opened.add(' gone'); else opened.delete(' gone'); }; d.append(el('summary', '', `Removed (${gone.length})`), ...gone.map((x) => { const r = el('div', 'sd-fe'); r.append(el('span', '', x.q), btn('Bring Back', 'ghost sm', (e) => keep({ ...x, ...(x.by ? {} : { q: '', a: '' }), gone: false }, e.currentTarget))); return r; })); out.push(d); }
      box.replaceChildren(...out);
    }
    paint(); if (desk.poc) return; team.faqs().then((m) => { if (!m) return; faq = m; if (!box.isConnected) return; const typing = asked && box.contains(document.activeElement) && document.activeElement.matches('.sd-ff *'); if (!typing) paint(); }).catch((e) => toast(e.message, true));
  }
  /* Version Updates: what each update brought, the newest first. The first one is the update with photos in Messages (the owner, 29 Dec 2026). Every update that goes out gets its own here, in the words of who uses it;
     what only the owner of the Sheet has to do with isn't in it. */
  const VERSIONS = [
    ['11', 'January 2, 2027', [
      ['Headings You Can Find', 'The headings in Task Allocation, the Endorsement Report and Templates are bold now. Copy gives the same plain text as before.'],
      ['One Color For Each Meaning', 'AM is amber and GY is blue in Dashboard, SL Tasks and POC Tracker. Red is for lates and overbreaks, green is for what is done.'],
      ['Numbers In Line', 'The numbers in the tables stand right under each other.'],
      ['Buttons That Answer', 'Copy says Copied, Save Endorsement says Saved and Send says Sent, in the button itself.'],
      ['Easier To Follow', 'The mark moves to the tab you choose, boxes grow when you open them, and a name you click in SL Tasks is ticked at once.'],
      ['Delete Stands Apart', 'Delete and Remove are red and stand away from Save. Empty pages have a button to begin with.']]],
    ['10', 'December 30, 2026', [
      ['LOA, Offset And Others', 'A new box under Planned/Unplanned Leaves. A name in it is out of the task lists, the Total HC and the leaves, and stands under a line after the leaves in Task Allocation and in the Endorsement Report.'],
      ['Reset', 'After Start, the same button is Reset. It asks first, then the shift is empty again. Undo Reset brings it back.'],
      ['Compressed Boxes', 'The boxes in Task Allocation begin compressed. The arrow down opens one, the arrow up compresses it again.'],
      ['Edit A Saved Report', 'In Daily Endorsement Reports, press Edit above your report. A small line says who edited it and when.'],
      ['Lates And OB', 'Their titles are bold and red, so they are easy to find.']]],
    ['9', 'December 30, 2026', [
      ['A simpler queue slide', 'SF Queues Backlog in Present shows only the queues of the table, and nothing under it but SF VR AWT.'],
      ['SF VR AWT', 'Type it on the slide itself. It stays with the shift.'],
      ['Buttons inside their box', 'The buttons of Queues Backlog Summary and EOS Attendance Narrative go to a second row when the window is narrow.']]],
    ['8', 'December 30, 2026', [
      ['Sticky notes with style', 'Click a note for its small buttons at the top: bigger or smaller letters, bold, italic, letter colors, bullets, numbers and emoji, with the pin first.'],
      ['Cleaner sticky notes', 'The colors show only when you click the note and press the color button.'],
      ['Any size you like', 'Drag the bottom corner of a note to make it bigger or smaller. Double-click the corner, and it fits its words again.'],
      ['Easier to move', 'Hold a note by its top or by its edge.']]],
    ['7', 'December 30, 2026', [
      ['Easier SL Tasks', 'It opens with the whole month. Press Current Shift to fill in yours, then Save, and you are back on the month.'],
      ['Clearer to read', 'AM days are lighter than GY days. Each name keeps its color, with a ✓ when the task is done.'],
      ['A calendar in POC Tracker', 'Each month is a calendar now, with the POC and the TL on each day. Find a name to see a list of all its days.'],
      ['Endorsement reports', 'Daily Endorsement Reports is now right after Task Allocation and Reports.'],
      ['Clearer buttons', 'In SL Tasks and POC Tracker, the button you chose is the bright one with bold words.']]],
    ['6', 'December 30, 2026', [
      ['SL Tasks', 'A new tab for the daily tasks. Click your name beside each task you did, and add a note if you need one. The FPOCs are in it too.'],
      ['Whole Month', 'All days in one table, for AM and GY or for one name. The arrows open the months before.'],
      ['POC Tracker', 'A new tab for who was the POC on each shift, with the TL, and a graph of who was it the most. Press Add A POC. The TL fills in by itself.'],
      ['Links on words', 'In the boxes of Task Allocation and in Personal Notes, highlight a word or a phrase and paste the address on it.'],
      ['Number boxes', 'The Queues Backlog Summary has a small box for each number. Enter goes to the next one, and Edit Text shows the whole text.'],
      ['New look for Messages', 'Each chat shows its last message and the time, with bigger pictures. All buttons for writing are in one box.'],
      ['A shorter Dashboard', 'Only the numbers now, with the three tables side by side. Click a number to see the names.'],
      ['FPOCs in Messages', 'Shift leads and FPOCs can message each other.'],
      ['Refresh', 'A refresh keeps you logged in until your desk locks.']]],
    ['5', 'December 29, 2026', [
      ['Refresh without logging in again', 'When you refresh the page, your desk opens again by itself. It asks for your password only after Logout or 5 hours with no activity.']]],
    ['4', 'December 29, 2026', [
      ['Edit or delete a message', 'In Messages, point at what you sent and press Edit or Delete. It says (edited), or This message was deleted.'],
      ['New look for the designs', 'First Design, Cherry Blossom, Ocean Day, Aurora Night and Clean White have new drawings and calmer colors. Notebook Design stays the same.']]],
    ['3', 'December 29, 2026', [
      ['Attendance with names', 'In the EOS Attendance Narrative, the names and teams are under the leaves (SL and EL, half days too), the lates and the overbreaks.']]],
    ['2', 'December 29, 2026', [
      ['Links', 'A new tab for the files we always use. Add, edit or delete a link, and the list changes for the whole team at once.'],
      ['Links on words', 'In Messages, highlight a word or a phrase and paste the address on it, or press the chain beside B, I and U.'],
      ['Find in Messages', 'Type a word or a phrase at the top of the chat. All Chats looks in all of your chats.'],
      ['Dashboard', 'It is now in Task Allocation and Reports, beside Templates.'],
      ['Shared shifts', 'They show the pictures of the shift leads who work on them.'],
      ['Easier to read', 'Titles are bigger, the text under them is smaller, and the writing on the pads is black.'],
      ['Less empty space', 'Reports, links and templates sit close together, the date and the shift are in one row with the tabs, and the tables of the Dashboard are beside the agents.'],
      ['Settings', 'The designs open with a click, and Version Updates is new.'],
      ['Saving', 'With your desk open in two windows, what you type in both stays. When the desk locks while something is being saved, it is saved after you log in again.']]],
    ['1', 'December 29, 2026', [
      ['Photos in Messages', 'Send a photo, or paste a screenshot with Ctrl + V.'],
      ['Replies in Messages', 'Reply to a message or in a thread, forward it, or react with an emoji.'],
      ['Writing in Messages', 'Bold, italic, underline and lists, emoji, and links that you can click.'],
      ['Groups', 'Rename a group at any time and give it a photo.'],
      ['Your picture', 'Add it beside the gear. It shows next to your name.'],
      ['Designs', 'Cherry Blossom, Ocean Day, Aurora Night and Clean White.'],
      ['Personal Notes', 'Sticky notes and a diary, with photos you can move and resize, and colors of your own.'],
      ['Daily Endorsement Reports', 'Each report shows in full. Other Details has who saved it, when, and the versions before.'],
      ['Speed', 'The tabs open at once.']]]];
  function updates() {
    const { n } = sheet('Version Updates'), out = el('div', 'sd-vu'); n.classList.add('sd-guide');
    VERSIONS.forEach(([v, date, l], i) => { const s = el('section'), h = el('h3', '', `Version ${v}`), ul = el('ul'); h.append(el('small', '', `${date}${i ? '' : ' | The one you have now'}`)); l.forEach(([what, how]) => { const li = el('li'); li.append(el('b', '', what), el('span', '', how)); ul.append(li); }); s.append(h, ul); out.append(s); }); n.append(out);
  }
  // ---- Your Picture: chosen from their computer, moved and made bigger in the circle, and kept small
  function picture(boss, gc) {
    const { n, close } = sheet(gc ? 'Group Photo' : 'Your Picture'), c = el('canvas', 'sd-crop'), g = c.getContext('2d'), pick = el('input'), zoom = el('input'), w = el('label', 'sd-field'), big1 = 240; let img = null, x = 0, y = 0, held = null; c.width = c.height = big1; pick.type = 'file'; pick.accept = 'image/*'; pick.hidden = true; pick.setAttribute('aria-label', 'Choose A Picture'); zoom.type = 'range'; zoom.min = 1; zoom.max = 4; zoom.step = .01; zoom.value = 1; w.append(el('span', '', 'Size'), zoom); w.hidden = c.hidden = true;
    const paint = (to = g, size = big1) => { const k = Math.max(big1 / img.width, big1 / img.height) * +zoom.value, W = img.width * k, H = img.height * k; x = Math.max(-(W - big1) / 2, Math.min((W - big1) / 2, x)); y = Math.max(-(H - big1) / 2, Math.min((H - big1) / 2, y)); const s = size / big1; to.fillStyle = '#fff'; to.fillRect(0, 0, size, size); to.imageSmoothingQuality = 'high'; to.drawImage(img, ((big1 - W) / 2 + x) * s, ((big1 - H) / 2 + y) * s, W * s, H * s); };
    zoom.oninput = () => paint(); c.onpointerdown = (e) => { c.setPointerCapture(e.pointerId); held = [e.clientX - x, e.clientY - y]; }; c.onpointermove = (e) => { if (!held) return; x = e.clientX - held[0]; y = e.clientY - held[1]; paint(); }; c.onpointerup = c.onpointercancel = () => { held = null; };
    pick.onchange = () => { const f = pick.files[0]; if (!f) return; const r = new FileReader(), i = new Image(), no = () => toast('That picture can’t be opened. Please choose a JPG or PNG.', true); r.onload = () => { i.onload = () => { img = i; x = y = 0; zoom.value = 1; w.hidden = c.hidden = go.hidden = false; now.hidden = true; paint(); go.focus(); }; i.onerror = no; i.src = r.result; }; r.onerror = no; r.readAsDataURL(f); };
    const put = async (p) => { close(); try { await team.keepFace(p, gc ? gc.id : ''); toast(`${gc ? 'The group photo' : 'Your picture'} is ${p ? 'saved' : 'removed'}.`); } catch (e) { toast(e.message, true); } };
    const go = btn('Save', '', () => { const s = el('canvas'), k = s.getContext('2d'); s.width = s.height = 128; paint(k, 128); let p = ''; for (const [t, q] of [['image/webp', .85], ['image/jpeg', .85], ['image/jpeg', .5]]) { p = s.toDataURL(t, q); if (p.startsWith(`data:${t}`) && p.length < 30000) break; } put(p); }), choose = btn('Choose A Picture', 'ghost', () => pick.click()), out = btn('Remove Picture', 'ghost', () => put('')), acts = el('div', 'sd-acts'), now = gc ? face(gc.id, 'group huge') : face(desk.link ? desk.name : boss || desk.owner, 'huge'); go.hidden = true; out.hidden = !team.face(gc ? gc.id : ''); acts.append(go, choose, out); n.classList.add('sd-pic');
    n.append(el('p', '', gc ? `It shows beside ${gc.name}.` : 'It shows beside your name.'), now, c, w, pick, acts); choose.focus();
  }
  // ---- Messages: to one shift lead or to all of them. `chat`: as the Sheet gave it; what is typed and not sent stays with the name it is for
  const ALL = 'Everyone', drafts = {}; let hunt = '', huntAll = false, chat = null, chatWith = '', chatTo = '', chatNow = null;
  const isGroup = (n) => /^Group \d+$/i.test(n), crew = (n) => (chat ? chat.groups.find((g) => g.id === n) : null), everyone = () => (chat ? [...(chat.all ? [ALL] : []), ...chat.groups.map((g) => g.id), ...chat.mates] : []);
  const talk = (x) => (x[2] === ALL || isGroup(x[2]) ? x[2] : key(x[1]) === key(chat.me) ? x[2] : x[1]), fresh = (n) => (chat ? chat.rows.filter((x) => !(x[5] || {}).g && key(x[1]) !== key(chat.me) && key(talk(x)) === key(n) && x[0] > (chat.seen[key(n)] || 0)) : []), called = (n) => (n === ALL ? 'All Shift Leads' : (crew(n) || { name: n }).name);
  function badge() { const b = document.querySelector('.sd-tabs [data-tab="mail"]'); if (!b) return; const n = chat ? everyone().reduce((s, x) => s + fresh(x).length, 0) : 0; let s = b.querySelector('.sd-new'); if (!n) { if (s) s.remove(); return; } if (!s) { s = el('span', 'sd-new'); b.append(s); } s.textContent = String(n); s.setAttribute('aria-label', `${n} new`); }
  function mailed(m, quiet) {
    const old = chat; chat = m; if (!m) { faq = asked = links = link1 = null; find2 = ''; waiting = []; chatWith = hunt = ''; huntAll = false; [drafts, added].forEach((o) => Object.keys(o).forEach((k) => delete o[k])); photos.clear(); unread.clear(); thread = 0; [replying, editing, resting].forEach((o) => Object.keys(o).forEach((k) => delete o[k])); badge(); return; }
    if (tab === 'mail' && chatNow) chatNow(); const last = !quiet ? m.rows.filter((x) => !(old ? old.rows : []).some((y) => y[0] === x[0]) && fresh(talk(x)).includes(x)).at(-1) : null; badge(); if (last) toast(`${last[1]}${isGroup(last[2]) ? `, ${called(last[2])}` : ''}${(last[5] || {}).t ? ', in a thread' : ''}: ${last[3].replace(/\s+/g, ' ').slice(0, 90) || 'Photo'}`);
  }
  // What is sent shows at once and goes to the Sheet behind it, one after the other. `after`: the newest one that was there when it went, so that it is known when it is in the Sheet
  let waiting = [], line = Promise.resolve(); const again1 = () => { if (chatNow) chatNow(); }, landed = (p) => chat.rows.some((x) => x[0] > p.after && key(x[1]) === key(chat.me) && key(x[2]) === key(p.to) && x[3].trim() === p.text && (x[4] || '') === (p.id || '') && ['r', 't'].every((k) => ((x[5] || {})[k] || 0) === ((p.more || {})[k] || 0)) && !(x[5] || {}).f === !(p.more || {}).f);
  function post(p) {
    p.bad = false; if (!waiting.includes(p)) waiting.push(p); again1();
    line = line.then(async () => {
      if (!waiting.includes(p)) return; const done = (m) => { if (!waiting.includes(p)) return; waiting = waiting.filter((x) => x !== p); if (m) mailed(m); again1(); };
      try {
        // (tried before: perhaps it did arrive, and only the answer was lost)
        if (p.tried) { const m = await team.mail(); if (!waiting.includes(p)) return; if (m) chat = { ...m, seen: chat.seen }; if (landed(p)) { done(); return; } } else p.after = Math.max(0, ...chat.rows.map((x) => x[0]));
        p.tried = true; done(await team.send(p.to, p.text, ...(p.id || Object.keys(p.more || {}).length ? [p.more && p.more.f ? '' : p.id || '', p.more && p.more.f ? '' : photos.get(p.id) || '', p.more || {}] : [])));
      } catch (e) { if (!waiting.includes(p)) return; p.bad = true; toast(`Your message was not sent. ${e.message}`, true); again1(); }
    });
  }
  // Photos: made small enough before they go (the longer side 1600 points at most), and asked for only when they come into view. `photos`: the ones this page has.
  const photos = new Map(), added = {}, SMALL = /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/; let fetching = Promise.resolve();
  const shrink = (f) => new Promise((ok, no) => { const u = URL.createObjectURL(f), i = new Image(); i.onerror = () => { URL.revokeObjectURL(u); no(new Error('That file can’t be opened as a photo.')); }; i.onload = () => {
    let big1 = 1600, p = '', w = 0, h = 0; const c = el('canvas'), g = c.getContext('2d'); do { const k = Math.min(1, big1 / Math.max(i.width, i.height)); w = c.width = Math.max(1, Math.round(i.width * k)); h = c.height = Math.max(1, Math.round(i.height * k)); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, w, h); for (const q of [.86, .72, .55]) { p = c.toDataURL('image/webp', q); if (!p.startsWith('data:image/webp')) p = c.toDataURL('image/jpeg', q); if (p.length < 350000) break; } big1 *= .75; } while (p.length >= 350000); URL.revokeObjectURL(u); const id = `p${w}x${h}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`.slice(0, 34); photos.set(id, p); ok(id); }; i.src = u; });
  const drawPhoto = (b, p) => { if (!b.isConnected && p == null) return; if (!SMALL.test(p || '')) { b.textContent = 'This photo is no longer kept.'; b.disabled = true; return; } const i = el('img'); i.alt = 'Photo'; i.src = p; b.replaceChildren(i); };
  const looked = new IntersectionObserver((l) => l.forEach((x) => { if (!x.isIntersecting) return; const b = x.target, id = b.dataset.p; looked.unobserve(b); fetching = fetching.then(async () => { if (!b.isConnected) return; try { if (!photos.has(id)) photos.set(id, await (b.own ? team.padPhoto(id) : team.photo(id))); drawPhoto(b, photos.get(id)); } catch (e) { b.textContent = e.message; } }); }));
  function photo(id) {
    const [w, h] = id.slice(1).split('-')[0].split('x').map(Number), k = Math.min(1, 340 / w, 260 / h), b = el('button', 'sd-photo', photos.has(id) ? '' : 'Opening…'); b.type = 'button'; b.dataset.p = id; b.setAttribute('aria-label', 'Open The Photo'); b.style.width = `${Math.max(44, Math.round(w * k))}px`; b.style.aspectRatio = `${w} / ${h}`; if (photos.has(id)) drawPhoto(b, photos.get(id)); else looked.observe(b);
    b.onclick = () => { const p = photos.get(id); if (!SMALL.test(p || '')) return; const { n } = sheet('Photo'), i = el('img'); i.alt = 'Photo'; i.src = p; n.classList.add('sd-big'); n.append(i); }; return b;
  }
  const EMOJI = [['Smileys', '😊 😀 😂 🤣 😅 😉 😍 🥰 😎 🤗 🤔 😴 😢 😭 😱 😡 🙄 😬 🥳 🤩 😇 🤯 😷 🤒'], ['Hands', '👍 👎 👌 🙏 👏 🙌 💪 👋 🤝 ✌️ 🤞 👀'], ['Hearts And Parties', '❤️ 🧡 💛 💚 💙 💜 💯 ⭐ ✨ 🔥 🎉 🎂'], ['Work', '✅ ❌ ⚠️ ❗ ❓ ⏰ 📌 📣 📞 💻 📊 📝 ☕ 🍕 🍔 🌙 ☀️ 🌧️ 🚗 🏠']], big = (t) => { const l = t.replace(/[\s\ufe0f]/g, ''); return !!l && [...l].length <= 3 && /^\p{Extended_Pictographic}+$/u.test(l); };
  // a new group, or one that is changed: its name, and who is in it
  function grouping(g) {
    const { n, close } = sheet(g ? 'Edit Group' : 'New Group'), title = el('input'), w = el('label', 'sd-field'), l = el('div', 'sd-mates'), on = g ? g.who : [], all = [...chat.mates, ...on.filter((x) => key(x) !== key(chat.me) && !chat.mates.some((y) => key(y) === key(x)))].map((name) => { const c = el('input'), m = el('label', 'sd-mate'); c.type = 'checkbox'; c.checked = on.some((x) => key(x) === key(name)); m.append(c, face(name), el('span', '', name)); l.append(m); return [c, name, c.checked]; });
    title.type = 'text'; title.maxLength = 40; title.value = g ? g.name : ''; w.append(el('span', '', 'Group Name'), title); n.classList.add('sd-grp');
    const put = async (drop, add, left) => { [go, out].forEach((b) => { b.disabled = true; }); try { const m = await team.group(g ? g.id : '', title.value.trim() || (g ? g.name : ''), add, drop); if (!left) { chatWith = m.group; } close(); mailed(m, true); } catch (e) { toast(e.message, true); [go, out].forEach((b) => { b.disabled = false; }); } };
    const go = btn('Save', '', () => { if (!title.value.trim()) { toast('Type a name for the group.', true); title.focus(); return; } if (!all.some(([c]) => c.checked)) { toast('Choose who is in the group.', true); return; } put(all.filter(([c, , was]) => was && !c.checked).map((x) => x[1]), all.filter(([c, , was]) => !was && c.checked).map((x) => x[1])); }), out = btn('Leave Group', 'ghost', () => put([chat.me], [], true)), acts = el('div', 'sd-acts'), pic = btn('Group Photo', 'ghost', () => { close(); picture('', g); }); out.hidden = pic.hidden = !g; acts.append(go, pic, out);
    n.append(el('p', '', 'Everybody in the group can change it.'), w, l, acts); title.focus();
  }
  // An address in a text can be clicked. (Pieces for `append`.)
  const LINK = /((?:https?:\/\/|www\.)[^\s<>"]*[^\s<>".,;:!?)\]}'’”])/i, linked = (text) => String(text).split(LINK).map((t, i) => { if (!(i % 2)) return t; const a = el('a', '', t); a.href = /^www\./i.test(t) ? `https://${t}` : t; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; });
  // The headings of a report: the lines in capitals, FYIs ON SLs END too.
  const heading = (s) => { const t = s.replace(/\b(FYI|SL|POC)s\b/g, '$1'); return /[A-Z]{3}/.test(t) && !/[a-z]/.test(t) && !LINK.test(s); }, headings = (text) => text.split('\n').some(heading);
  function bolder(text) { return String(text).split('\n').flatMap((s, i) => [...(i ? ['\n'] : []), ...(heading(s) ? [el('b', i ? '' : 'top', s)] : tied(s))]); }
  // In a box that is typed in, the addresses lie over their own words, as links, and in the two reports the headings too; only while there are any, and everything else of the box stays as it is.
  const laid = new WeakMap(); let laying = 0; const relay = () => { if (!laying) laying = requestAnimationFrame(() => { laying = 0; lay(); }); }; function lay() {
    if (document.hidden) return;
    document.querySelectorAll('#sdBody textarea, .sl textarea').forEach((t) => {
      if (t.closest('.sd-cf')) return; const text = t.value, whole = t.classList.contains('sd-whole'), any = LINK.test(text) || (whole && headings(text)), at = `${document.documentElement.className} ${t.offsetLeft} ${t.offsetTop} ${t.clientWidth} ${t.clientHeight}`, was = laid.get(t); if (was ? was.text === text && was.at === at && (!was.o || was.o.isConnected) : !any) return; if (was && was.o) was.o.remove(); if (!any || !t.clientWidth) { laid.set(t, { text, at }); return; }
      const o = el('div', 'sd-lay'), c = getComputedStyle(t), px = (k) => parseFloat(c[k]) || 0; ['fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'fontStretch', 'lineHeight', 'letterSpacing', 'textTransform', 'textAlign', 'textIndent', 'tabSize', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft'].forEach((k) => { o.style[k] = c[k]; });
      Object.assign(o.style, { left: `${t.offsetLeft + px('borderLeftWidth')}px`, top: `${t.offsetTop + px('borderTopWidth')}px`, width: `calc(100% - ${(t.offsetParent || t).clientWidth - t.clientWidth}px)`, height: `${t.clientHeight}px` }); o.append(...(whole ? bolder(text) : tied(text)), '\n'); t.after(o); if (t.loosen && !t.readOnly) o.querySelectorAll('[data-w]').forEach((x, i) => { x.onmouseenter = () => tipOn(x, () => t.loosen(i)); x.onmouseleave = () => tipOff(300); }); o.scrollTop = t.scrollTop; t.onscroll = () => { o.scrollTop = t.scrollTop; }; laid.set(t, { text, at, o });
    });
  }
  // The same with the links on words, as they are kept in the text.
  function tied(text) { const out = [], s = String(text == null ? '' : text); let at = 0; for (const m of s.matchAll(TIED)) { const a = el('a', '', m[1]); a.href = a.title = m[2]; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.dataset.w = '1'; if (m.index > at) out.push(...linked(s.slice(at, m.index))); out.push(a); at = m.index + m[0].length; } if (at < s.length || !out.length) out.push(...linked(s.slice(at))); return out; }
  // under a link on words, while the mouse is on it: Remove Link
  let tip = null, tipLate = 0; const tipOff = (ms) => { clearTimeout(tipLate); tipLate = setTimeout(() => { if (tip) tip.remove(); tip = null; }, ms); };
  function tipOn(a, go) { clearTimeout(tipLate); if (tip) tip.remove(); const r = a.getBoundingClientRect(), b = btn('Remove Link', 'ghost sm', () => { tipOff(0); go(); }); tip = el('div', 'sd-tip'); b.onmousedown = (e) => e.preventDefault(); tip.append(b); tip.onmouseenter = () => clearTimeout(tipLate); tip.onmouseleave = () => tipOff(300); root.append(tip); tip.style.left = `${Math.max(4, Math.min(r.left, innerWidth - tip.offsetWidth - 4))}px`; tip.style.top = `${r.bottom + tip.offsetHeight + 4 > innerHeight ? r.top - tip.offsetHeight - 2 : r.bottom + 2}px`; }
  /* A box to type in where words can be links: select them and paste the address on them. The box itself shows only the words; its `value` is the text with the links in it, so that whatever reads or fills the box needs to
     know nothing about them. While somebody types, the links keep their place, also after Ctrl + Z. */
  const RAW = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value');
  function wordy(a) {
    let runs = [], plain = ''; const seen = new Map(), raw = () => RAW.get.call(a), note = () => { seen.delete(plain); seen.set(plain, runs); if (seen.size > 200) seen.delete(seen.keys().next().value); }, tell = () => a.dispatchEvent(new Event('input', { bubbles: true }));
    Object.defineProperty(a, 'value', { configurable: true, get: () => (runs.length ? tie(raw(), runs) : raw()), set: (t) => { const x = untie(t); RAW.set.call(a, x.text); plain = raw(); runs = x.runs; note(); relay(); } });
    a.addEventListener('input', () => {
      const now = raw(); if (now === plain) return; tipOff(0);
      if (seen.has(now)) runs = seen.get(now);
      else if (runs.length) {
        const n = plain.length, m = now.length, most = Math.min(n, m); let p = 0, q = 0; while (p < most && plain[p] === now[p]) p++; while (q < most - p && plain[n - 1 - q] === now[m - 1 - q]) q++;
        const end = n - q, d = m - n; runs = runs.map(([x, y, u]) => (y <= p ? [x, y, u] : x >= end ? [x + d, y + d, u] : p > x && end < y ? [x, y + d, u] : p > x ? [x, p, u] : end < y ? [end + d, y + d, u] : null)).filter((r) => r && r[1] > r[0] && now.slice(r[0], r[1]).trim() && ties(now.slice(r[0], r[1])));
      }
      plain = now; note();
    }, true);
    a.loosen = (i) => { runs = runs.filter((_, k) => k !== i); note(); tell(); a.dispatchEvent(new Event('blur')); };
    const put = (x, y, u) => { runs = [...runs.filter((r) => r[1] <= x || r[0] >= y), [x, y, u]].sort((k, l) => k[0] - l[0]); note(); };
    a.addEventListener('paste', (e) => {
      const d = e.clipboardData; if (!d || a.readOnly) return; const w = (d.getData('text/plain') || '').trim(), u = /^(?:https?:\/\/|www\.)\S+$/i.test(w) ? webOf(w) : '', now = raw(); let x = a.selectionStart, y = a.selectionEnd; const said = now.slice(x, y);
      if (u && said.trim() && !webOf(said) && !said.trim().includes('\n')) {
        e.preventDefault(); x += said.length - said.trimStart().length; y -= said.length - said.trimEnd().length; if (!ties(now.slice(x, y))) { toast('Choose words without [ or ] for a link.', true); return; }
        put(x, y, u.replace(/\(/g, '%28').replace(/\)/g, '%29')); a.setSelectionRange(y, y); tell(); return;
      }
      // words with links that were copied here come with their links
      const h = d.getData('text/html') || ''; if (!/data-shiftdesk/.test(h)) return; const got = untie(wordsIn(h));
      if (!got.runs.length) return; e.preventDefault(); document.execCommand('insertText', false, got.text); if (raw().slice(x, x + got.text.length) !== got.text) return; got.runs.forEach((r) => put(x + r[0], x + r[1], r[2])); tell();
    });
    const take = (e, cut1) => { const x = a.selectionStart, y = a.selectionEnd, l = runs.filter((r) => r[0] < y && r[1] > x).map((r) => [Math.max(r[0], x) - x, Math.min(r[1], y) - x, r[2]]); if (x === y || !l.length || !e.clipboardData) return; e.preventDefault(); const t = tie(raw().slice(x, y), l); e.clipboardData.setData('text/plain', spoken(t)); e.clipboardData.setData('text/html', pageOf1(t)); if (cut1 && !a.readOnly) document.execCommand('delete'); };
    a.addEventListener('copy', (e) => take(e, false)); a.addEventListener('cut', (e) => take(e, true)); return a;
  }
  // a text with links on words, for somewhere else: as a page (Slack and Google keep the links), and as plain text, with the address after the words
  const spoken = (t) => t.replace(TIED, '$1 ($2)'), pageOf1 = (t) => { const e = el('div'), s = el('span'); s.dataset.shiftdesk = '1'; t.split('\n').forEach((l, i) => { if (i) s.append(el('br')); tied(l).forEach((x) => { if (typeof x === 'string') s.append(x.replace(/^ | (?= )/g, '\u00a0')); else { x.removeAttribute('title'); x.removeAttribute('data-w'); s.append(x); } }); }); e.append(s); return e.innerHTML; };
  async function copied(t) {
    if (bare(t) === t) { await navigator.clipboard.writeText(t); return; }
    let done = false; const y = scrollY, was = document.activeElement, a = el('textarea'), put = (e) => { e.preventDefault(); e.stopImmediatePropagation(); e.clipboardData.setData('text/plain', spoken(t)); e.clipboardData.setData('text/html', pageOf1(t)); done = true; };
    a.readOnly = true; a.value = 'x'; Object.assign(a.style, { position: 'fixed', top: '0', opacity: '0' }); document.body.append(a); a.select(); document.addEventListener('copy', put, true); try { document.execCommand('copy'); } finally { document.removeEventListener('copy', put, true); a.remove(); if (was && was.focus) was.focus({ preventScroll: true }); scrollTo(0, y); }
    if (!done) await navigator.clipboard.writeText(spoken(t));
  }
  document.addEventListener('input', relay); window.addEventListener('resize', relay); new MutationObserver(relay).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] }); setInterval(lay, 500);

  // Bold, italic and underlined in a message: the text stays plain, `styles` says where: [[from, to, 'biu'], …], and a link on words is [from, to, 'a', its address]. A line that begins with • or a number is a point of a list.
  const POINT = /^(?:• |\d{1,3}\. )/;
  const WEB = /^https?:\/\/[^\s"'<>\\]{3,2000}$/i, webOf = (t) => { let u = String(t).trim(); if (!u || /\s/.test(u)) return ''; if (!/^[a-z][a-z0-9+.-]*:/i.test(u) || /^[^/]+\.[^/]+:\d/.test(u)) u = `https://${u}`; try { const x = new URL(u); return /^https?:$/.test(x.protocol) && x.hostname.includes('.') && WEB.test(x.href) ? x.href : ''; } catch (_) { return ''; } };
  function rich(text, styles, flat) {
    const out = [], text1 = String(text), runs = Array.isArray(styles) ? styles : [], on1 = runs.filter((r) => r[2] === 'a' && WEB.test(r[3])).sort((a, b) => a[0] - b[0]); let at = 0; const cut = (part, from) => { const to = from + part.length, marks = [...new Set([from, to, ...runs.flatMap((r) => [r[0], r[1]]).filter((n) => n > from && n < to)])].sort((a, b) => a - b); return marks.slice(1).map((end, i) => { const a = marks[i], on = new Set(runs.filter((r) => r[0] <= a && r[1] >= end).map((r) => r[2]).join('')); let n = document.createTextNode(part.slice(a - from, end - from)); for (const k of ['b', 'i', 'u']) if (on.has(k)) { const w = el(k); w.append(n); n = w; } return n; }); };
    const lines = String(text).split('\n'); lines.forEach((l, i) => { let p = at; const plain1 = (l) => (flat ? [l] : linked(l)).flatMap((x) => { const w = typeof x === 'string' ? x : x.textContent, c = cut(w, p); p += w.length; if (typeof x === 'string') return c; x.replaceChildren(...c); return [x]; }), list = !flat && POINT.test(l), nodes = [], end = at + l.length; for (const r of on1) { const a = Math.max(r[0], p), b = Math.min(r[1], end); if (b <= a) continue; nodes.push(...plain1(text1.slice(p, a))); const w = el('a'); w.append(...cut(text1.slice(a, b), a)); w.href = w.title = r[3]; w.target = '_blank'; w.rel = 'noopener noreferrer'; nodes.push(w); p = b; } nodes.push(...plain1(text1.slice(p, end))); if (list) { const b = el('span', 'sd-li'); b.append(...nodes); out.push(b); } else out.push(...nodes, ...(i < lines.length - 1 ? ['\n'] : [])); at += l.length + 1; }); return out;
  }
  /* A sticky note keeps how its words look in the text itself, line by line, so that two windows can still be put together: ⟦bis5cr|words⟧ is b bold, i italic, u underlined, s and a size (2 to 6; 3 is the usual one), c and a color. A line that begins with • or a number is a point of a list. */
  const WORN = /⟦(b?i?u?(?:s[2-6])?(?:c[a-z])?)\|([^⟦⟧\n]*)⟧/g, HUES = { k: ['Black', '#000000'], r: ['Red', '#a11212'], o: ['Brown', '#8a3b00'], g: ['Green', '#14532d'], b: ['Blue', '#123fa8'], p: ['Purple', '#5b1a9e'], m: ['Pink', '#a0115f'] }, SCALE = { 2: .82, 3: 1, 4: 1.25, 5: 1.55, 6: 2 };
  const unworn = (t) => String(t).replace(WORN, '$2'), partsOf = (l) => { const out = []; let at = 0; for (const m of l.matchAll(WORN)) { if (m.index > at) out.push([l.slice(at, m.index), '']); if (m[2]) out.push([m[2], m[1]]); at = m.index + m[0].length; } if (at < l.length) out.push([l.slice(at), '']); return out; };
  const worn = (l) => partsOf(l).flatMap(([t, m]) => { const [, b, i, u, size, c] = /^(b?)(i?)(u?)(?:s(\d))?(?:c(\w))?$/.exec(m), font = size || (HUES[c] && c !== 'k'); return tied(t).map((x) => { let n = typeof x === 'string' ? document.createTextNode(x) : x; [[u, 'u'], [i, 'i'], [b, 'b']].forEach(([on, tag]) => { if (on) { const w = el(tag); w.append(n); n = w; } }); if (font) { const w = el('font'); if (size) w.setAttribute('size', size); if (HUES[c] && c !== 'k') w.setAttribute('color', HUES[c][1]); w.append(n); n = w; } return n; }); });
  // the text as it is shown: a block for each line, and its lists
  function laidOut(t) {
    const out = []; let list = null, next = 0; String(t).split('\n').forEach((l) => {
      const m = /^(?:•|(\d{1,3})\.) /.exec(l), words = worn(m ? l.slice(m[0].length) : l), put = (tag) => { const n = el(tag); n.append(...(words.length ? words : [el('br')])); return n; }; if (!m) { list = null; out.push(put('div')); return; }
      const tag = m[1] ? 'OL' : 'UL', no = +m[1] || 0; if (!list || list.tagName !== tag || (m[1] && no !== next)) { list = el(tag.toLowerCase()); if (m[1] && no !== 1) list.start = no; out.push(list); } next = no + 1; list.append(put('li'));
    }); return out;
  }
  // …and back: what somebody typed there, as it is kept
  function takenIn(box) {
    const lines = []; let now = null; const begin = (p) => { if (!now) { now = { p: p || '', l: [] }; lines.push(now); } return now; };
    const walk = (n, k) => { for (const c of n.childNodes) {
      if (c.nodeType === 3) { c.data.replace(/\u200b/g, '').replace(/\u00a0/g, ' ').split(/\r?\n/).forEach((w, i) => { if (i) { begin(); now = null; } if (w) begin().l.push([w, k]); }); continue; }
      if (c.nodeType !== 1) continue; const g = c.tagName; if (g === 'BR') { begin(); now = null; continue; } const block = /^(DIV|P|LI|UL|OL)$/.test(g), y = { ...k }; if (block && now && (g === 'LI' || now.l.length)) now = null;
      if (g === 'LI') begin(n.tagName === 'OL' ? `${(n.start || 1) + [...n.children].filter((x) => x.tagName === 'LI').indexOf(c)}. ` : '• '); if (/^(B|STRONG)$/.test(g)) y.b = 'b'; if (/^(I|EM)$/.test(g)) y.i = 'i'; if (g === 'U') y.u = 'u'; if (g === 'A' && WEB.test(c.href)) y.a = c.href;
      if (g === 'FONT') { const z = c.getAttribute('size'), h = (c.getAttribute('color') || '').toLowerCase(), f = Object.keys(HUES).find((x) => HUES[x][1] === h); if (/^[2-6]$/.test(z)) y.s = z === '3' ? '' : `s${z}`; if (f) y.c = f === 'k' ? '' : `c${f}`; } walk(c, y); if (block) now = null; } };
    walk(box, {}); return lines.map(({ p, l }) => {
      const one = []; l.forEach(([w, k]) => { const m = [k.b, k.i, k.u, k.s, k.c].map((x) => x || '').join(''), z = one[one.length - 1], a = k.a || ''; if (z && z[1] === m && z[2] === a) z[0] += w; else one.push([w, m, a]); });
      return p + one.map(([w, m, a]) => { const t = w.replace(/⟦/g, '[').replace(/⟧/g, ']'), own = a && linked(t), plain = own && own.length === 3 && !own[0] && !own[2], x = a && !plain && ties(t) ? `[${t}](${a.replace(/\(/g, '%28').replace(/\)/g, '%29')})` : t; return m ? `⟦${m}|${x}⟧` : x; }).join('');
    }).join('\n');
  }
  // for somewhere else: the words with their looks, which a note takes back as they were
  const pageOf2 = (t) => { const e = el('div'), s = el('span'); s.dataset.shiftdesk = '1'; s.dataset.note = t; t.split('\n').forEach((l, i) => { if (i) s.append(el('br')); s.append(...worn(l)); }); s.querySelectorAll('a').forEach((a) => { a.removeAttribute('title'); a.removeAttribute('data-w'); }); e.append(s); return e.innerHTML; };
  const wordsIn = (h) => { const doc = new DOMParser().parseFromString(h, 'text/html'), read = (n) => (n.nodeType === 3 ? n.data.replace(/\u00a0/g, ' ') : n.nodeName === 'BR' ? '\n' : n.nodeName === 'A' && WEB.test(n.href) && ties(n.textContent) ? `[${n.textContent}](${n.href.replace(/\(/g, '%28').replace(/\)/g, '%29')})` : [...n.childNodes].map(read).join('')); return read(doc.querySelector('[data-shiftdesk]')); };
  /* Where a sticky note is typed. Its `value` is the text as it is kept, so whatever reads or fills it is the same as for a box. */
  function noteBox(text, name, hint, off) {
    const t = el('div', 'sd-nt'), empty = () => t.classList.toggle('none', !t.textContent && !t.querySelector('li')), told = () => t.dispatchEvent(new Event('input', { bubbles: true })); t.setAttribute('role', 'textbox'); t.setAttribute('aria-multiline', 'true'); t.setAttribute('aria-label', name); t.dataset.hint = hint; t.spellcheck = true; t.contentEditable = String(!off); if (off) t.setAttribute('aria-readonly', 'true');
    const spot = () => { const s = getSelection(); return s.rangeCount && t.contains(s.anchorNode) && t.contains(s.focusNode) ? s.getRangeAt(0) : null; }, end = () => { const s = getSelection(); s.selectAllChildren(t); s.collapseToEnd(); }, here = () => { const r = spot(); if (document.activeElement !== t) t.focus({ preventScroll: true }); if (!r || !spot()) end(); };
    Object.defineProperty(t, 'value', { configurable: true, get: () => takenIn(t), set: (v) => { const had = document.activeElement === t; t.replaceChildren(...(v ? laidOut(v) : [])); empty(); if (had) end(); } }); t.value = text;
    // what the browser is asked to do. Its sizes are compared with its own, so ours are out of the way for that moment
    const ask1 = (what, v) => { t.classList.add('raw'); try { document.execCommand('styleWithCSS', false, false); document.execCommand(what, false, v); } finally { t.classList.remove('raw'); } };
    // a size or a color: of the words that are chosen, or of the whole note when there are none
    const whole = (what, v) => { here(); const r = spot(); if (!r.collapsed || !t.textContent) { ask1(what, v); told(); return; } const n = r.startContainer, at = r.startOffset, s = getSelection(); s.selectAllChildren(t); ask1(what, v); if (n !== t && t.contains(n)) s.collapse(n, Math.min(at, n.nodeType === 3 ? n.length : n.childNodes.length)); else s.collapseToEnd(); told(); };
    const first = () => { const r = spot(), w = document.createTreeWalker(t, NodeFilter.SHOW_TEXT); if (r && r.collapsed && r.startContainer !== t) return r.startContainer.nodeType === 1 ? r.startContainer : r.startContainer.parentElement; for (let n = w.nextNode(); n; n = w.nextNode()) if (!r || r.collapsed || (r.intersectsNode(n) && !(n === r.startContainer && r.startOffset === n.length) && !(n === r.endContainer && !r.endOffset))) return n.parentElement; return t; }, near = (q) => { const f = first().closest(q); return f && t.contains(f) && f !== t ? f : null; };
    t.size = () => +((near('font[size]') || t).getAttribute('size') || 3); t.hue = () => { const f = near('font[color]'), h = f ? f.getAttribute('color').toLowerCase() : ''; return Object.keys(HUES).find((x) => HUES[x][1] === h) || 'k'; };
    t.grow = (d) => { here(); whole('fontSize', Math.max(2, Math.min(6, t.size() + d))); }; t.paint = (c) => whole('foreColor', HUES[c][1]); t.mark = (what) => { here(); ask1(what); told(); }; t.add = (w) => { here(); document.execCommand('insertText', false, w); }; t.is = (what) => document.activeElement === t && document.queryCommandState(what);
    t.addEventListener('input', (e) => { if (/^delete/.test(e.inputType || '') && !t.textContent && !t.querySelector('li')) setTimeout(() => { const b = t.querySelector('br'), s = getSelection(); if (t.textContent || document.activeElement !== t) return; s.removeAllRanges(); s.collapse(b && !b.closest('b, i, u, font') ? b.parentNode : t, 0); state0(); }, 0); t.querySelectorAll('[style]').forEach((x) => x.removeAttribute('style')); empty(); tipOff(0); }, true);
    // the addresses in it are links, also the ones that were only typed
    t.onblur = () => { const w = document.createTreeWalker(t, NodeFilter.SHOW_TEXT); for (let n = w.nextNode(); n; n = w.nextNode()) if (LINK.test(n.data) && !n.parentElement.closest('a')) { t.value = takenIn(t); return; } };
    const state0 = () => { if (t.onkeyup) t.onkeyup(); };
    t.onclick = (e) => { const a = e.target.closest('a'); if (!a || e.defaultPrevented || !t.isContentEditable) return; e.preventDefault(); const s = getSelection(); if (s.isCollapsed) window.open(a.href, '_blank', 'noopener'); };
    t.onmouseover = (e) => { const a = e.target.closest('a'); if (!a || !t.isContentEditable || webOf(a.textContent) === a.href) return; tipOn(a, () => { t.focus({ preventScroll: true }); const s = getSelection(); s.selectAllChildren(a); document.execCommand('unlink'); s.collapseToEnd(); told(); }); }; t.onmouseout = (e) => { if (e.target.closest('a')) tipOff(300); };
    const take = (e) => {
      const r = spot(); if (!r || r.collapsed || !e.clipboardData) return; let d = el('div'); d.append(r.cloneContents()); for (let n = r.commonAncestorContainer; n && n !== t; n = n.parentNode) if (n.nodeType === 1 && /^(B|STRONG|I|EM|U|FONT|A|UL|OL)$/.test(n.tagName)) { const w = n.cloneNode(false); w.append(...d.childNodes); d.append(w); }
      const x = takenIn(d); e.preventDefault(); e.clipboardData.setData('text/plain', spoken(unworn(x))); e.clipboardData.setData('text/html', pageOf2(x)); if (e.type === 'cut' && t.isContentEditable) document.execCommand('delete');
    }; t.oncopy = t.oncut = take;
    t.onpaste = (e) => {
      const d = e.clipboardData; if (!d) return; const w = (d.getData('text/plain') || '').replace(/\r/g, ''); if (!w.trim()) return; e.preventDefault(); e.stopPropagation(); const r = spot(), u = /^(?:https?:\/\/|www\.)\S+$/i.test(w.trim()) ? webOf(w) : '', said1 = r && !r.collapsed ? r.toString() : '';
      if (u && said1.trim() && !webOf(said1.trim())) { if (!ties(said1)) { toast(said1.includes('\n') ? 'Choose words in one line for a link.' : 'Choose words without [ or ] for a link.', true); return; } document.execCommand('createLink', false, u); getSelection().collapseToEnd(); told(); return; }
      const h = d.getData('text/html') || '', own = /data-shiftdesk/.test(h) ? new DOMParser().parseFromString(h, 'text/html').querySelector('[data-shiftdesk]') : null; if (!own) { document.execCommand('insertText', false, w); return; }
      const x = own.dataset.note || wordsIn(h), b = el('div'); b.append(...(x.includes('\n') || /^(?:•|\d{1,3}\.) /.test(x) ? laidOut(x) : worn(x))); ask1('insertHTML', b.innerHTML); told();
    };
    t.ondragstart = (e) => e.preventDefault(); t.ondrop = (e) => { if (![...e.dataTransfer.files].length) e.preventDefault(); }; return t;
  }
  // …and out of the box where it is typed: the text, and where it is bold, italic or underlined
  function typedIn(box) {
    let text = ''; const runs = []; const line = () => { if (text && !text.endsWith('\n')) text += '\n'; };
    const walk = (n, on) => { for (const c of n.childNodes) { if (c.nodeType === 3) { const w = c.data.replace(/\u00a0/g, ' ').replace(/\u200b/g, ''); const own = w.replace(/\n+$/, ''); if (own && on) runs.push([text.length, text.length + own.length, on]); text += w; continue; } if (c.nodeType !== 1) continue; const g = c.tagName; if (g === 'BR') { if (c.nextSibling || !/^(DIV|P|LI)$/.test(n.tagName) || n === box) text += '\n'; continue; } const block = /^(DIV|P|LI|UL|OL)$/.test(g); if (block) line(); if (g === 'LI') text += n.tagName === 'OL' ? `${[...n.children].indexOf(c) + 1}. ` : '• '; const from1 = text.length; const now = [...new Set(on + ({ B: 'b', STRONG: 'b', I: 'i', EM: 'i', U: 'u' }[g] || ''))].join(''); walk(c, now); if (g === 'A' && WEB.test(c.href) && text.length > from1) runs.push([from1, text.length, 'a', c.href]); if (block && c.nextSibling) line(); } };
    walk(box, ''); const lead = text.length - text.trimStart().length, all = text.trim(), styles = []; runs.map(([a, b, ...k]) => [Math.max(0, a - lead), Math.min(all.length, b - lead), ...k]).filter(([a, b]) => b > a).forEach((r) => { const l = styles[styles.length - 1]; if (l && l[1] === r[0] && l[2] === r[2] && l[3] === r[3]) l[1] = r[1]; else styles.push(r); }); return { text: all, styles };
  }

  // When something was written: Today, Yesterday, or the day; and the time
  const nth = (n) => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'), hourAt = (d, o) => d.toLocaleTimeString('en-US', o || { hour: 'numeric', minute: '2-digit' });
  const onDay = (d, short1) => { const now = new Date(), n = Math.round((new Date(now).setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 864e5); if (n === 0 || n === 1) return n ? 'Yesterday' : 'Today'; const m = `${d.toLocaleDateString('en-US', { month: short1 ? 'short' : 'long' })} ${nth(d.getDate())}${d.getFullYear() === now.getFullYear() ? '' : `, ${d.getFullYear()}`}`; return short1 ? m : `${d.toLocaleDateString('en-US', { weekday: 'long' })}, ${m}`; };
  // `thread`: the message whose replies are open beside the chat; `replying`: what a message being typed answers; `unread`: threads with something new in them
  let thread = 0; const replying = {}, editing = {}, resting = {}, unread = new Set(), QUICK = ['👍', '❤️', '😂', '🎉', '🙏', '✅', '👀', '😢'], more1 = (x) => x[5] || {}, byAt = (at) => chat.rows.find((x) => x[0] === at), LOST = 'This message was deleted', brief1 = (x) => (more1(x).g ? LOST : x[3].replace(/\s+/g, ' ').slice(0, 120) || 'Photo'), whose1 = (x) => (key(x[1]) === key(chat.me) ? 'You' : x[1]);
  function react(x, e) {
    const o = { ...(more1(x).e || {}) }, l = o[e] || [], on = !l.some((n) => key(n) === key(chat.me)); o[e] = on ? [...l, chat.me] : l.filter((n) => key(n) !== key(chat.me)); if (!o[e].length) delete o[e]; x[4] = x[4] || ''; x[5] = { ...more1(x), e: o }; again1();
    line = line.then(async () => { try { const m = await team.react(x[0], e, on); if (m) mailed(m, true); } catch (er) { toast(er.message, true); try { const m = await team.mail(); if (m) mailed(m, true); } catch (_) { /* it is said above */ } } });
  }
  function choose(title, go) { const { n, close } = sheet(title), box = el('div', 'sd-faces all'); box.append(...EMOJI.flatMap(([name, l]) => { const g = el('div'); l.split(' ').forEach((x) => { const b = el('button', 'sd-face', x); b.type = 'button'; b.onclick = () => { close(); go(x); }; g.append(b); }); return [el('b', '', name), g]; })); n.append(box); box.querySelector('button').focus(); }
  function forward(x) {
    const { n, close } = sheet('Forward Message'), l = el('div', 'sd-mates'), all = everyone().map((id) => { const c = el('input'), m = el('label', 'sd-mate'); c.type = 'checkbox'; m.append(c, face(id, isGroup(id) ? 'group' : ''), el('span', '', called(id))); l.append(m); return [c, id]; }), what = el('p', 'sd-q'), acts = el('div', 'sd-acts');
    what.append(el('b', '', whose1(x)), el('span', '', brief1(x))); acts.append(btn('Forward', '', () => { const to = all.filter(([c]) => c.checked).map((y) => y[1]); if (!to.length) { toast('Choose who gets it.', true); return; } close(); const l1 = to.map((id) => ({ to: id, text: x[3], id: x[4] || '', more: { f: x[0] }, from: more1(x).f || x[1], styles: more1(x).s, after: Infinity })); l1.forEach(post); line.then(() => { if (!l1.some((p) => waiting.includes(p))) toast('Forwarded.'); }); })); n.classList.add('sd-fwd'); n.append(what, l, acts); l.querySelector('input').focus();
  }
  // other words in a message of their own; the same words are no change
  function amend(x, text, styles) {
    const J = JSON.stringify; if (text === x[3] && J(styles) === J(more1(x).s || [])) return; const o = { ...more1(x), d: Date.now(), s: styles }; if (!styles.length) delete o.s; chat = { ...chat, rows: chat.rows.map((y) => (y[0] === x[0] ? [y[0], y[1], y[2], text, y[4] || '', o] : y)) }; again1();
    line = line.then(async () => { try { const m = await team.amend(x[0], text, styles); if (m) mailed(m, true); } catch (er) { toast(er.message, true); try { const m = await team.mail(); if (m) mailed(m, true); } catch (_) { /* it is said above */ } } });
  }
  function unsend(x) {
    const { n, close } = sheet('Delete Message'), what = el('p', 'sd-q'), acts = el('div', 'sd-acts'), both = !!x[3] && !!x[4], go = (only) => {
      close(); chat = { ...chat, rows: chat.rows.map((y) => (y[0] !== x[0] ? y : only ? [y[0], y[1], y[2], y[3], '', { ...more1(y), p: 1 }] : [y[0], y[1], y[2], '', '', { g: 1, ...(more1(y).t ? { t: more1(y).t } : {}) }])) }; again1();
      line = line.then(async () => { try { const m = await team.unsend(x[0], only); if (m) mailed(m, true); toast(only ? 'The photo is deleted.' : 'Deleted.'); } catch (er) { toast(er.message, true); try { const m = await team.mail(); if (m) mailed(m, true); } catch (_) { /* it is said above */ } } });
    };
    what.append(el('b', '', x[4] ? (x[3] ? 'Your Message And Photo' : 'Your Photo') : 'Your Message'), el('span', '', brief1(x))); acts.append(btn(x[4] && !x[3] ? 'Delete Photo' : 'Delete Message', 'sd-kill', () => go(false)), ...(both ? [btn('Delete Only The Photo', 'ghost', () => go(true))] : []), btn('Cancel', 'ghost', close)); n.classList.add('sd-fwd'); n.append(what, ...(x[4] ? [photo(x[4])] : []), el('p', '', 'You can’t bring it back. The chat will say that a message was deleted here.'), acts); acts.lastChild.focus();      // (Enter deletes nothing by mistake)
  }
  // One message. `near`: right after one of the same person; `inside`: in the thread
  function bubble(x, near, inside, open) {
    const d = new Date(x[0]), mine = key(x[1]) === key(chat.me), o = more1(x), m = el('div', `sd-m${mine ? ' me' : ''}${near ? ' near' : ''}`), head = el('small'), stamp1 = () => { const t = el('time', '', hourAt(d)); t.dateTime = d.toISOString(); t.title = `${onDay(d)} at ${hourAt(d, { hour: 'numeric', minute: '2-digit', second: '2-digit' })}`; return t; }; m.dataset.at = x[0];
    if (!mine) head.append(face(x[1])); head.append(el('b', '', mine ? 'You' : x[1]), ' ', stamp1()); m.append(head); if (o.f) m.append(el('div', 'sd-fw', `Forwarded, from ${key(o.f) === key(chat.me) ? 'you' : o.f}`));
    if (o.r) { const r = byAt(o.r), q = el('button', 'sd-q'); q.type = 'button'; if (r) q.append(el('b', '', whose1(r)), el('span', '', brief1(r))); else { q.textContent = 'An older message'; q.disabled = true; } q.onclick = () => { const to = document.querySelector(`.sd-log [data-at="${o.r}"]`); if (!to) return; to.scrollIntoView({ block: 'center' }); to.classList.add('lit'); setTimeout(() => to.classList.remove('lit'), 1600); }; m.append(q); }
    if (o.g) m.append(el('p', 'off', LOST)); else if (x[4]) m.append(photo(x[4])); else if (o.p) m.append(el('p', 'off', 'This photo was deleted')); if (!o.g && (x[3] || !(x[4] || o.p))) { const p = el('p', big(x[3]) ? 'big' : ''); p.append(...rich(x[3], o.s)); m.append(p); } if (o.g) m.lastChild.title = `${onDay(d)} at ${hourAt(d)}`; else if (o.d) { const w = el('span', 'sd-ed', '(edited)'), on = new Date(o.d); w.title = `Edited ${onDay(on)} at ${hourAt(on)}`; const q = m.lastChild; if (q.tagName === 'P' && x[3]) (q.lastElementChild && q.lastElementChild === q.lastChild && q.lastChild.className === 'sd-li' ? q.lastChild : q).append(' ', w); else m.append(w); }
    const es = Object.entries(o.e || {}); if (es.length) { const r = el('div', 'sd-rxs'); r.append(...es.map(([e, who]) => { const b = el('button', 'sd-rx', `${e} ${who.length}`); b.type = 'button'; b.title = who.map((n) => (key(n) === key(chat.me) ? 'You' : n)).join(', '); b.setAttribute('aria-label', `${e}, ${b.title}`); b.setAttribute('aria-pressed', String(who.some((n) => key(n) === key(chat.me)))); b.onclick = () => react(x, e); return b; })); m.append(r); }
    const kids = inside ? [] : chat.rows.filter((y) => more1(y).t === x[0]); if (kids.length) { const live = kids.filter((y) => !more1(y).g), b = el('button', `sd-th${unread.has(x[0]) ? ' new' : ''}`), last = new Date((live.length ? live : kids).at(-1)[0]), who = [...new Map(live.map((y) => [key(y[1]), y[1]])).values()].slice(0, 3); b.type = 'button'; b.append(...who.map((n) => face(n)), el('b', '', live.length ? `${live.length} ${live.length === 1 ? 'Reply' : 'Replies'}` : 'Thread'), el('span', '', `${unread.has(x[0]) ? 'New' : 'Last'}, ${onDay(last, true)} at ${hourAt(last)}`)); b.onclick = () => open.thread(x[0]); m.append(b); }
    const tools = el('div', 'sd-tl'), small = (name, go) => { const b = el('button', '', name); b.type = 'button'; b.onclick = go; return b; }; if (near) tools.append(stamp1()); if (o.g) return m;
    tools.append(small('React', () => { tools.replaceChildren(...QUICK.map((e) => { const b = small(e, () => react(x, e)); b.className = 'e'; return b; }), small('More', () => choose('Choose An Emoji', (e) => react(x, e)))); tools.querySelector('button').focus(); })); if (!inside) tools.append(small('Reply', () => open.reply(x[0])), small('Thread', () => open.thread(more1(x).t || x[0]))); tools.append(small('Forward', () => forward(x))); if (mine && !o.f) tools.append(small('Edit', () => open.edit(x, inside))); if (mine) tools.append(small('Delete', () => unsend(x))); m.append(tools); return m;
  }
  const going = (p, paint) => { const m = el('div', 'sd-m me wait'), s = el('small', '', p.bad ? 'Not Sent' : 'You, sending…'); m.append(s); if (p.from) m.append(el('div', 'sd-fw', `Forwarded, from ${key(p.from) === key(chat.me) ? 'you' : p.from}`)); if (p.id) m.append(photo(p.id)); if (p.text) { const w = el('p', big(p.text) ? 'big' : ''); w.append(...rich(p.text, (p.more || {}).s || p.styles)); m.append(w); } if (p.bad) { const a = el('div', 'sd-again'); a.append(btn('Try Again', 'ghost sm', () => post(p)), btn('Remove', 'ghost sm', () => { waiting = waiting.filter((x) => x !== p); paint(); })); m.append(a); m.classList.add('bad'); } return m; };
  // The drawings of the list buttons and the link button
  const draw1 = (b, kind) => { const ns = 'http://www.w3.org/2000/svg', put = (to, tag, a, text) => { const x = document.createElementNS(ns, tag); Object.entries(a).forEach(([k, v]) => x.setAttribute(k, v)); if (text) x.textContent = text; to.append(x); return x; }, s = put(b, 'svg', { viewBox: '0 0 24 24', width: 18, height: 18, fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'aria-hidden': 'true' }); if (kind === 'link') { put(s, 'path', { d: 'M10 13.5a4.5 4.5 0 0 0 6.6.4l2.6-2.6a4.5 4.5 0 0 0-6.4-6.4l-1.5 1.5M14 10.5a4.5 4.5 0 0 0-6.6-.4l-2.6 2.6a4.5 4.5 0 0 0 6.4 6.4l1.5-1.5' }); return; } [5, 12, 19].forEach((y, i) => { put(s, 'path', { d: `M10 ${y}H21` }); if (kind === 'dots') put(s, 'circle', { cx: 4, cy: y, r: 1.9, fill: 'currentColor', stroke: 'none' }); else put(s, 'text', { x: 1.5, y: y + 3, 'font-size': 8.5, 'font-weight': 700, fill: 'currentColor', stroke: 'none' }, String(i + 1)); }); };
  // Where a message is typed: the chat, or the thread. `slot`: whose draft it is; `more`: what it answers
  function writer(name, hint, slot, more, after) {
    const form = el('form', 'sd-cf'), t = el('div', 'sd-ty'), quote = el('div', 'sd-ans'), bar = el('div', 'sd-fmt'); t.contentEditable = 'true'; t.setAttribute('role', 'textbox'); t.setAttribute('aria-multiline', 'true'); t.setAttribute('aria-label', name); t.dataset.hint = hint; t.spellcheck = true;
    // the caret goes to the end, unless it is in the box already
    const here = () => { t.focus(); const s = getSelection(); if (!s.rangeCount || !t.contains(s.anchorNode) || (s.anchorNode === t && !s.anchorOffset)) { s.selectAllChildren(t); s.collapseToEnd(); } }, empty = () => t.classList.toggle('none', !t.textContent && !t.querySelector('li')), clear1 = () => { t.replaceChildren(); empty(); };
    bar.setAttribute('role', 'toolbar'); bar.setAttribute('aria-label', 'Text Style'); const marks = [['B', 'Bold (Ctrl + B)', 'bold'], ['I', 'Italic (Ctrl + I)', 'italic'], ['U', 'Underline (Ctrl + U)', 'underline'], ['', 'Bullets', 'insertUnorderedList'], ['', 'Numbers', 'insertOrderedList']].map(([w, title, what]) => { const b = el('button', `f-${what}`, w); if (!w) draw1(b, title === 'Bullets' ? 'dots' : 'numbers'); b.type = 'button'; b.title = title; b.setAttribute('aria-label', title.replace(/ \(.*/, '')); b.onmousedown = (e) => e.preventDefault(); b.onclick = () => { here(); document.execCommand(what); t.oninput(); state1(); }; bar.append(b); return [b, what]; });
    // a link on words: they are selected and the address is pasted on them, or the Link button asks for it. In a link that is there, the button changes it or takes it off
    const spot = () => { const s = getSelection(); return s.rangeCount && t.contains(s.anchorNode) && t.contains(s.focusNode) ? s.getRangeAt(0) : null; }, inLink = () => { const r = spot(), n = r && (r.startContainer.nodeType === 1 ? r.startContainer : r.startContainer.parentElement), a = n && n.closest('a'); return a && t.contains(a) ? a : null; }, choose = (r) => { t.focus(); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }, onWords = (u) => { document.execCommand('createLink', false, u); getSelection().collapseToEnd(); t.oninput(); state1(); };
    const panel = el('div', 'sd-lnk'), words1 = el('input'), addr = el('input'), wrap1 = (name, i) => { const l = el('label', 'sd-field'); i.type = 'text'; i.setAttribute('aria-label', name); i.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); putLink(); } if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); noLink(); } }; l.append(el('span', '', name), i); return l; }, w1 = wrap1('Words', words1), w2 = wrap1('Paste The Address', addr); words1.maxLength = 300; addr.maxLength = 2000; let kept1 = null, link0 = null;
    const noLink = (quiet) => { panel.hidden = true; linkB.setAttribute('aria-expanded', 'false'); if (!quiet) { if (kept1 && t.contains(kept1.startContainer)) choose(kept1); else here(); } }, whole1 = (a) => { const r = document.createRange(); r.selectNodeContents(a); return r; };
    const putLink = () => { const u = webOf(addr.value), w = words1.value.trim(); if (!u) { toast('Paste the whole address, like https://…', true); addr.focus(); return; } if (!w1.hidden && !w) { toast('Type the words for the link.', true); words1.focus(); return; } const typed1 = !w1.hidden; noLink(); if (typed1) { document.execCommand('insertText', false, w); const s = getSelection(), n = s.anchorNode, at = s.anchorOffset; if (n && n.nodeType === 3 && at >= w.length) s.setBaseAndExtent(n, at - w.length, n, at); } onWords(u); };
    const ask2 = () => { if (!panel.hidden) { noLink(); return; } here(); link0 = inLink(); const r = link0 ? whole1(link0) : spot().cloneRange(); kept1 = r; w1.hidden = !r.collapsed && !!r.toString().trim(); words1.value = ''; addr.value = link0 ? link0.href : ''; off.hidden = !link0; noFaces(); panel.hidden = false; linkB.setAttribute('aria-expanded', 'true'); (w1.hidden ? addr : words1).focus(); };
    const linkB = el('button', 'f-link'), off = btn('Remove Link', 'ghost sm', () => { noLink(); document.execCommand('unlink'); getSelection().collapseToEnd(); t.oninput(); state1(); }), acts2 = el('div', 'sd-acts'); linkB.type = 'button'; linkB.title = 'Link (Ctrl + K)'; linkB.setAttribute('aria-label', 'Link'); draw1(linkB, 'link'); linkB.setAttribute('aria-expanded', 'false'); linkB.onmousedown = (e) => e.preventDefault(); linkB.onclick = ask2; bar.insertBefore(linkB, bar.children[3]); acts2.append(btn('Add', 'sm', () => putLink()), off, btn('Cancel', 'ghost sm', () => noLink())); panel.hidden = true; panel.setAttribute('role', 'group'); panel.setAttribute('aria-label', 'Link'); panel.append(w1, w2, acts2);
    const state1 = () => { const on = document.activeElement === t; marks.forEach(([b, what]) => b.setAttribute('aria-pressed', String(on && document.queryCommandState(what)))); linkB.setAttribute('aria-pressed', String(on && !!inLink())); }; t.onkeyup = t.onmouseup = t.onfocus = t.onblur = state1; const go = btn('Send', '', () => {}); go.type = 'submit'; const emo = btn('😊', 'ghost sd-emo', () => { faces.hidden = !faces.hidden; emo.setAttribute('aria-expanded', String(!faces.hidden)); if (faces.hidden) here(); }), faces = el('div', 'sd-faces'); emo.setAttribute('aria-label', 'Emoji'); emo.title = 'Emoji'; emo.setAttribute('aria-expanded', 'false'); faces.hidden = true; faces.setAttribute('role', 'group'); faces.setAttribute('aria-label', 'Emoji');
    const noFaces = () => { faces.hidden = true; emo.setAttribute('aria-expanded', 'false'); }; faces.append(...EMOJI.flatMap(([title, l]) => { const g = el('div'); l.split(' ').forEach((x) => { const b = el('button', 'sd-face', x); b.type = 'button'; b.onmousedown = (e) => e.preventDefault(); b.onclick = () => { here(); document.execCommand('insertText', false, x); t.oninput(); }; g.append(b); }); return [el('b', '', title), g]; }));
    const pick = el('input'), pics = el('div', 'sd-pics'), cam = btn('📷', 'ghost sd-emo sd-cam', () => pick.click()); pick.type = 'file'; pick.accept = 'image/*'; pick.multiple = true; pick.hidden = true; pick.setAttribute('aria-label', 'Choose Photos'); cam.setAttribute('aria-label', 'Add A Photo'); cam.title = 'Add A Photo (Or Paste One With Ctrl + V)';
    const mine1 = () => (added[slot()] = added[slot()] || []), drawPics = () => { pics.hidden = !mine1().length; pics.replaceChildren(...mine1().map((id) => { const b = el('button', 'sd-pick1'), i = el('img'); b.type = 'button'; b.setAttribute('aria-label', 'Remove This Photo'); b.title = 'Remove This Photo'; i.alt = ''; i.src = photos.get(id); b.append(i, el('span', '', '×')); b.onclick = () => { added[slot()] = mine1().filter((x) => x !== id); drawPics(); here(); }; return b; })); };
    const add = async (files) => { if (editing[slot()]) { toast('A photo can’t be added to a message you already sent.', true); return; } const to = mine1(); for (const f of files) { if (to.length >= 5) { toast('Five photos at a time.', true); break; } try { to.push(await shrink(f)); } catch (e) { toast(e.message, true); } } if (form.isConnected) { drawPics(); here(); } }; pick.onchange = () => { const l = [...pick.files]; pick.value = ''; add(l); };
    t.onpaste = (e) => { const d = e.clipboardData, l = d ? [...d.files].filter((f) => f.type.startsWith('image/')) : []; const w = d ? d.getData('text/plain') || '' : ''; e.preventDefault(); if (w.trim() || !l.length) { const r = spot(), u = /^(?:https?:\/\/|www\.)\S+$/i.test(w.trim()) ? webOf(w) : '', said1 = r && !r.collapsed ? r.toString().trim() : ''; if (u && said1 && !webOf(said1)) { onWords(u); return; } if (w) document.execCommand('insertText', false, w.replace(/\r/g, '')); return; } add(l); }; t.ondrop = (e) => { const l = [...e.dataTransfer.files].filter((f) => f.type.startsWith('image/')); if (l.length) add(l); e.preventDefault(); };
    // a message of their own comes into the box to be edited; what was being typed there waits, and comes back after it
    const over = () => { const k = slot(), w = resting[k] || {}; delete editing[k]; delete resting[k]; if (w.d) drafts[k] = w.d; else delete drafts[k]; if (w.r) replying[k] = w.r; load(); }, edit = (x) => { const k = slot(); if (!editing[k]) resting[k] = { d: drafts[k], r: replying[k] }; delete replying[k]; editing[k] = x[0]; drafts[k] = rich(x[3], more1(x).s, true).map((n) => (typeof n === 'string' ? document.createTextNode(n) : n)); load(); t.focus(); const s = getSelection(); s.selectAllChildren(t); s.collapseToEnd(); };
    const load = () => { noFaces(); noLink(true); t.replaceChildren(...(drafts[slot()] || []).map((n) => n.cloneNode(true))); empty(); drawPics(); answers(); };
    const answers = () => {
      const now = editing[slot()]; go.textContent = go.dataset.b = now ? 'Save' : 'Send'; cam.hidden = !!now; if (now) pics.hidden = true; if (now) { const x = byAt(now); if (!x || more1(x).g) { over(); return; } const q = el('p', 'sd-q'); q.append(el('b', '', 'Edit Message'), el('span', '', brief1(x))); quote.hidden = false; quote.replaceChildren(q, btn('Cancel Edit', 'ghost sm', () => { over(); here(); })); return; }
      let x = replying[slot()] && byAt(replying[slot()]); if (x && more1(x).g) x = null; if (!x && chat && replying[slot()]) delete replying[slot()]; quote.hidden = !x; if (!x) return; const q = el('p', 'sd-q'); q.append(el('b', '', `Reply To ${whose1(x) === 'You' ? 'Yourself' : x[1]}`), el('span', '', brief1(x))); quote.replaceChildren(q, btn('Cancel Reply', 'ghost sm', () => { delete replying[slot()]; answers(); here(); }));
    };
    form.onkeydown = (e) => { if (e.key === 'Escape' && faces.hidden && panel.hidden && editing[slot()]) { e.preventDefault(); e.stopPropagation(); over(); here(); return; } if (e.key === 'Escape' && !faces.hidden) { e.stopPropagation(); noFaces(); here(); } }; form.append(faces, quote, panel, pics, pick, t, bar, cam, emo, go);
    t.oninput = () => { empty(); drafts[slot()] = [...t.childNodes].map((n) => n.cloneNode(true)); }; t.onkeydown = (e) => { if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'k') { e.preventDefault(); ask2(); return; } if (e.key !== 'Enter' || e.isComposing) return; e.preventDefault(); if (!e.shiftKey) { form.requestSubmit(); return; } const at = getSelection().anchorNode, li = at && (at.nodeType === 1 ? at : at.parentElement).closest('li'); document.execCommand(li ? 'insertParagraph' : 'insertLineBreak'); t.oninput(); };
    form.onsubmit = (e) => { e.preventDefault(); const { text: x, styles } = typedIn(t), l = mine1(), old = editing[slot()] && byAt(editing[slot()]); if (old) { if (!x && !old[4]) { toast('Type your message first, or press Delete on the message.', true); return; } if (x.length > 4000) { toast('That message is too long. Please make it shorter.', true); return; } over(); amend(old, x, styles); t.focus(); return; } if ((!x && !l.length) || !chatWith) return; if (x.length > 4000) { toast('That message is too long. Please make it shorter.', true); return; } const a = { ...more() }, all = l.length ? l.map((id, i) => ({ text: i ? '' : x, id })) : [{ text: x, id: '' }]; if (replying[slot()]) a.r = replying[slot()]; clear1(); delete drafts[slot()]; delete added[slot()]; delete replying[slot()]; noFaces(); noLink(true); drawPics(); answers(); all.forEach((p) => post({ to: chatWith, ...p, more: p.text && styles.length ? { ...a, s: styles } : a, after: Infinity })); after(); t.focus(); { const all1 = waiting.slice(-all.length); line.then(() => { if (!all1.some((p) => waiting.includes(p) && p.bad)) did(go, 'Sent'); }); } };
    clear1(); return { form, here, load, edit, answers };
  }
  function drawChat() {
    const box = el('div', 'sd-box sd-chat'), two = el('div', 'sd-ct'), who = el('div', 'sd-cl'), right = el('div', 'sd-cr'), log = el('div', 'sd-log'), aside = el('div', 'sd-cr sd-side2'), log2 = el('div', 'sd-log'), none = el('p', 'sd-none', 'Opening…'), title = el('h2', 'h2'); who.setAttribute('role', 'group'); who.setAttribute('aria-label', 'Shift Leads'); [[log, 'Messages'], [log2, 'Thread']].forEach(([l, name]) => { l.setAttribute('role', 'log'); l.setAttribute('aria-label', name); l.tabIndex = 0; });
    const down = (l) => { l.scrollTop = l.scrollHeight; }, main = writer('Message', 'Type A Message', () => key(chatWith), () => ({}), () => { if (hunt) { find1.value = hunt = ''; paint(); } down(log); }), side1 = writer('Reply In Thread', 'Reply In Thread', () => `${key(chatWith)} ${thread}`, () => ({ t: thread }), () => down(log2)), shut = btn('Close Thread', 'ghost sm', () => { thread = 0; paint(); main.here(); }), th = el('div', 'sd-ch'); th.append(el('h2', 'h2', 'Thread'), shut); aside.append(th, log2, side1.form); aside.setAttribute('role', 'region'); aside.setAttribute('aria-label', 'Thread');
    // finding a word or a phrase: `hunt` is what is typed; what has it stands over the chat, the newest first, and a click goes to that message
    const find1 = el('input', 'sd-find'), found = el('div', 'sd-found'); find1.type = 'search'; find1.placeholder = 'Find A Word Or Phrase'; find1.maxLength = 200; find1.value = hunt; find1.setAttribute('aria-label', 'Find In Messages'); found.hidden = true; found.setAttribute('role', 'region'); found.setAttribute('aria-label', 'Found Messages');
    find1.oninput = () => { hunt = find1.value; seek(); found.scrollTop = 0; }; find1.onkeydown = (e) => { if (e.key === 'Escape' && hunt) { e.preventDefault(); find1.value = hunt = ''; seek(); } };
    const jump = (x) => { find1.value = hunt = ''; chatWith = everyone().find((n) => key(n) === key(talk(x))) || chatWith; thread = more1(x).t || 0; paint(); requestAnimationFrame(() => requestAnimationFrame(() => { const m = [...(thread ? log2 : log).querySelectorAll('[data-at]')].find((n) => +n.dataset.at === x[0]); if (!m) return; m.scrollIntoView({ block: 'center' }); m.classList.add('lit'); setTimeout(() => m.classList.remove('lit'), 2400); })); };
    function seek() {
      const w = hunt.trim().split(/\s+/).filter(Boolean).map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/['’‘]/g, "['’‘]").replace(/["“”]/g, '["“”]')); found.hidden = !w.length; log.classList.toggle('under', !!w.length); if (!w.length) { found.replaceChildren(); return; }
      // the phrase as it is typed; when no message has that, the messages with all of its words
      const mine = chat.rows.filter((x) => x[3] && (huntAll ? everyone().some((n) => key(n) === key(talk(x))) : key(talk(x)) === key(chatWith))); let rx = new RegExp(w.join('\\s+'), 'gi'), l = mine.filter((x) => x[3].search(rx) >= 0), apart = false; if (!l.length && w.length > 1) { const each = w.map((t) => new RegExp(t, 'i')); l = mine.filter((x) => each.every((r) => r.test(x[3]))); rx = new RegExp(w.join('|'), 'gi'); apart = !!l.length; }
      const bar = el('div', 'sd-fh'), few = l.slice(-100).reverse(), say1 = !l.length ? 'No message has this.' : `${l.length} ${l.length === 1 ? 'Message' : 'Messages'}${apart ? ' With These Words' : ''}${l.length > 100 ? ', The Newest 100' : ''}`, count = el('b', '', say1); count.setAttribute('role', 'status'); bar.append(count, picks([[false, 'This Chat'], [true, 'All Chats']], (k) => k === huntAll, (k) => { huntAll = k; seek(); find1.focus(); }));
      found.replaceChildren(bar, ...few.map((x) => {
        const b = el('button', 'sd-hit'), d = new Date(x[0]), h = el('small'), p = el('p'), first = x[3].search(rx), from = first > 90 ? x[3].lastIndexOf(' ', first - 50) + 1 : 0, text = `${from ? '… ' : ''}${x[3].slice(from, from + 320)}${x[3].length > from + 320 ? ' …' : ''}`; b.type = 'button'; b.onclick = () => jump(x);
        h.append(face(x[1]), el('b', '', whose1(x)), el('span', '', `${!huntAll ? '' : x[2] === ALL || isGroup(x[2]) ? `in ${called(x[2])}, ` : key(x[1]) === key(chat.me) ? `to ${x[2]}, ` : ''}${more1(x).t ? 'in a thread, ' : ''}${onDay(d, true)} at ${hourAt(d)}`)); let at = 0; for (const m of text.matchAll(rx)) { p.append(text.slice(at, m.index), el('mark', '', m[0])); at = m.index + m[0].length; } p.append(text.slice(at)); b.append(h, p); return b;
      }));
    }
    const open = { reply: (at) => { replying[key(chatWith)] = at; main.answers(); main.here(); }, thread: (at) => { thread = at; paint(); side1.here(); }, edit: (x, inside) => (inside ? side1 : main).edit(x) };
    const top = el('div', 'sd-ch'), names = el('small'), change = btn('Edit Group', 'ghost sm', () => { const g = crew(chatWith); if (g) grouping(g); }), side = el('div', 'sd-cs'), pic = el('span', 'sd-ca'), id = el('div', 'sd-ci'), head1 = el('div', 'sd-ch'); id.append(title, names); top.append(pic, id, change, find1); head1.append(el('h2', 'h2 sd-t1', 'Messages'), btn('New Group', 'ghost sm', () => grouping(null))); side.append(head1, who); right.append(top, log, found, main.form); two.append(side, right, aside); two.hidden = true; [log, log2].forEach((l) => { let low = true; l.onscroll = () => { low = l.scrollHeight - l.scrollTop - l.clientHeight < 60; }; new ResizeObserver(() => { if (low) down(l); }).observe(l); }); box.append(none, two); body.append(box);
    // a list of messages, with a line for each day; one right after another of the same person, within 5 minutes, needs no name again
    const rows1 = (l, inside) => { let day = '', was = null; return l.flatMap((x) => { const on = onDay(new Date(x[0])), near = on === day && !!was && key(was[1]) === key(x[1]) && x[0] - was[0] < 300000 && !more1(x).r && !more1(x).f; was = x; const m = bubble(x, near, inside, open); if (on === day) return [m]; day = on; const d = el('p', 'sd-day'); d.append(el('span', '', on)); return [d, m]; }); };
    let shown = '', shown2 = 0; const paint = chatNow = () => {
      if (!box.isConnected) { chatNow = null; return; } none.hidden = true; two.hidden = false; const all = everyone(); if (chatTo && !all.some((n) => key(n) === key(chatTo))) toast(`You can’t message ${chatTo} from here.`, true); chatTo = ''; if (!all.some((n) => key(n) === key(chatWith))) chatWith = all.find((n) => fresh(n).length) || all[0] || ''; if (!chatWith) { two.hidden = true; none.hidden = false; none.textContent = 'There is nobody to write to yet.'; return; }
      const l = chat.rows.filter((x) => key(talk(x)) === key(chatWith)), have = new Set(l.map((x) => x[0])), low = log.scrollHeight - log.scrollTop - log.clientHeight < 60 || shown !== chatWith; if (thread && !have.has(thread)) thread = 0; const last = l.length ? l[l.length - 1][0] : 0; if (fresh(chatWith).length && !document.hidden) { fresh(chatWith).forEach((x) => { if (more1(x).t) unread.add(more1(x).t); }); chat.seen[key(chatWith)] = last; team.seen(chatWith, last); } if (!document.hidden) unread.delete(thread);
      const lasts = new Map(chat.rows.map((x) => [key(talk(x)), x])); who.replaceChildren(...all.map((n) => { const b = el('button', 'sd-cw'), k = fresh(n).length; x = lasts.get(key(n)), text = el('span', 'sd-cc'); text.append(el('span', 'sd-cn', called(n))); if (x) { const d = new Date(x[0]), on = onDay(d, true); text.append(el('time', '', on === 'Today' ? hourAt(d) : on), el('span', 'sd-cp', `${whose1(x) === 'You' ? 'You: ' : n === ALL || isGroup(n) ? `${x[1].split(/\s+/)[0]}: ` : ''}${brief1(x)}`)); } b.append(face(n, isGroup(n) ? 'group' : ''), text); b.type = 'button'; b.setAttribute('aria-label', `${called(n)}${k ? `, ${k} new` : ''}`); b.classList.toggle('fresh', !!k); b.setAttribute('aria-pressed', String(n === chatWith)); if (k) text.append(el('span', 'sd-new', String(k))); b.onclick = () => { chatWith = n; thread = 0; paint(); badge(); main.here(); }; return b; }));
      pic.replaceChildren(face(chatWith, isGroup(chatWith) ? 'group' : '')); title.textContent = called(chatWith); { const g = crew(chatWith); poc1 = (chat.pocs || []).some((n) => key(n) === key(chatWith)); change.hidden = !g; names.hidden = !g && !poc1; names.textContent = g ? g.who.map((x) => (key(x) === key(chat.me) ? 'You' : x)).join(', ') : poc1 ? 'FPOC' : ''; }
      const mineNow = waiting.filter((p) => key(p.to) === key(chatWith) && (p.bad || !landed(p))), here = mineNow.filter((p) => !(p.more || {}).t); log.replaceChildren(...rows1(l.filter((x) => !have.has(more1(x).t)), false), ...here.map((p) => going(p, paint))); if (!l.length && !here.length) { const e = el('div', 'sd-nil'); e.append(face(chatWith, isGroup(chatWith) ? 'group' : ''), el('b', '', called(chatWith)), el('p', 'sd-none', 'No messages yet.'), cta('Write A Message', () => main.here(), true)); log.append(e); }; if (low) down(log); if (shown === chatWith) { main.answers(); side1.answers(); }
      two.classList.toggle('th', !!thread); aside.hidden = !thread; if (thread) { const at = thread, kids = l.filter((x) => more1(x).t === at), low2 = log2.scrollHeight - log2.scrollTop - log2.clientHeight < 60 || shown2 !== at; log2.replaceChildren(...rows1([byAt(at), ...kids], true), ...mineNow.filter((p) => (p.more || {}).t === at).map((p) => going(p, paint))); if (low2) down(log2); if (shown2 !== at) side1.load(); } shown2 = thread;
      if (shown !== chatWith) main.load(); shown = chatWith; badge(); seek();
    };
    if (chat) paint(); else team.mail().then((m) => { if (m) { chat = m; paint(); } }).catch((e) => { none.textContent = e.message; toast(e.message, true); });
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && tab === 'mail' && chatNow && chat) chatNow(); });
  // ---- the files the team always uses: one list, the same for all (`links`: as the Sheet has it; `link1`: the one being written, `find2`: what is looked for)
  let links = null, link1 = null, find2 = '', paintLinks = null, wide2 = 1; addEventListener('resize', () => { if (tab === 'links' && paintLinks) paintLinks(true); });
  const FILES1 = [[/docs\.google\.com\/spreadsheets|\.(xlsx?|csv)([?#]|$)/i, 'Sheet', '#1a7f45'], [/docs\.google\.com\/document|\.docx?([?#]|$)/i, 'Document', '#2c62c9'], [/docs\.google\.com\/presentation|\.pptx?([?#]|$)/i, 'Slides', '#a86400'], [/docs\.google\.com\/forms|forms\.gle/i, 'Form', '#7440b8'], [/drive\.google\.com\/(drive\/)?(u\/\d+\/)?folders/i, 'Folder', '#4d5b73'], [/drive\.google\.com/i, 'File', '#4d5b73'], [/\.pdf([?#]|$)/i, 'PDF', '#b3261e']];
  function drawLinks() {
    const box1 = el('div', 'sd-box sd-links'), top = el('div', 'sd-lt'), q = el('input'), slot = el('div'), all = el('div', 'sd-ll sd-pack'), add = btn('Add A Link', 'sm', () => write({ k: '', name: '', url: '', group: '', at: '' }));
    q.type = 'search'; q.placeholder = 'Find A Link'; q.value = find2; q.setAttribute('aria-label', 'Find A Link'); q.oninput = () => { find2 = q.value; list(); }; top.append(el('h2', 'h2 sd-t1', 'Links'), q, add); box1.append(top, slot, all); body.append(box1);
    const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (_) { return ''; } }, kind = (u) => FILES1.find(([r]) => r.test(u)), names = () => [...new Map((links ? links.rows : []).filter((x) => x.group && !x.gone).reverse().map((x) => [x.group.toLowerCase(), x.group])).values()].sort((a, b) => a.localeCompare(b));
    // kept in the Sheet; when somebody else was first, theirs is shown and what is typed stays
    async function keep(x, b) {
      if (b.disabled) return false; wait(b, true); try { links = await team.keepLink({ k: x.k, name: x.name, url: x.url, group: x.group, gone: !!x.gone }, x.at || ''); if (link1 && link1.k === x.k) link1 = null; ask1(); list(); return true; }
      catch (e) { toast(e.message, true); wait(b, false); try { const m = await team.links(); if (m) links = m; const now = links && links.rows.find((y) => y.k === x.k); if (link1 && now && now.at !== link1.at) { link1.at = now.at; link1.theirs = now; ask1(); } list(); } catch (_) { /* it is said above */ } return false; }
    }
    function ask1() {
      const x = link1; add.hidden = !!x; if (!x) { slot.replaceChildren(); return; }
      const f = el('form', 'sd-ff'), field1 = (name, k, max, hint) => { const w = el('label', 'sd-field'), i = el('input'); i.type = 'text'; i.maxLength = max; i.value = x[k]; i.placeholder = hint; i.oninput = () => { x[k] = i.value; }; w.append(el('span', '', name), i); f.append(w); return i; }, name = field1('Name', 'name', 150, 'Like Break Tracker'), url = field1('Link', 'url', 2000, 'Paste it here'), group = field1('Group (Optional)', 'group', 60, 'Like Reports'), set = el('datalist'), acts = el('div', 'sd-acts'), go = btn('Save Link', 'sm', () => {});
      set.id = 'sdGroups'; names().forEach((g) => { const o = el('option'); o.value = g; set.append(o); }); group.setAttribute('list', set.id); f.append(set); url.spellcheck = false;
      if (x.theirs) f.append(el('p', 'sd-fb', `${x.theirs.by || 'Somebody'} ${x.theirs.gone ? 'deleted' : 'changed'} it while you were typing. Save puts yours in place of theirs:`), el('p', 'sd-fa', `${x.theirs.name}\n${x.theirs.url}`));
      go.type = 'submit'; acts.append(go, btn('Cancel', 'ghost sm', () => { link1 = null; ask1(); list(); })); f.append(acts); f.onsubmit = (e) => { e.preventDefault(); if (!x.name.trim() || !x.url.trim()) { toast('Type the name and paste the link.', true); (x.name.trim() ? url : name).focus(); return; } keep(x, go); }; slot.replaceChildren(f);
    }
    const write = (x) => { link1 = x; ask1(); list(); slot.scrollIntoView({ block: 'nearest' }); slot.querySelector('input').focus(); };
    const row = (x) => {
      const r = el('div', 'sd-lk'), k = kind(x.url), at = host(x.url), pic = el('span', 'sd-lx', (k ? k[1] : at || '?')[0].toUpperCase()), mid = el('div', 'sd-lm'), a = el('a', 'sd-ln', x.name), small = el('small', '', `${k ? k[1] : at}${x.by ? ` | ${x.by}, ${x.when.replace(/, \d{4},/, ',')}` : ''}`), acts = el('div', 'sd-la'); pic.setAttribute('aria-hidden', 'true'); if (k) pic.style.background = k[2];
      if (/^https?:\/\//i.test(x.url)) a.href = x.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.title = x.url; mid.append(a, small); r.dataset.k = x.k; r.classList.toggle('on', !!link1 && link1.k === x.k);
      acts.append(btn('Copy', 'ghost sm', async (e) => { const b = e.currentTarget; try { await navigator.clipboard.writeText(x.url); did(b, 'Copied'); toast('The link is copied.'); } catch (_) { toast('Open the link and copy it there.', true); } }), btn('Edit', 'ghost sm', () => write({ ...x })), btn('Delete', 'ghost sm sd-del', async (e) => { if (await keep({ ...x, gone: true }, e.currentTarget)) toast(`${x.name} is deleted. Deleted, at the bottom, brings it back.`); })); r.append(pic, mid, acts); return r;
    };
    function list() {
      if (!links) { all.replaceChildren(el('p', 'sd-none', 'Opening…')); return; } const words = find2.toLowerCase().split(/\s+/).filter(Boolean), here = links.rows.filter((x) => !x.gone), gone = links.rows.filter((x) => x.gone), l = here.filter((x) => words.every((w) => `${x.name} ${x.group} ${x.url}`.toLowerCase().includes(w))).sort((a, b) => a.name.localeCompare(b.name)), out = [], was = all.querySelector('.sd-gone');
      [...names(), ''].forEach((g) => { const m = l.filter((x) => x.group.toLowerCase() === g.toLowerCase()); if (!m.length) return; const s = packed(el('section', 'sd-lg')), grid = el('div', 'sd-lr'); s.n = m.length; if (g || l.some((x) => x.group)) s.append(el('h3', '', g || 'Other Links')); grid.append(...m.map(row)); s.append(grid); out.push(s); });
      wide2 = Math.max(1, Math.floor((all.clientWidth + 14) / 414)); { const fair = Math.max(3, out.reduce((n, s) => n + s.n + 1, 0) / wide2); out.forEach((s) => { s.style.gridColumnEnd = `span ${Math.min(wide2, s.n, Math.ceil((s.n + 1) / fair))}`; }); }
      if (!l.length) out.push(here.length ? nil('No link has this.', cta('Clear Search', () => { q.value = find2 = ''; list(); q.focus(); })) : nil('No links yet.', ...(link1 ? [] : [cta('Add The First Link', () => add.click(), true)])));
      if (gone.length && !words.length) { const d = packed(el('details', 'sd-gone')); d.open = !!was && was.open; d.append(el('summary', '', `Deleted (${gone.length})`), ...gone.map((x) => { const r = el('div', 'sd-fe'); r.append(el('span', '', x.name), btn('Bring Back', 'ghost sm', (e) => keep({ ...x, gone: false }, e.currentTarget))); return r; })); out.push(d); }
      all.replaceChildren(...out); settle(all);
    }
    paintLinks = (fit) => { if (box1.isConnected && (!fit || wide2 !== Math.max(1, Math.floor((all.clientWidth + 14) / 414)))) list(); }; ask1(); list(); team.links().then((m) => { if (m) { links = m; paintLinks(); } }).catch((e) => { if (!links) all.replaceChildren(el('p', 'sd-none', e.message)); });
  }
  // ---- SL Tasks: who did which of the day's tasks. One shift, where a click on a name puts it in or takes it out, or the whole month. `duty`: each month as the Sheet has it; `dutyLine`: the clicks on their way to it
  let duty = {}, dutyAt = null, dutyView = '', dutyWho = '', dutyHalf = '', dutyLine = [], dutyBusy = false, dutyBad = 0, paintDuty = null, noteOn = '', dutyX = null, ticked = '', filled = null;
  const PENS = [['#7cc0ff', '#0f56b3'], ['#ffa198', '#bb2525'], ['#6ce0a0', '#0b7040'], ['#ffd65c', '#7d5800'], ['#ff9fdc', '#a81a80'], ['#5fe0e6', '#00707c'], ['#c9b0ff', '#6232c4'], ['#ffb673', '#a84300'], ['#c6e86a', '#4d6800'], ['#ffbfd0', '#9a1b4d'], ['#a9c1ff', '#3a45b0'], ['#e6cda6', '#7a4a1c']];      // (on a dark page, on a light one)
  const HALVES = ['AM', 'GY'], longDay = (d, o) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', ...o }), aDay = (d, n) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10), aMonth = (m, n) => { const d = new Date(`${m}-15T00:00:00Z`); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 7); };
  const dutyMe = () => (desk.lead ? '' : desk.link ? desk.name : desk.owner), doers = () => [...desk.people.filter((p) => p.lead), ...desk.people.filter((p) => !p.lead && p.task === 'fpoc')], slOf = (n) => doers().find((p) => key(p.name) === key(n));      // (the shift leads, and the FPOCs, who help them)
  // the shift that is on, or the last one that was: somebody on GY still sees last night's in the morning
  function dutyNowAt() { const t = new Date(Date.now() + 8 * 3600e3), h = t.getUTCHours(), p = slOf(dutyMe()), half = p && p.shift ? (p.shift === 'PM' ? 'GY' : 'AM') : h >= 7 && h < 19 ? 'AM' : 'GY'; if (h < (half === 'GY' ? 19 : 7)) t.setUTCDate(t.getUTCDate() - 1); return { date: t.toISOString().slice(0, 10), half }; }
  const dutyName = (n) => { const d = Object.values(duty)[0], own = d && Object.entries(d.short).find(([k]) => key(k) === key(n)); if (own) return own[1]; if (!slOf(n)) return n; const w = n.split(/\s+/); return doers().some((p) => !p.off && key(p.name) !== key(n) && key(p.name.split(/\s+/)[0]) === key(w[0])) && w.length > 1 ? `${w[0]} ${w[w.length - 1][0]}.` : w[0]; };
  const penOf = (n) => { const l = doers(), i = l.findIndex((p) => key(p.name) === key(n)); return PENS[(i < 0 ? [...key(n)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9973, 5) : i) % PENS.length]; };
  const pen = (node, n) => { const [d, l] = penOf(n); node.style.setProperty('--pd', d); node.style.setProperty('--pl', l); return node; };
  const doing = (day, { k, add = [], drop = [], note }) => { const x = day[k] || { n: [] }, n = x.n.filter((y) => !drop.some((z) => key(z) === key(y))); add.forEach((y) => { if (!n.some((z) => key(z) === key(y))) n.push(y); }); const t = note == null ? x.t || '' : note; if (n.length || t) day[k] = { ...x, n, t }; else delete day[k]; };
  const dutyDays = (date) => (duty[date.slice(0, 7)] || { days: {} }).days, dutyDay = (id) => { const l = dutyDays(id); return l[id] || (l[id] = {}); };
  async function readDuty(month) {
    const m = await team.tasks(month); if (!m) return; if (dutyBusy || dutyLine.length) return; const old = Object.values(duty)[0]; if (old && old.at !== m.at) duty = {};      // (something changed: the other months are read again when they are opened)
    duty[month] = m; if (paintDuty) paintDuty();
  }
  function mark(id, op) { doing(dutyDay(id), op); dutyLine.push([id, op]); if (paintDuty) paintDuty(true); sendDuty(); }
  // the clicks go together, one shift at a time; what somebody else changed in it in the meantime comes back with it
  async function sendDuty() {
    if (dutyBusy) return; dutyBusy = true; let again = ''; say('Saving…');
    while (dutyLine.length) {
      await new Promise((ok) => setTimeout(ok, 350)); const id = dutyLine[0][0], ops = []; while (ops.length < 60 && dutyLine[ops.length] && dutyLine[ops.length][0] === id) ops.push(dutyLine[ops.length][1]);
      try { const r = await team.setTasks(id.slice(0, 10), id.slice(11), ops); dutyLine.splice(0, ops.length); const m = duty[id.slice(0, 7)]; if (m) { m.days[id] = r.day; dutyLine.forEach(([i, op]) => { if (i === id) doing(r.day, op); }); if (r.same) Object.values(duty).forEach((x) => { x.at = r.at; }); } if (!r.same) again = id.slice(0, 7); }
      catch (e) { dutyBad++; dutyLine.splice(0, ops.length); toast(e.message, true); say('Not Saved', true); again = id.slice(0, 7); }
    }
    dutyBusy = false; if (state.textContent === 'Saving…') say('Saved'); if (again) { try { await readDuty(again); } catch (_) { /* the next time it is opened */ } } else if (paintDuty) paintDuty();
  }
  function drawDuty() {
    if (!dutyAt) { dutyAt = dutyNowAt(); dutyView = 'month'; }
    const box = el('div', 'sd-box sd-duty'), top = el('div', 'sd-lt'), bar = el('div', 'sd-sift'), out = el('div', 'sd-do'), date = el('input'), who = el('select'), me = dutyMe(), write1 = !desk.lead, month = () => dutyAt.date.slice(0, 7), data = () => duty[month()];
    // the month is the page; Current Shift opens the shift to fill in, and Back or Save comes back to the month
    const half = picks([['AM', 'AM'], ['GY', 'GY']], (x) => x === dutyAt.half, (x) => { dutyAt.half = x; noteOn = ''; paint(); }), both = picks([['', 'All'], ['AM', 'AM'], ['GY', 'GY']], (x) => x === dutyHalf, (x) => { dutyHalf = x; paint(); });
    [[half, 'Shift'], [both, 'Shift']].forEach(([g, n]) => { g.setAttribute('role', 'group'); g.setAttribute('aria-label', n); });
    const to = (d) => { const was = month(); dutyAt.date = d; noteOn = ''; dutyX = null; paint(); if (month() !== was) load(); }, step = (n) => to(dutyView === 'day' ? aDay(dutyAt.date, n) : `${aMonth(month(), n)}-01`), arrow = (t, name, n) => { const b = btn(t, 'ghost sm', () => step(n)); b.setAttribute('aria-label', name); return b; };
    const back = arrow('‹', 'Before', -1), next = arrow('›', 'Next', 1), cur = btn('Current Shift', 'sm', () => { const x = dutyNowAt(); dutyAt.half = x.half; dutyView = 'day'; to(x.date); half.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === x.half))); }), home = btn('Back', 'ghost sm', () => leave()), done1 = btn('Save', 'sm', async () => {
      // each click is on its way already; this waits until all of them are in, and stays here if one is not
      const bad = dutyBad; done1.disabled = true; done1.textContent = 'Saving…'; while (dutyBusy || dutyLine.length) await new Promise((ok) => setTimeout(ok, 60)); done1.disabled = false; done1.textContent = 'Save'; if (!box.isConnected || dutyBad !== bad) return; toast('Saved.'); leave();
    }), leave = () => { dutyView = 'month'; noteOn = ''; dutyX = null; paint(true); }, when = el('b', 'sd-dw'), set = btn('Set Up The List', 'ghost sm', () => setupDuty(data()));
    date.type = 'date'; date.setAttribute('aria-label', 'Date'); date.onchange = () => { if (date.value) to(date.value); }; who.setAttribute('aria-label', 'Name'); who.onchange = () => { dutyWho = who.value; paint(); };
    home.setAttribute('aria-label', 'Back To The Whole Month'); done1.classList.add('sd-dz'); cur.classList.add('sd-dz'); bar.append(back, date, when, next, half, both, who); top.append(home, el('h2', 'h2 sd-t1', 'SL Tasks'), bar, set, cur, done1); box.append(top, out); body.append(box);
    const item = (x) => { const n = x.url && /^https?:\/\//i.test(x.url) ? el('a', '', x.name) : el('span', '', x.name); if (n.tagName === 'A') { n.href = x.url; n.target = '_blank'; n.rel = 'noopener noreferrer'; } return n; };
    // the parts of a shift, each with its tasks. One that was taken off the list is still there where it was used
    const partsOf = (h, used) => { const l = data().list.filter((x) => x.half === h && (!x.gone || used(x.k))), p = [...new Set(l.map((x) => x.part))]; return p.map((n) => [n, l.filter((x) => x.part === n)]); };
    function one() {
      const h = dutyAt.half, id = `${dutyAt.date} ${h}`, day = dutyDays(dutyAt.date)[id] || {}, wd = new Date(`${dutyAt.date}T00:00:00Z`).getUTCDay(), leads = doers().filter((p) => !p.off), here = leads.filter((p) => p.shift === (h === 'GY' ? 'PM' : 'AM') && p.days & (1 << wd)).map((p) => p.name), isMe = (n) => key(n) === key(me);
      const on = [...new Set([...(me && (here.some(isMe) || !leads.some((p) => isMe(p.name))) ? [me] : []), ...here.filter((n) => !isMe(n))])], parts = partsOf(h, (k) => day[k]), all = parts.flatMap((p) => p[1]), done = all.filter((x) => (day[x.k] || { n: [] }).n.length).length;
      const head = el('p', 'sd-dn'); head.append(el('b', '', `${done} of ${all.length} filled in`)); if (all.length) { const m = el('span', 'sd-dm'); m.style.setProperty('--w', `${Math.round(done / all.length * 100)}%`); head.append(m); const mine = [...new Map([...on, ...all.flatMap((x) => (day[x.k] || { n: [] }).n)].map((n) => [key(n), n])).values()], key1 = el('span', 'sd-dk'); mine.forEach((n) => { const p = pen(el('span', 'sd-pn', dutyName(n)), n); p.append(el('small', '', String(all.filter((x) => (day[x.k] || { n: [] }).n.some((y) => key(y) === key(n))).length))); p.title = n; key1.append(p); }); head.append(key1); }
      const grid = el('div', 'sd-dg sd-pack'); parts.forEach(([name, l]) => {
        const s = packed(el('section', `sd-dp${h === 'GY' ? ' gy' : ''}`)), h3 = el('h3', '', name || 'Tasks'); h3.append(el('small', '', `${l.filter((x) => (day[x.k] || { n: [] }).n.length).length} of ${l.length}`)); s.append(h3); l.forEach((x) => {
          const r = el('div', 'sd-dr'), c = day[x.k] || { n: [] }, a = el('div', 'sd-da'), chips = el('div', 'sd-dc'), has = (n) => c.n.some((y) => key(y) === key(n)); a.append(item(x)); r.dataset.k = x.k; r.classList.toggle('done', !!c.n.length);
          if (!write1) chips.append(...(c.n.length ? c.n.map((n) => pen(el('span', 'sd-pen on', dutyName(n)), n)) : [el('span', 'sd-no', 'Not filled in')]));
          else {
            chips.append(...[...on, ...c.n.filter((n) => !on.some((y) => key(y) === key(n)))].map((n) => { const b = pen(el('button', `sd-pen${has(n) ? ' on' : ''}`, dutyName(n)), n); b.type = 'button'; b.title = n; b.dataset.f = `${x.k} ${n}`; b.setAttribute('aria-pressed', String(has(n))); b.setAttribute('aria-label', `${dutyName(n)}, ${x.name}`); b.onclick = () => { ticked = b.dataset.f; mark(id, has(n) ? { k: x.k, drop: [n] } : { k: x.k, add: [n] }); }; return b; }));
            const tools = el('div', 'sd-dt'), left = on.filter((n) => !has(n)); const rest = leads.map((p) => p.name).filter((n) => !on.some((y) => key(y) === key(n)) && !has(n)); if (rest.length) { const p = el('select'); p.setAttribute('aria-label', `Somebody Else, ${x.name}`); p.append(...['', ...rest].map((n) => { const o = el('option', '', n ? dutyName(n) : 'Other'); o.value = n; return o; })); p.onchange = () => { if (p.value) mark(id, { k: x.k, add: [p.value] }); }; tools.append(p); }
            if (on.length > 1 && left.length) { const e = btn('All', 'ghost sm', () => mark(id, { k: x.k, add: left })); e.title = 'Everyone On Shift'; e.setAttribute('aria-label', `Everyone On Shift, ${x.name}`); e.dataset.f = `${x.k} all`; tools.prepend(e); }
            if (!c.t && noteOn !== x.k) { const e = btn('Note', 'ghost sm', () => { noteOn = x.k; paint(); const i = out.querySelector('.sd-dq'); if (i) i.focus(); }); e.setAttribute('aria-label', `Note, ${x.name}`); e.dataset.f = `${x.k} note`; tools.append(e); } r.append(a, chips, tools);
          }
          if (!write1) r.append(a, chips);
          if (write1 && noteOn === x.k) { const i = el('input', 'sd-dq'); let end = false; const save = () => { if (end) return; end = true; noteOn = ''; const v = squash(i.value); if (v !== (c.t || '')) mark(id, { k: x.k, note: v }); else paint(true); }; i.type = 'text'; i.maxLength = 300; i.value = c.t || ''; i.placeholder = 'What was it? Enter saves it'; i.setAttribute('aria-label', `Note, ${x.name}`); i.onblur = save; i.onkeydown = (e) => { if (e.key === 'Enter') save(); if (e.key === 'Escape') { end = true; noteOn = ''; paint(true); } }; r.append(i); }
          else if (c.t) { const p = el(write1 ? 'button' : 'p', 'sd-dv', c.t); if (write1) { p.type = 'button'; p.title = 'Edit Note'; p.onclick = () => { noteOn = x.k; paint(); const i = out.querySelector('.sd-dq'); if (i) i.focus(); }; } r.append(p); }
          if (c.by) a.title = `Last changed by ${c.by}, ${c.at}`; s.append(r);
        }); grid.append(s);
      }); out.replaceChildren(head, grid); settle(grid); { const part = all.length ? Math.round(done / all.length * 100) : 0, m = head.querySelector('.sd-dm'); if (m && filled && filled[0] === id && filled[1] !== part) move(m, [{ width: `${filled[1]}%` }, { width: `${part}%` }], 260, { pseudoElement: '::after' }); filled = [id, part]; if (ticked) { const b = [...grid.querySelectorAll('.sd-pen')].find((y) => y.dataset.f === ticked); if (b) b.classList.add('sd-tick'); ticked = ''; } }
    }
    function sheet1() {
      const m = month(), d = data(), n = new Date(Date.UTC(+m.slice(0, 4), +m.slice(5), 0)).getUTCDate(), days = Array.from({ length: n }, (_, i) => `${m}-${String(i + 1).padStart(2, '0')}`), today = dutyNowAt().date, wrap = el('div', 'sd-dx'), t = el('table', 'sd-mt'), hd = el('thead'), hr = el('tr'), first = el('th', '', 'Task'), cellOf = (day, h, k) => (d.days[`${day} ${h}`] || {})[k]; first.scope = 'col'; hr.append(first); let count = 0; const worked = new Set();
      const free = (x) => (/^S/.test(longDay(x, { weekday: 'short' })) ? 'we' : ''); days.forEach((x) => { const h = el('th', x === today ? 'now' : free(x), longDay(x, { weekday: 'short' })); h.scope = 'col'; h.append(el('b', '', String(+x.slice(8)))); hr.append(h); }); hd.append(hr); t.append(hd);
      HALVES.filter((h) => !dutyHalf || h === dutyHalf).forEach((h) => { partsOf(h, (k) => days.some((x) => cellOf(x, h, k))).forEach(([name, l]) => {
        const tb = el('tbody', h === 'GY' ? 'gy' : ''), pr = el('tr', 'sd-mp'), ph = el('th', '', `${h}${name ? ` | ${name}` : ''}`), fill = el('td'); ph.scope = 'rowgroup'; fill.colSpan = n; pr.append(ph, fill); tb.append(pr);
        l.forEach((x) => { const r = el('tr'), th = el('th'); th.scope = 'row'; th.append(item(x)); r.append(th); days.forEach((day) => {
          const c = cellOf(day, h, x.k), td = el('td', day === today ? 'now' : free(day)), names = c ? c.n.filter((y) => !dutyWho || key(y) === key(dutyWho)) : [], noted = c && c.t && (!dutyWho || names.length), b = el(noted ? 'button' : 'div', 'sd-mc'); if (dutyWho && names.length) { count++; worked.add(`${day} ${h}`); } b.append(...names.map((y) => pen(el('span', 'sd-pen on', dutyName(y)), y))); if (noted) { td.classList.add('note'); b.type = 'button'; b.title = c.t; b.onclick = () => toast(c.t); }
          if (noted) b.setAttribute('aria-label', `Note, ${x.name}, ${h}, ${longDay(day, { month: 'long', day: 'numeric' })}: ${names.map(dutyName).join(', ') || 'blank'}`); td.append(b); r.append(td); }); tb.append(r); }); t.append(tb); }); });
      const said = el('p', 'sd-dn'); if (dutyWho) said.append(el('b', '', `${dutyName(dutyWho)}: ${many(count, 'task')} on ${many(worked.size, 'shift')} in ${longDay(`${m}-01`, { month: 'long' })}`)); const old = out.querySelector('.sd-dx'); if (old) dutyX = old.scrollLeft; wrap.append(t); wrap.tabIndex = 0; wrap.setAttribute('role', 'region'); wrap.setAttribute('aria-label', 'Whole Month'); out.replaceChildren(...(dutyWho ? [said] : []), wrap);
      if (dutyX == null) { const on = hr.querySelector('.now'); dutyX = on ? Math.max(0, on.offsetLeft - wrap.clientWidth + on.offsetWidth * 2) : 0; } wrap.scrollLeft = dutyX; wrap.onscroll = () => { dutyX = wrap.scrollLeft; };
    }
    function paint(force) {
      const d = data(), a = document.activeElement, f = a && out.contains(a) ? a.dataset.f : '', day = dutyView === 'day'; if (!force && a && out.contains(a) && /^(INPUT|SELECT)$/.test(a.tagName)) return;
      half.hidden = date.hidden = !day; both.hidden = who.hidden = when.hidden = cur.hidden = day; home.hidden = !day; done1.hidden = !day || !write1; date.value = dutyAt.date; when.textContent = longDay(dutyAt.date, { month: 'long', year: 'numeric' }); set.hidden = day || !(d && d.boss && !desk.view) || !!d.list.length || !!Object.keys(d.days).length;      // (only until the list is there; after that it is in the gear)
      if (!d) { out.replaceChildren(el('p', 'sd-none', 'Opening…')); return; }
      const names1 = [...new Map([...doers().filter((p) => !p.off).map((p) => p.name), ...Object.values(d.days).flatMap((x) => Object.values(x).flatMap((y) => y.n)), ...(dutyWho ? [dutyWho] : [])].map((n) => [key(n), n])).values()].sort((x, y) => dutyName(x).localeCompare(dutyName(y))); if (a !== who) who.replaceChildren(...['', ...names1].map((n) => { const o = el('option', '', n ? dutyName(n) : 'All Names'); o.value = n; o.selected = n === dutyWho; return o; }));
      if (!d.list.some((x) => !x.gone) && !Object.keys(d.days).length) { bar.hidden = cur.hidden = true; out.replaceChildren(el('p', 'sd-none', d.boss ? 'The list of tasks is not here yet. Press Set Up The List and paste it from your tracker.' : 'The list of tasks is not here yet.')); return; } bar.hidden = false;
      if (day) one(); else sheet1(); if (f) { const b = [...out.querySelectorAll('[data-f]')].find((x) => x.dataset.f === f); if (b) b.focus({ preventScroll: true }); }
    }
    const load = () => { const m = month(); readDuty(m).catch((e) => { if (!duty[m] && box.isConnected) out.replaceChildren(el('p', 'sd-none', e.message)); }); };
    paintDuty = (force) => { if (box.isConnected) paint(force); }; paint(true); load();
  }
  /* What is copied from a sheet, as rows of cells: its table where there is one (merged cells keep their place, and a link keeps its address), or its text. */
  function gridOf(html, text) {
    const t = html && new DOMParser().parseFromString(html, 'text/html').querySelector('table'); if (t) {
      const out = []; [...t.rows].forEach((r, i) => { const l = out[i] = out[i] || []; let c = 0; [...r.cells].forEach((x) => { while (l[c]) c++; x.querySelectorAll('br').forEach((b) => b.replaceWith('\n')); const a = x.querySelector('a[href^="http"]'); for (let y = 0; y < Math.min(x.rowSpan || 1, 200); y++) for (let z = 0; z < Math.min(x.colSpan || 1, 200); z++) { const o = out[i + y] = out[i + y] || []; o[c + z] = y || z ? { t: '' } : { t: x.textContent.trim(), url: a ? a.href : '' }; } }); }); return out.map((l) => Array.from(l, (x) => x || { t: '' }));
    }
    const rows = [[]]; let c = '', q = false; const s = String(text || '').replace(/\r\n?/g, '\n'); for (let i = 0; i < s.length; i++) { const x = s[i]; if (q) { if (x === '"') { if (s[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += x; } else if (x === '"' && !c) q = true; else if (x === '\t' || x === '\n') { rows[rows.length - 1].push({ t: c.trim() }); c = ''; if (x === '\n') rows.push([]); } else c += x; } rows[rows.length - 1].push({ t: c.trim() }); return rows;
  }
  const MON = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' '), p2 = (x) => String(x).padStart(2, '0'), far = new Date(Date.now() + 40 * 864e5).toISOString().slice(0, 10);
  // 7/1/2026, 7/1/26, 2026-07-01, Jul 1, 1-Jul-2026, with or without the name of the day; one without a year is the last one there was
  const dateOf = (t0) => {
    const t = t0.replace(/^(sun|mon|tue|wed|thu|fri|sat)[a-z]*\.?,?\s+/i, ''), a = /^(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d\d))?$/.exec(t), b = /^(\d{4})-(\d\d)-(\d\d)$/.exec(t), c = /^([a-z]{3,9})\.?[\s-]+(\d{1,2})(?:,?[\s-]+(\d{4}|\d\d))?$/i.exec(t), e = /^(\d{1,2})[\s-]+([a-z]{3,9})\.?(?:,?[\s-]+(\d{4}|\d\d))?$/i.exec(t), mon = (x) => MON.indexOf(x.slice(0, 3).toLowerCase()) + 1;
    const [y, m, d] = b ? [b[1], +b[2], +b[3]] : a ? [a[3], +a[1], +a[2]] : c ? [c[3], mon(c[1]), +c[2]] : e ? [e[3], mon(e[2]), +e[1]] : ['', 0, 0]; if (m < 1 || m > 12 || d < 1 || d > 31) return ''; const on = (z) => `${z}-${p2(m)}-${p2(d)}`; if (y) return on(y.length === 2 ? `20${y}` : y); const now = +far.slice(0, 4); return on(on(now) <= far ? now : now - 1);
  }
  /* A month of the tracker: AM or GY, the task, its file, then a column for each date. A row with words and neither AM nor GY is a heading. `list`: the tasks; `days`: who is in each, by the number of the task in `list`. */
  function tracker(grid) {
    const cols = [], list = [], days = {}, title = (t) => (/[a-z]/.test(t) ? t : t.toLowerCase().replace(/(^|[^a-z'’])([a-z])/g, (_, a, b) => a + b.toUpperCase())); let part = '', half = '';
    for (const r of grid) {
      const dates = r.map((c, i) => [i, dateOf(c.t)]).filter((x) => x[1]); if (dates.length > 4 || (dates.length && dates.length === r.filter((c) => c.t).length)) { cols.splice(0, cols.length, ...dates); continue; } const a = (r[0] || { t: '' }).t.toUpperCase(), b = squash((r[1] || { t: '' }).t), h = { AM: 'AM', GY: 'GY', PM: 'GY' }[a] || ''; if (!h) { const t = squash((r[0] || { t: '' }).t) || b; if (t && !/^sl tasks?$/i.test(t)) part = title(t); continue; } if (!b) continue; half = h;
      const c = r[2] || { t: '' }, own = (r[1] || {}).url, url = [c.url, c.t, own].find((x) => /^https?:\/\/\S+$/i.test(x || '')) || '', n = list.push({ half, part, name: b, url }) - 1; cols.forEach(([i, d]) => { const l = ((r[i] || { t: '' }).t).split(/[,\n]/).map(squash).filter(Boolean); if (l.length) (days[`${d} ${half}`] = days[`${d} ${half}`] || {})[n] = l; });
    }
    return { list, days };
  }
  /* The owner's window: the tasks of each shift, one on each line, and how each shift lead is called in it. Pasted from the tracker, all of it is filled in, and who was in it comes along: one month, or one after the other. The newest one says what the list is; a task that only an older one has is kept for its days. */
  // from the gear of the one whose Sheet it is
  async function dutyList() { if (!dutyAt) { dutyAt = dutyNowAt(); dutyView = 'month'; } const m = dutyAt.date.slice(0, 7); try { if (!duty[m]) await readDuty(m); if (duty[m]) setupDuty(duty[m]); } catch (e) { toast(e.message, true); } }
  function setupDuty(d) {
    const { n, close } = sheet('SL Task List'), leads = doers().filter((p) => !p.off).map((p) => p.name), old = d.list.filter((x) => !x.gone), was = old.map((x) => [x.k, x.half, x.part, x.name, x.url].join('|')).join('\n'), drop = el('textarea'), said = el('p', 'sd-dn'), names = el('div', 'sd-ds'), ask2 = el('div', 'sd-ds'), acts = el('div', 'sd-acts'); n.classList.add('sd-dset'); const got1 = el('div', 'sd-dg1'), strange = {}, nowOn = dutyNowAt().date.slice(0, 7); let months = [], kept = null;
    const textOf = (l) => { let part = null; const out = []; l.forEach((x) => { if (x.part !== part && (x.part || part)) { if (out.length) out.push(''); if (x.part) out.push(`${x.part}:`); } part = x.part; out.push(x.name + (x.url ? ` | ${x.url}` : '')); }); return out.join('\n'); };
    const areas = HALVES.map((h) => { const w = el('label', 'sd-field'), a = el('textarea'); a.rows = 12; a.spellcheck = false; a.value = textOf(old.filter((x) => x.half === h)); w.append(el('span', '', `${h} Tasks, One On Each Line`), a); return [h, a, w]; });
    const calls = leads.map((p) => { const w = el('label', 'sd-field'), i = el('input'); i.type = 'text'; i.maxLength = 40; i.value = dutyName(p); w.append(el('span', '', p), i); names.append(w); return [p, i]; });
    const whose1 = (nick) => { const k = key(nick), one = (f) => { const l = leads.filter(f); return l.length === 1 ? l[0] : ''; }; return one((p) => key(calls.find((c) => c[0] === p)[1].value) === k) || one((p) => key(p) === k) || one((p) => key(p).split(' ')[0] === k) || one((p) => key(p).split(' ').includes(k)); };
    const nameOf = (l) => (l.length ? [...new Set([l[0], l[l.length - 1]])].map((x, i, a) => longDay(`${x}-01`, a.length < 2 || i || x.slice(0, 4) !== a[1].slice(0, 4) ? { month: 'long', year: 'numeric' } : { month: 'long' })).join(' To ') : 'Tasks Only');
    const told = () => got1.replaceChildren(...months.map((x) => { const r = el('div', 'sd-dg2'), b = btn('✕', 'ghost sm', () => { months = months.filter((y) => y !== x); told(); }); b.setAttribute('aria-label', `Leave Out ${nameOf(x.on)}`); r.append(el('b', '', nameOf(x.on)), el('span', '', x.on.length ? `${many(x.list.length, 'task')}, names on ${many(x.dates, 'day')}` : `${many(x.list.length, 'task')}, no names with a date found`), b); return r; }));
    const take = (grid) => {
      if (kept) return; const x = tracker(grid); if (!x.list.length) { said.textContent = 'No tasks found in this. Copy the whole tab of one month, with the column that says AM or GY.'; return; }
      x.dates = new Set(Object.keys(x.days).map((y) => y.slice(0, 10))).size; x.on = [...new Set(Object.keys(x.days).map((y) => y.slice(0, 7)))].sort(); x.top = x.on[x.on.length - 1] || ''; months = months.filter((y) => y.on.join() !== x.on.join()).concat(x).sort((a, b) => (a.top < b.top ? -1 : 1));
      const newest = !x.top || (x === months[months.length - 1] && (!old.length || x.top >= nowOn)); if (newest) areas.forEach(([h, a]) => { a.value = textOf(x.list.filter((y) => y.half === h)); });
      [...new Set(Object.values(x.days).flatMap((y) => Object.values(y).flat()))].forEach((k) => {
        const c = key(k), p = strange[c] || whose1(k); if (p) { strange[c] = p; if (newest) calls.find((y) => y[0] === p)[1].value = k; return; } if (c in strange) return; strange[c] = '';
        const w = el('label', 'sd-field'), s = el('select'); s.append(...['', ...leads].map((q) => { const o = el('option', '', q || 'Somebody Else'); o.value = q; return o; })); s.onchange = () => { strange[c] = s.value; if (s.value && newest) calls.find((y) => y[0] === s.value)[1].value = k; }; w.append(el('span', '', `Who Is ${k}?`), s); ask2.append(w);
      });
      told(); said.textContent = `${newest && !x.list.some((y) => y.url) ? 'The files beside the tasks did not come along: to add one, type | and paste its link after the task. ' : ''}${ask2.children.length ? 'Choose who the names below are. ' : ''}Paste the next month, or press Save.`;
    };
    drop.rows = 2; drop.placeholder = 'In your tracker, open the tab of a month, press Ctrl + A and Ctrl + C. Then click here and press Ctrl + V. Do the same for each month you want'; drop.setAttribute('aria-label', 'Paste From Your Tracker'); drop.onpaste = (e) => { e.preventDefault(); const c = e.clipboardData; take(gridOf(c.getData('text/html'), c.getData('text/plain'))); }; drop.oninput = () => { const t = drop.value; drop.value = ''; take(gridOf('', t)); };
    const go = btn('Save', '', async () => {
      const list = []; areas.forEach(([h, a]) => {
        let part = ''; const mine = d.list.filter((x) => x.half === h), before = mine.filter((x) => !x.gone), rows = []; a.value.split('\n').map(squash).filter(Boolean).forEach((l) => { const p = /^(.*\S)\s*:$/.exec(l); if (p) { part = p[1]; return; } const u = /^(.*?)\s*\|\s*(https?:\/\/\S+)$/i.exec(l); rows.push({ k: '', half: h, part, name: u ? u[1] : l, url: u ? u[2] : '' }); });
        const used = new Set(); [before, mine].forEach((from) => rows.forEach((x) => { if (x.k) return; const y = from.find((z) => !used.has(z.k) && key(z.name) === key(x.name) && z.part === x.part) || from.find((z) => !used.has(z.k) && key(z.name) === key(x.name)); if (y) { x.k = y.k; used.add(y.k); } }));
        // a new name in the place of one that is gone is that one, called something else now: its days stay with it
        rows.forEach((x, i) => { if (x.k) return; const p = i ? before.findIndex((y) => y.k === rows[i - 1].k) : -1, y = !i || p >= 0 ? before[p + 1] : null; if (y && !used.has(y.k)) { x.k = y.k; used.add(y.k); } }); list.push(...rows);
      });
      const short = {}; calls.forEach(([p, i]) => { if (squash(i.value)) short[p] = squash(i.value); }); go.disabled = true; go.textContent = 'Saving…';
      try {
        // each task of each month: the one in the list, or the one from before, or one that is kept as removed
        const live = list.length, find1 = (x) => { const same = (f) => list.findIndex((y) => y.half === x.half && key(y.name) === key(x.name) && f(y)); let i = same((y) => y.part === x.part); if (i < 0) i = same(() => true); if (i < 0) { const o = d.list.find((y) => y.gone && y.half === x.half && key(y.name) === key(x.name) && !list.some((z) => z.k === y.k)); i = list.push(o ? { ...o } : { k: '', half: x.half, part: x.part, name: x.name, url: x.url, gone: true }) - 1; } return i; };
        const spots = months.map((x) => { const used = new Set(Object.values(x.days).flatMap((y) => Object.keys(y))); return x.list.map((y, i) => (used.has(String(i)) ? find1(y) : -1)); });
        if (!kept) { const keys = await team.keepTasks(list, short, was); kept = months.map((x, m) => { const by = {}; Object.entries(x.days).forEach(([id, l]) => Object.entries(l).forEach(([i, who]) => { const k = keys[spots[m][i]], t = by[id.slice(0, 7)] = by[id.slice(0, 7)] || {}, c = t[id] = t[id] || {}; c[k] = [...new Set([...(c[k] || []), ...who.map((n1) => strange[key(n1)] || n1)])]; })); return by; }).flatMap((x) => Object.entries(x)); kept.n = 0; kept.on = kept.map((x) => x[0]).sort(); [...areas.map((x) => x[1]), ...calls.map((x) => x[1]), drop].forEach((x) => { x.readOnly = true; }); }
        while (kept.length) { go.textContent = `Bringing In ${longDay(`${kept[0][0]}-01`, { month: 'long' })}…`; kept.n += await team.bringTasks(kept[0][1]); kept.shift(); }
        close(); duty = {}; if (paintDuty) paintDuty(true); await readDuty(dutyAt.date.slice(0, 7)); toast(kept.n ? `Saved, with ${many(kept.n, 'box', 'boxes')} from ${nameOf(kept.on)}.` : 'Saved.');
      } catch (e) { go.disabled = false; go.textContent = 'Save'; toast(kept ? `${e.message} Press Save again for the rest.` : e.message, true); }
    }); acts.append(go, btn('Cancel', 'ghost', close));
    const two = el('div', 'sd-d2'); two.append(...areas.map((x) => x[2])); n.append(drop, got1, said, ask2, two, el('p', 'sd-dn', 'A line that ends with : is a heading, like Reports:'), el('h3', '', 'Short Names'), names, acts); drop.focus();
  }
  // ---- POC Tracker: who was the POC on which shift, and of which team. A calendar of the month, a list of the days of the one who is looked for, and a graph of who was it the most. `poct`: as the Sheet has it; `poct1`: the one being written
  let poct = null, poct1 = null, poctFind = '', poctMonth = '', poctHalf = '', poctSpan = 'all', poctIn = '', poctMore = 60, paintPoct = null;
  const NOPOC = 'No POC For The Shift', isNone = (n) => /^(no\b.*\bf?poc|none$|n\/?a$)/i.test(n), pmOf = (h) => /^(GY|PM|NS|NIGHT)/i.test(h), poctRows = (m) => (m ? { ...m, rows: m.rows.map(([k, date, half, name, tl, by, when, gone, at]) => ({ k, date, half, name, tl, by, when, gone: !!gone, at })) } : m);
  function drawPoct() {
    const box = el('div', 'sd-box sd-poct'), top = el('div', 'sd-lt'), q = el('input'), when = el('select'), halves = el('div'), slot = el('div', 'sd-ps'), out = el('div', 'sd-pt'), write1 = !desk.lead && !desk.view, add = btn('Add A POC', 'sm', () => write({ k: '', date: dutyNowAt().date, half: poctHalf || (dutyNowAt().half === 'GY' ? 'GY' : kinds().find((h) => !pmOf(h)) || 'AM2'), name: '', tl: '', at: '' })), bring = btn('Bring In From Your Tracker', 'ghost sm', () => bringPoct(() => { ask1(); paint(); }));
    const live = () => (poct ? poct.rows.filter((x) => !x.gone) : []), kinds = () => [...new Set(['AM2', 'GY', ...live().map((x) => x.half)])].sort(), nameMonth = (m) => longDay(`${m}-01`, { month: 'long', year: 'numeric' }), agents = desk.people.filter((p) => !p.lead && !p.off);
    q.type = 'search'; q.placeholder = 'Find A Name Or TL'; q.value = poctFind; q.setAttribute('aria-label', 'Find A Name Or TL'); q.oninput = () => { poctFind = q.value; poctIn = ''; poctMore = 60; paint(); }; when.setAttribute('aria-label', 'Month'); when.onchange = () => { show1(when.value); };
    const show1 = (m) => { poctMonth = m; poctFind = q.value = ''; poctIn = ''; paint(); }, turn = (t, name, n) => { const b = btn(t, 'ghost sm', () => show1(aMonth(poctMonth, n))); b.setAttribute('aria-label', name); return b; }, prev = turn('‹', 'Month Before', -1), next1 = turn('›', 'Next Month', 1), pager = el('div', 'sd-pv'); pager.append(prev, when, next1);
    top.append(el('h2', 'h2 sd-t1', 'POC Tracker'), pager, halves, q, bring, add); box.append(top, slot, out); body.append(box);
    async function keep(x, b) {
      if (b.disabled) return false; wait(b, true);
      try { poct = poctRows(await team.keepPoc({ k: x.k, date: x.date, half: x.half, name: x.name, tl: x.tl, gone: !!x.gone }, x.at || '')); if (poct1 && poct1.k === x.k) poct1 = null; if (!x.gone && !poctFind) poctMonth = x.date.slice(0, 7); ask1(); paint(); return true; }
      catch (e) { toast(e.message, true); wait(b, false); try { const m = poctRows(await team.pocs()); if (m) poct = m; const now = live().find((y) => y.k === x.k); if (poct1 && now && now.at !== poct1.at) { poct1.at = now.at; poct1.theirs = now; ask1(); } paint(); } catch (_) { /* it is said above */ } return false; }
    }
    const teamOf = (n) => { const p = agents.find((y) => key(y.name) === key(n)); return p ? p.team : ''; };
    // the names in the POC box of that shift that aren't in the tracker yet
    const typedIn = (x) => { const t = typed && typed.id === `${x.date} ${pmOf(x.half) ? 'PM' : 'AM'}` ? typed : desk.alloc[`${x.date} ${pmOf(x.half) ? 'PM' : 'AM'}`]; return ((t && t.poc) || '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').split('\n').map(squash).filter(Boolean).map((l) => { const p = agents.filter((y) => key(l).startsWith(key(y.name))).sort((a, b) => b.name.length - a.name.length)[0]; return p ? p.name : l.split(/\s+[-–|(]/)[0]; }).filter((n, i, l) => l.findIndex((y) => key(y) === key(n)) === i && !live().some((y) => y.date === x.date && pmOf(y.half) === pmOf(x.half) && key(y.name) === key(n))); };
    function ask1() {
      const x = poct1; add.hidden = !write1 || !!x; bring.hidden = !(poct && poct.boss && write1) || !!x || !!poct.rows.length;      // (only while the tracker is empty)
      if (!x || !write1) { slot.replaceChildren(); return; }
      const f = el('form', 'sd-ff'), row = el('div', 'sd-pf'), put = (name, i) => { const w = el('label', 'sd-field'); w.append(el('span', '', name), i); row.append(w); return i; }, date = put('Date', el('input')), half = el('div', 'sd-field'), name = el('input'), tl = el('input'), lists = [['sdPocs', name, [...new Set([...agents.map((p) => p.name), ...live().map((y) => y.name).filter((n) => !isNone(n))])]], ['sdTls', tl, [...new Set([...agents.map((p) => p.team), ...live().map((y) => y.tl)].filter(Boolean))]]], acts = el('div', 'sd-acts'), go = btn('Save POC', 'sm', () => {}), said = el('div', 'sd-pg1'), cut = x.k ? btn('Delete', 'ghost sm sd-del', async (e) => { const y = poct.rows.find((z) => z.k === x.k) || x; if (await keep({ ...y, gone: true, at: x.at }, e.currentTarget)) toast(`${y.name} is deleted. Deleted, at the bottom, brings it back.`); }) : null;
      date.type = 'date'; date.value = x.date; date.onchange = () => { x.date = date.value; offer(); }; const g = picks(kinds().map((h) => [h, h]), (h) => h === x.half, (h) => { x.half = h; offer(); }); g.setAttribute('role', 'group'); g.setAttribute('aria-label', 'Shift'); half.append(el('span', '', 'Shift'), g); row.append(half);
      put('POC Name', name); put('TL', tl); name.type = tl.type = 'text'; name.maxLength = 80; tl.maxLength = 60; name.value = x.name; tl.value = x.tl; let own = !!x.tl; name.oninput = () => { x.name = name.value; if (!own) { x.tl = tl.value = teamOf(name.value); } }; tl.oninput = () => { x.tl = tl.value; own = !!tl.value; };
      lists.forEach(([id, i, l]) => { const d = el('datalist'); d.id = id; l.sort((a, b) => a.localeCompare(b)).forEach((v) => { const o = el('option'); o.value = v; d.append(o); }); i.setAttribute('list', id); f.append(d); });
      const offer = () => { const l = x.k ? [] : typedIn(x); said.replaceChildren(...(l.length ? [el('span', '', 'From Task Allocation'), ...l.map((n) => btn(n, 'ghost sm', () => { x.name = n; x.tl = teamOf(n); save(); }))] : [])); };
      const save = async () => { if (!squash(x.name) || !x.date) { toast('Choose the date and type the name.', true); (x.date ? name : date).focus(); return; } const next = { ...x, name: '', tl: '' }; if (await keep(x, go) && !x.k) { toast(`${squash(x.name)} is added.`); write(next); } };
      if (x.theirs) f.append(el('p', 'sd-fb', `${x.theirs.by || 'Somebody'} changed it while you were typing. Save puts yours in place of theirs:`), el('p', 'sd-fa', `${x.theirs.date} ${x.theirs.half} | ${x.theirs.name} | ${x.theirs.tl}`));
      go.type = 'submit'; acts.append(go, ...(x.k ? [] : [btn(NOPOC, 'ghost sm', () => { x.name = NOPOC; x.tl = ''; save(); })]), btn(x.k ? 'Cancel' : 'Done', 'ghost sm', () => { poct1 = null; ask1(); paint(); }), ...(cut ? [cut] : []));
      f.append(row, said, acts); f.onsubmit = (e) => { e.preventDefault(); save(); }; slot.replaceChildren(f); offer();
    }
    const write = (x) => { poct1 = x; ask1(); paint(); slot.scrollIntoView({ block: 'nearest' }); const i = slot.querySelector('[list="sdPocs"]'); if (i) i.focus(); };
    function paint() {
      if (!poct) { out.replaceChildren(el('p', 'sd-none', 'Opening…')); return; } const all = live(), nowM = dutyNowAt().date.slice(0, 7), ends = [nowM, ...all.map((x) => x.date.slice(0, 7))].sort(), months = []; for (let m = ends[ends.length - 1]; m >= ends[0] && months.length < 240; m = aMonth(m, -1)) months.push(m);
      if (!months.includes(poctMonth)) poctMonth = nowM; if (document.activeElement !== when || !when.options.length) when.replaceChildren(...months.map((m) => { const o = el('option', '', nameMonth(m)); o.value = m; return o; })); when.value = poctMonth; next1.disabled = poctMonth === months[0]; prev.disabled = poctMonth === months[months.length - 1]; pager.hidden = !all.length;
      if (poctHalf && !kinds().includes(poctHalf)) poctHalf = ''; const g = picks([['', 'All'], ...kinds().map((h) => [h, h])], (h) => h === poctHalf, (h) => { poctHalf = h; poctMore = 60; paint(); }); g.setAttribute('role', 'group'); g.setAttribute('aria-label', 'Shift'); const f = halves.contains(document.activeElement) ? document.activeElement.dataset.v : null; halves.replaceChildren(g); if (f != null) [...g.children].find((b) => b.dataset.v === f).focus();
      const words = poctFind.toLowerCase().split(/\s+/).filter(Boolean), l = all.filter((x) => (words.length ? x.date.startsWith(poctIn) : x.date.startsWith(poctMonth)) && (!poctHalf || x.half === poctHalf) && words.every((w) => `${x.name} ${x.tl}`.toLowerCase().includes(w))), days = new Map(); l.sort((a, b) => (a.date !== b.date ? (a.date < b.date ? 1 : -1) : a.half !== b.half ? (a.half < b.half ? -1 : 1) : +a.k.slice(1) - +b.k.slice(1))).forEach((x) => days.set(x.date, [...(days.get(x.date) || []), x]));
      const today = dutyNowAt().date, left = el('div', 'sd-pw'), block = (x) => { const r = el(write1 ? 'button' : 'div', `sd-pr${pmOf(x.half) ? ' gy' : ''}${isNone(x.name) ? ' none' : ''}${poct1 && poct1.k === x.k && x.k ? ' on' : ''}`); r.append(el('span', 'sd-ph', x.half), el('b', '', x.name), el('small', '', x.tl)); r.title = `${write1 ? 'Edit. ' : ''}${x.by ? `Last changed by ${x.by}, ${x.when}` : ''}`; if (write1) { r.type = 'button'; r.onclick = () => write({ ...x }); } return r; };
      if (words.length) {      // somebody is looked for: the days of that one, the newest first
        const head = el('div', 'sd-pq'), s = el('b', '', `${many(l.length, 'shift')} for “${squash(poctFind)}”${poctIn ? ` in ${nameMonth(poctIn)}` : ''}`), list = el('div', 'sd-lw'); head.append(s, btn('Back To Calendar', 'ghost sm', () => show1(poctMonth))); let last = '';
        l.slice(0, poctMore).forEach((x) => { const m = x.date.slice(0, 7); if (m !== last) { last = m; list.append(el('h3', '', nameMonth(m)), el('div', 'sd-lz')); } const r = el('div', 'sd-l1'); r.append(el('time', '', longDay(x.date, { weekday: 'short', month: 'short', day: 'numeric' })), block(x)); list.lastChild.append(r); });
        left.append(head, l.length ? list : el('p', 'sd-none', 'Nobody here with this.')); if (l.length > poctMore) left.append(btn(`Show More (${l.length - poctMore})`, 'ghost sm', () => { poctMore += 120; paint(); }));
      } else if (all.length) {      // the month, Sunday to Saturday
        const t = el('table', 'sd-cg'), hd = el('thead'), hr = el('tr'), tb = el('tbody'), n = new Date(Date.UTC(+poctMonth.slice(0, 4), +poctMonth.slice(5), 0)).getUTCDate(), lead1 = new Date(`${poctMonth}-01T00:00:00Z`).getUTCDay(); t.setAttribute('aria-label', nameMonth(poctMonth));
        ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].forEach((x) => { const h = el('th', '', x); h.scope = 'col'; hr.append(h); }); hd.append(hr); let row = null;
        for (let i = 0; i < Math.ceil((lead1 + n) / 7) * 7; i++) { if (i % 7 === 0) { row = el('tr'); tb.append(row); } const d = i - lead1 + 1, td = el('td'); row.append(td); if (d < 1 || d > n) { td.className = 'out'; continue; } const id = `${poctMonth}-${String(d).padStart(2, '0')}`, m = days.get(id) || [], b = el('b', 'sd-dd', String(d)); b.dataset.d = longDay(id, { weekday: 'short' }); td.className = `${id === today ? 'now' : ''}${m.length ? '' : ' free'}`.trim(); const f = el('div', 'sd-dy'); f.append(...m.map(block)); td.append(b, f); }
        t.append(hd, tb); left.append(t);
      }
      // who was it the most: all months, or the one that is chosen
      const side = el('div', 'sd-pc'), who = new Map(), span = poctSpan, base = all.filter((x) => (span === 'all' || x.date.startsWith(poctMonth)) && (!poctHalf || x.half === poctHalf)); base.filter((x) => !isNone(x.name)).forEach((x) => { const w = who.get(key(x.name)) || { name: x.name, tl: '', n: {}, all: 0, last: '' }; if (x.date >= w.last) { w.last = x.date; w.tl = x.tl || w.tl; } w.n[x.half] = (w.n[x.half] || 0) + 1; w.all++; who.set(key(x.name), w); });
      if (all.length) {
        const used = kinds().filter((h) => base.some((x) => x.half === h && !isNone(x.name))), tone = (h) => (pmOf(h) ? 'gy' : /^AM/.test(h) ? 'am' : 'xx'), tones = [...new Set(used.map(tone))], top10 = [...who.values()].sort((a, b) => b.all - a.all || a.name.localeCompare(b.name)), most = top10.length ? top10[0].all : 1, one = (w) => { poctFind = q.value = key(poctFind) === key(w.name) ? '' : w.name; poctIn = poctFind && span === 'month' ? poctMonth : ''; poctMore = 60; paint(); }, tell = (w) => `${w.name}${w.tl ? ` (${w.tl})` : ''}: ${used.filter((h) => w.n[h]).map((h) => `${h} ${w.n[h]}`).join(', ')}, last on ${longDay(w.last, { month: 'short', day: 'numeric', year: 'numeric' })}`;
        const h1 = el('div', 'sd-pq'); h1.append(el('h3', '', 'Most Often POC')); { const g1 = picks([['all', 'So Far'], ['month', longDay(`${poctMonth}-01`, { month: 'long' })]], (x) => x === span, (x) => { poctSpan = x; paint(); }); g1.setAttribute('role', 'group'); g1.setAttribute('aria-label', 'Months'); h1.append(g1); } side.append(h1);
        if (used.length > 1) { const k = el('p', 'sd-pk'); tones.forEach((c) => { const s = el('span', '', used.filter((h) => tone(h) === c).join(', ')); s.prepend(el('i', c)); k.append(s); }); side.append(k); }
        const bars = el('div', 'sd-pb'); top10.slice(0, 10).forEach((w) => { const b = el('button', key(poctFind) === key(w.name) ? 'on' : ''), line = el('span', 'sd-pz'); b.type = 'button'; b.title = tell(w); b.setAttribute('aria-label', tell(w)); b.onclick = () => one(w); line.style.setProperty('--w', `${w.all / most * 100}%`); tones.forEach((c) => { const v = used.filter((h) => tone(h) === c).reduce((y, h) => y + (w.n[h] || 0), 0); if (!v) return; const s = el('i', c); s.style.flexGrow = v; line.append(s); }); b.append(el('span', '', w.name), line, el('b', '', String(w.all))); bars.append(b); }); side.append(top10.length ? bars : el('p', '', 'Nobody in this month.'));
        if (top10.length) {
          const d = el('details'), t = el('table'), hd = el('thead'), hr = el('tr'), tb = el('tbody'), was = out.querySelector('.sd-pc details'); d.open = !!was && was.open; ['Name', 'TL', ...used, ...(used.length > 1 ? ['Total'] : [])].forEach((x) => { const h = el('th', '', x); h.scope = 'col'; hr.append(h); }); hd.append(hr);
          top10.forEach((w) => { const r = el('tr'), th = el('th'), b = el('button', 'sd-num', w.name); th.scope = 'row'; b.type = 'button'; b.onclick = () => one(w); th.append(b); r.append(th, el('td', '', w.tl), ...used.map((h) => el('td', '', String(w.n[h] || ''))), ...(used.length > 1 ? [el('td', '', String(w.all))] : [])); tb.append(r); }); t.append(hd, tb); d.append(el('summary', '', `All Names (${top10.length})`), t); side.append(d);
        }
        const none = base.filter((x) => isNone(x.name)).length; if (none) side.append(el('p', '', `${many(none, 'shift')} without a POC`));
      }
      const gone = poct.rows.filter((x) => x.gone); if (!all.length) left.replaceChildren(nil(write1 && poct.boss ? 'The tracker is empty. Add a POC, or bring in what you have.' : 'The tracker is empty.', ...(write1 && !poct1 ? [cta('Add The First POC', () => add.click(), true)] : [])));
      if (gone.length && write1 && !words.length) { const d = el('details', 'sd-gone'), was = out.querySelector('.sd-gone'); d.open = !!was && was.open; d.append(el('summary', '', `Deleted (${gone.length})`), ...gone.slice(-50).reverse().map((x) => { const r = el('div', 'sd-fe'); r.append(el('span', '', `${longDay(x.date, { month: 'short', day: 'numeric', year: 'numeric' })}, ${x.half} | ${x.name}`), btn('Bring Back', 'ghost sm', (e) => keep({ ...x, gone: false }, e.currentTarget))); return r; })); left.append(d); }
      out.classList.toggle('one', !all.length); out.replaceChildren(left, ...(all.length ? [side] : []));
    }
    paintPoct = () => { if (box.isConnected) { if (!poct1) ask1(); paint(); } }; ask1(); paint(); team.pocs().then((m) => { if (m) { poct = poctRows(m); paintPoct(); } }).catch((e) => { if (!poct) out.replaceChildren(el('p', 'sd-none', e.message)); });
  }
  /* What is copied from the tracker of the POCs: a date, a shift, a name and a TL on each row, in the order its headings say. */
  function pocsIn(grid) {
    let at = { date: 0, half: 1, name: 2, tl: 3 }, day = '', half = ''; const rows = [], odd = [], text = (r, i) => squash((r[i] || { t: '' }).t);
    grid.forEach((r) => {
      const low = r.map((c) => squash(c.t).toLowerCase()), d0 = low.indexOf('date'), n0 = low.findIndex((x) => /poc/.test(x) && !/^no\b/.test(x)); if (d0 >= 0 && n0 >= 0) { const f = (re, or) => { const i = low.findIndex((x) => re.test(x)); return i < 0 ? or : i; }; at = { date: d0, half: f(/^shift/, -1), name: n0, tl: f(/^(tl|team)/, -1) }; day = half = ''; return; }
      const t = text(r, at.date), name = text(r, at.name), d = dateOf(t); if (!t && !name) return; if (d) day = d; const h = text(r, at.half).toUpperCase() || (t ? '' : half); if (!name) return; if ((t && !d) || !day || !h || h.length > 20) { odd.push([t, text(r, at.half), name].filter(Boolean).join(' | ')); return; } half = h;
      const l = isNone(name) ? [name] : (r[at.name].t || '').split(/[,\n/&]/).map(squash).filter(Boolean), tls = ((r[at.tl] || { t: '' }).t || '').split(/[,\n/&]/).map(squash).filter(Boolean); l.forEach((n, i) => rows.push([day, h, isNone(n) ? NOPOC : n, tls.length === l.length ? tls[i] : tls.join(', ')]));
    });
    return { rows, odd };
  }
  function bringPoct(done) {
    const { n, close } = sheet('Bring In From Your Tracker'), drop = el('textarea'), said = el('p', 'sd-dn'), odd = el('p', 'sd-fa'), acts = el('div', 'sd-acts'); n.classList.add('sd-dset'); let rows = [];
    const go = btn('Save', '', async () => { go.disabled = true; go.textContent = 'Saving…'; try { const x = await team.bringPocs(rows); poct = poctRows(x); poctMonth = ''; close(); done(); toast(`${many(x.added, 'row')} added.${x.same ? ` ${many(x.same, 'row was', 'rows were')} here already.` : ''}`); } catch (e) { go.disabled = false; go.textContent = 'Save'; toast(e.message, true); } }); go.disabled = true;
    const take = (grid) => {
      const x = pocsIn(grid); rows = x.rows; go.disabled = !rows.length; const d = rows.map((r) => r[0]).sort(), say1 = (t) => longDay(t, { month: 'long', day: 'numeric', year: 'numeric' }); said.textContent = rows.length ? `${many(rows.length, 'row')} found, from ${say1(d[0])} to ${say1(d[d.length - 1])}. Press Save. What is here already is not added twice.` : 'No rows found in this. Copy the whole tab, with Date, Shift, POC Name and TL.';
      odd.hidden = !x.odd.length; odd.textContent = x.odd.length ? `${many(x.odd.length, 'row')} without a date or a shift that can be read, not brought in:\n${x.odd.slice(0, 10).join('\n')}${x.odd.length > 10 ? '\n…' : ''}` : '';
    };
    drop.rows = 2; drop.placeholder = 'In your POC tracker, press Ctrl + A and Ctrl + C. Then click here and press Ctrl + V'; drop.setAttribute('aria-label', 'Paste From Your Tracker'); drop.onpaste = (e) => { e.preventDefault(); const c = e.clipboardData; take(gridOf(c.getData('text/html'), c.getData('text/plain'))); }; drop.oninput = () => { const t = drop.value; drop.value = ''; take(gridOf('', t)); };
    odd.hidden = true; acts.append(go, btn('Cancel', 'ghost', close)); n.append(drop, said, odd, acts); drop.focus();
  }
  // ---- for the owner: what went wrong at the shift leads'
  function drawErrs() {
    const box = el('div', 'sd-box sd-reps'), t = el('table', 'sd-table'), hd = el('thead'), hr = el('tr'), tb = el('tbody'), none = el('p', 'sd-none', 'Opening…'); ['When', 'Shift Lead', 'What They Were Doing', 'Message'].forEach((x) => { const h = el('th', '', x); h.scope = 'col'; hr.append(h); }); hd.append(hr); t.append(hd, tb); t.hidden = true; box.append(el('h2', 'h2 sd-t1', 'SL Errors'), t, none); body.append(box);
    team.errors().then((l) => { l.forEach((x) => { const r = el('tr'); r.append(...x.map((y) => el('td', '', y))); tb.append(r); }); t.hidden = !l.length; none.hidden = !!l.length; none.textContent = 'No errors.'; }).catch((e) => { none.textContent = e.message; });
  }
  // What is typed in for a shift's report saves itself, a moment after the last letter.
  let late = 0, soon = false; const BLANK = { poc: '', leaves: '', others: '', vr: '', rdot: '', lates: '', ob: '', fyi: '', huddle: null, backlog: null, notable: null, edit: null, ends: null, narr: null, slides: null };
  const pack = (t) => Object.fromEntries(Object.keys(BLANK).map((k) => [k, k === 'slides' ? t[k] || null : k === 'edit' || k === 'ends' || k === 'narr' ? (t[k] ? { base: t[k].base, text: t[k].text } : null) : k in desk.starts ? (t[k] == null || t[k] === desk.starts[k] ? null : t[k]) : (t[k] || '').trim() ? t[k] : '']));
  const unkept = () => !!typed && JSON.stringify(pack(typed)) !== JSON.stringify(pack(desk.alloc[typed.id] || BLANK));
  async function flush() { clearTimeout(late); soon = false; if (!await keepNote()) return false; if (desk && desk.view) return true; if (unkept()) while (busy) await new Promise((done) => setTimeout(done, 40)); if (!unkept()) { if (state.textContent === 'Typing…') say('Saved'); return true; } return keep({ alloc: { ...desk.alloc, [typed.id]: pack(typed) } }); }
  // The open filters close by a tap beside them, or Escape. (The path: a tapped choice is drawn anew, and no longer in the page by now.)
  document.addEventListener('click', (e) => { if (panel && panel.at.isConnected && !e.composedPath().includes(panel.at)) panel.close(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && panel && panel.at.isConnected && !document.querySelector('.sd-sheet')) panel.close(); });
  function draw() {
    if (desk.lead && tab !== 'reps' && tab !== 'poct') tab = 'duty'; if (desk.poc && tab !== 'mail' && tab !== 'duty') tab = 'notes';
    const at = document.body.dataset.open = tab === 'people' ? 'task' : tab; { const was = document.querySelector('.sd-tabs .on[data-tab]'); document.querySelectorAll('.sd-tabs [data-tab]').forEach((b) => { const on = b.dataset.tab === at; b.setAttribute('aria-selected', String(on)); b.classList.toggle('on', on); }); hop(was, document.querySelector('.sd-tabs .on[data-tab]')); } body.replaceChildren();
    if (tab === 'task') drawTask(); else if (tab === 'ob') drawOb(); else if (tab === 'reps') drawReps(); else if (tab === 'notes') drawNotes(); else if (tab === 'mail') drawChat(); else if (tab === 'links') drawLinks(); else if (tab === 'duty') drawDuty(); else if (tab === 'poct') drawPoct(); else if (tab === 'errs') drawErrs(); else drawPeople();
  }
  // a Sheet can be changed beside it: the dashboard and the OB Checker are always of what is there now (`still`: whether that page is open)
  const onBoard = () => tab === 'task' && view === 'board';
  async function lists(still) {
    if (!await flush() || !still()) return; while (busy) await new Promise((done) => setTimeout(done, 40));
    if (still() && await send(null, 'Reading Sources…', '', '') && still()) { const y = scrollY; draw(); scrollTo(0, y); }
  }
  document.querySelectorAll('.sd-tabs [data-tab]').forEach((b) => { b.onclick = () => {
    // it opens at once with what is known; saving, and reading what is new, goes on behind it
    if (!desk) return; const here = b.dataset.tab; if (unkept() && !desk.only) job = { date: typed.id.slice(0, 10), shift: typed.id.slice(11), on: true }; tab = here; if (here === 'reps') more = true; if (here === 'notes') look1 = true; draw(); if (here === 'ob') lists(() => tab === 'ob'); else if (onBoard()) lists(onBoard); else flush();
  }; });
  addEventListener('beforeunload', (e) => { if (desk && (unkept() || unnoted() || unfixed() || waiting.length || dutyLine.length)) { flush(); e.preventDefault(); } });
  /* Another desk in this page (`anew`), or this one again, with what somebody else changed in it: only while nothing is being typed or shown over it. */
  if (window.shiftDesk) Object.assign(window.shiftDesk, { dutyList, flush, sent: async () => { await line; while (dutyBusy) await new Promise((ok) => setTimeout(ok, 60)); }, dutyNow: async () => { if (tab === 'duty' && dutyAt && !dutyBusy && !dutyLine.length) await readDuty(dutyAt.date.slice(0, 7)); }, pocsNow: (l) => { if (l) { poct = poctRows(l); if (tab === 'poct' && paintPoct) paintPoct(); } }, guide, updates, picture, mailed, linksNow: (l) => { if (l) { links = l; if (tab === 'links' && paintLinks) paintLinks(); } }, chatting: () => tab === 'mail' || tab === 'links' || tab === 'duty' || tab === 'poct', openId: () => (tab === 'task' && typed ? typed.id : ''), again: async (anew) => {
    // somebody else on the same shift: what they changed comes in around the box that is being typed in
    const a = document.activeElement, p = a && a.tagName === 'TEXTAREA' && body.contains(a) ? a.closest('.sd-pg') : null, nb = a && a.matches('.sd-nb') ? a : null; if (!anew && (p || (desk && typed && (desk.only || (desk.shared || {})[typed.id]))) && !busy && desk && typed && tab === 'task' && view === 'alloc' && soft && !unkept() && !document.querySelector('.sl, .sd-sheet')) {
      const box = p ? (/pg-(\w+)/.exec(p.className) || [])[1] : '', id = typed.id, said = state.textContent, b0 = typed.backlog; if (!await send({ at: { id, box } }, said, said, said)) return false; if (!typed || typed.id !== id) return true; const more2 = nb && typed.backlog !== b0;
      const x = desk.alloc[id] || BLANK; Object.keys(BLANK).forEach((k) => { if (k !== box) typed[k] = x[k] ?? BLANK[k]; }); soft(); if (more2 && nb.isConnected) nb.oninput(); return true;      // (a number typed while that came in goes into what came)
    }
    if (!anew && (busy || !desk || unkept() || unnoted() || document.querySelector('.sl, .sd-sheet') || (body.contains(document.activeElement) && (/^(input|textarea|select)$/i.test(document.activeElement.tagName) || document.activeElement.isContentEditable)))) return false; while (busy) await new Promise((done) => setTimeout(done, 40));
    if (anew) { document.querySelectorAll('.sl, .sd-sheet').forEach((x) => x.remove()); document.documentElement.classList.remove('sheet-open'); clearTimeout(late); typed = job = saved = pad = dutyAt = paintDuty = dutyX = null; duty = {}; dutyLine = []; dutyWho = dutyHalf = noteOn = ''; poct = poct1 = paintPoct = null; poctFind = poctMonth = poctHalf = ''; page1 = ''; padView = 'sticky'; spread.clear(); older.clear(); tried.clear(); dateAt = ''; if (!desk || desk.lead || desk.poc) tab = 'task'; if (tab === 'people') { tab = 'task'; view = 'board'; } body.replaceChildren(el('p', 'me-empty', 'Opening…')); }
    if (!await send(null, 'Opening…', '', 'Not Opened')) { if (anew) body.replaceChildren(el('p', 'me-empty', 'That didn’t open. Please try again.')); return false; } typed = null; if (anew && desk.only && view === 'board') view = 'alloc'; draw(); return true;
  } });
  store().then((j) => { ({ rev, desk } = j); draw(); }).catch((e) => { body.replaceChildren(el('p', 'me-empty', e.message)); });
})();
