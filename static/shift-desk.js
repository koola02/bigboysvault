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
  // "8pm-8am", "20:00 - 08:00", "GY": which shift, by when it begins.
  function shift(s) {
    const t = key(s), r = /^(\d{1,2})(?::?([0-5]\d))?\s*(?:([ap])\.?m\.?)?\s*(?:-|–|—|to)\s*\d{1,2}/.exec(t);
    if (r) return +r[1] > 23 ? '' : r[3] ? (r[3] === 'p' ? 'PM' : 'AM') : +r[1] >= 12 ? 'PM' : 'AM';
    return /^(gy|pm|night|graveyard|ns)( shift)?$/.test(t) ? 'PM' : /^(am|day|morning|ds)( shift)?$/.test(t) ? 'AM' : '';
  }
  const PERSON = /\b(names?|agents?|analysts?)\b/i, TEAM = /\b(leads?|leaders?|tl|team)\b/i, ALIAS = /\b(sf|alias|nick\w*|display|system)\b/i;
  /* Each column is known by what is in it, whatever it is called; its heading only tells the names apart. */
  function read(text) {
    const rows = cells(text), wide = Math.max(0, ...rows.map((r) => r.length)), mail = (s) => /@/.test(s);
    const head = rows.length && rows[0].some((s) => PERSON.test(s)) && !rows[0].some((s) => mail(s) || days(s) || shift(s)) ? rows.shift() : null;
    const col = { name: -1, alias: -1, team: -1, days: -1, shift: -1 }, rest = [], odd = [];
    for (let i = 0; i < wide; i++) {
      const l = rows.map((r) => r[i] || '').filter(Boolean), most = (f) => l.filter(f).length > l.length / 2, h = head ? head[i] || '' : '';
      if (!l.length || most(mail) || most((s) => /^[\d.,%:/-]+$/.test(s))) continue;
      if (col.days < 0 && most(days)) col.days = i;
      else if (col.shift < 0 && most(shift)) col.shift = i;
      else if (col.team < 0 && TEAM.test(h)) col.team = i;
      else if (col.alias < 0 && ALIAS.test(h)) col.alias = i;
      else if (col.name < 0 && PERSON.test(h)) col.name = i;
      else rest.push(i);
    }
    // Without headings: the names come first; a column where the same few come back is the team leaders', any other is another name for them.
    if (!head) {
      if (rest.length) col.name = rest.shift();
      for (const i of rest) {
        const l = rows.map((r) => key(r[i])).filter(Boolean), few = l.length > 2 && new Set(l).size <= l.length / 2;
        if (few && col.team < 0) col.team = i; else if (!few && col.alias < 0) col.alias = i;
      }
    } else if (col.name < 0) [col.name, col.alias] = [col.alias, -1];
    const at = (r, k) => (col[k] < 0 ? '' : r[col[k]] || ''), people = [], seen = new Set();
    for (const r of rows) {
      const name = at(r, 'name');
      if (!name || mail(name)) { odd.push(`A row without a name: ${r.filter((s) => s && !mail(s)).join(', ').slice(0, 60) || 'only an e-mail address'}`); continue; }
      if (seen.has(key(name))) { odd.push(`${name} is there twice. The first one is used.`); continue; }
      seen.add(key(name));
      const p = { name, alias: at(r, 'alias'), team: at(r, 'team'), days: days(at(r, 'days')), shift: shift(at(r, 'shift')) };
      if (key(p.alias) === key(name)) p.alias = '';
      const unclear = (k) => { const t = at(r, k); return t ? ` (${t})` : ''; };
      if (col.days >= 0 && !p.days) odd.push(`${name}: days not clear${unclear('days')}`);
      if (col.shift >= 0 && !p.shift) odd.push(`${name}: hours not clear${unclear('shift')}`);
      people.push(p);
    }
    return { people, odd, has: Object.keys(col).filter((k) => col[k] >= 0) };
  }
  /* Into the list: whoever is in it already gets what the copied one says (an empty cell changes nothing), the others are added, and nobody goes. */
  function merge(list, got, lead) {
    const out = list.map((p) => ({ ...p })), by = new Map(out.map((p) => [key(p.name), p])); let added = 0, changed = 0;
    for (const g of got.people) {
      const p = by.get(key(g.name));
      if (!p) { out.push({ id: 0, off: false, lead, ...g }); added++; continue; }
      const was = JSON.stringify(p); for (const k of ['alias', 'team', 'days', 'shift']) if (g[k]) p[k] = g[k];
      p.lead = lead; if (JSON.stringify(p) !== was) changed++;
    }
    return { people: out, added, changed, same: got.people.length - added - changed };
  }
  function spell(m) {
    if (!m) return 'No Days Yet'; if (m === 127) return 'Every Day';
    const on = DAYS.map((_, i) => !!(m & (1 << i))), n = on.filter(Boolean).length, s = on.findIndex((x, i) => x && !on[(i + 6) % 7]); let k = 0; while (on[(s + k) % 7]) k++;
    return k === n && n > 2 ? `${DAYS[s]} To ${DAYS[(s + n - 1) % 7]}` : DAYS.filter((_, i) => on[i]).join(', ');
  }
  window.shiftDesk = { read, merge, days, shift, spell };      // (for the checks: tests/browser/shift-desk.mjs)

  // ---------------------------------------------------------------- the page
  const root = $('shiftDesk'); if (!root) return;
  const body = $('sdBody'), state = $('sdState'), undo = $('sdUndo'), DATA = '/me/shift-desk/data';
  let rev = 0, desk = null, tab = 'people', find = '', only = 'all', busy = false;
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const btn = (text, cls, go) => { const b = el('button', `btn ${cls}`.trim(), text); b.type = 'button'; b.onclick = go; return b; };
  const toast = (t, bad) => { if (window.bbvToast) window.bbvToast(t, bad); };
  const say = (t, bad) => { state.textContent = t; state.classList.toggle('bad', !!bad); };
  async function ask(url, what) {
    const r = await fetch(url, { credentials: 'same-origin', ...(what ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(what) } : {}) });
    if (r.status === 404) throw new Error('You’re signed out. Log in again, then come back.');
    const j = await r.json(); if (!r.ok) throw new Error(j.error || 'That didn’t work. Please try again.'); return j;
  }
  // One thing at a time. False: it didn't work, and the lists are as they were.
  async function send(url, what, doing, done, not) {
    if (busy) return false; busy = true; say(doing);
    try { const j = await ask(url, what); ({ rev, desk } = j); undo.hidden = !j.undo; say(done); return true; } catch (e) { say(not, true); toast(e.message, true); return false; } finally { busy = false; }
  }
  const keep = (change) => send(DATA, { rev, desk: { ...desk, ...change } }, 'Saving…', 'Saved', 'Not Saved');
  undo.onclick = async () => { if (await send('/me/shift-desk/undo', { rev }, 'Going back…', 'Last Change Undone', 'Not Undone')) draw(); };

  const text = (v, ph = '') => { const i = el('input'); i.type = 'text'; i.value = v || ''; i.placeholder = ph; i.maxLength = 80; i.autocomplete = 'off'; return i; };
  const field = (name, node) => { const l = el('label', 'sd-f'); l.append(el('span', '', name), node); return l; };
  const group = (name, node) => { const g = el('div', 'sd-f'); node.setAttribute('role', 'group'); node.setAttribute('aria-label', name); g.append(el('span', '', name), node); return g; };
  function picks(l, is, set) {
    const g = el('div', 'sd-pick'), all = l.map(([v, t]) => { const b = el('button', 'chip', t); b.type = 'button'; b.onclick = () => { set(v); show(); }; g.append(b); return [b, v]; });
    const show = () => all.forEach(([b, v]) => b.setAttribute('aria-pressed', String(is(v)))); show(); return g;
  }
  function sheet(title) {
    const back = document.activeElement, s = el('div', 'sd sd-sheet'), n = el('div', 'sd-in'), h = el('div', 'sd-h'), t = el('h2', 'h2', title), html = document.documentElement;
    const close = () => { s.remove(); html.classList.remove('sheet-open'); document.removeEventListener('keydown', esc); if (back && back.isConnected) back.focus(); };
    const esc = (e) => { if (e.key === 'Escape' && !document.querySelector('.bbv-ask')) close(); };
    t.id = 'sdTitle'; n.setAttribute('role', 'dialog'); n.setAttribute('aria-modal', 'true'); n.setAttribute('aria-labelledby', t.id);
    h.append(t, btn('Close', 'ghost sm', close)); n.append(h); s.append(n); document.addEventListener('keydown', esc); html.classList.add('sheet-open'); document.body.append(s); return { n, close };
  }
  const sure = (q, yes) => (window.bbvConfirm ? window.bbvConfirm(q, { yes, no: 'Keep', danger: true }) : Promise.resolve(confirm(q)));

  function person(p) {
    const it = { id: 0, name: '', alias: '', lead: false, days: 0, shift: '', team: '', off: false, ...p }, { n, close } = sheet(p ? 'Change Person' : 'Add A Person');
    const name = text(it.name, 'Full Name'), alias = text(it.alias, 'Only If Different'), team = text(it.team), teams = el('datalist'), acts = el('div', 'sd-acts'); teams.id = 'sdTeams'; team.setAttribute('list', teams.id);
    new Set(desk.people.map((x) => x.team).filter(Boolean)).forEach((x) => { const o = el('option'); o.value = x; teams.append(o); });
    n.append(field('Name', name), field('SF Name', alias),
      group('Role', picks([[false, 'Agent'], [true, 'Shift Lead']], (v) => it.lead === v, (v) => { it.lead = v; })),
      group('Working Days', picks(DAYS.map((d, i) => [i, d]), (i) => !!(it.days & (1 << i)), (i) => { it.days ^= 1 << i; })),
      group('Shift', picks([['AM', 'AM'], ['PM', 'PM']], (v) => it.shift === v, (v) => { it.shift = v; })), field('Team Leader', team), teams,
      group('Status', picks([[false, 'Working'], [true, 'Not Working For Now']], (v) => it.off === v, (v) => { it.off = v; })));
    const go = btn('Save', '', async () => {
      Object.assign(it, { name: squash(name.value), alias: squash(alias.value), team: squash(team.value) });
      if (!it.name) { name.focus(); toast('Type a name first.', true); return; }
      go.disabled = true; if (await keep({ people: p ? desk.people.map((x) => (x.id === p.id ? it : x)) : [...desk.people, it] })) { close(); draw(); } else go.disabled = false;
    });
    if (p) acts.append(btn('Remove', 'bad', async () => { if (await sure(`Remove ${p.name} from the list?`, 'Remove') && await keep({ people: desk.people.filter((x) => x.id !== p.id) })) { close(); draw(); } }));
    acts.append(go); n.append(acts); if (!p) name.focus();
  }

  function paste() {
    const { n, close } = sheet('Paste From Sheet'), steps = el('ol', 'sd-steps'), box = el('textarea'), seen = el('div', 'sd-seen'); let lead = false;
    ['In your Google Sheet, select the names with their days, hours and team leader.', 'Copy them.', 'Paste them in the box below.'].forEach((t) => steps.append(el('li', '', t)));
    box.placeholder = 'Paste Here'; box.spellcheck = false; box.setAttribute('aria-label', 'Paste Here'); seen.setAttribute('aria-live', 'polite');
    const go = btn('Add To My List', '', async () => {
      const m = merge(desk.people, read(box.value), lead); go.disabled = true;
      if (await keep({ people: m.people })) { close(); draw(); toast(`${m.added} added, ${m.changed} changed.`); } else go.disabled = false;
    });
    const show = () => {
      seen.replaceChildren(); go.disabled = true; if (!box.value.trim()) return;
      const got = read(box.value), m = merge(desk.people, got, lead);
      if (!got.people.length) { seen.append(el('p', '', 'No names found. Copy the column with the full names too.')); return; }
      seen.append(el('p', 'good', `${got.people.length} Found: ${m.added} New, ${m.changed} Changed, ${m.same} The Same`));
      const no = [['days', 'working days'], ['shift', 'hours']].filter(([k]) => !got.has.includes(k)).map((x) => x[1]);
      if (no.length) seen.append(el('p', '', `No ${no.join(' or ')} in what you pasted. You can add them later.`));
      if (got.odd.length) { const u = el('ul'); got.odd.forEach((t) => u.append(el('li', '', t))); seen.append(el('p', '', 'Please check:'), u); }
      go.disabled = !(m.added + m.changed);
    };
    box.oninput = show;
    n.append(steps, group('These Are', picks([[false, 'Agents'], [true, 'Shift Leads']], (v) => lead === v, (v) => { lead = v; show(); })), box, el('p', '', 'E-mail addresses are left out. Nobody already on your list is removed.'), seen, go); show(); box.focus();
  }

  const FILTERS = [['all', 'All', () => true], ['AM', 'AM', (p) => p.shift === 'AM' && !p.off], ['PM', 'PM', (p) => p.shift === 'PM' && !p.off], ['lead', 'Shift Leads', (p) => p.lead], ['fix', 'To Complete', (p) => !p.off && (!p.days || !p.shift)]];
  function drawDays() {
    const box = el('div', 'sd-box'), t = el('table', 'sd-days'), hd = el('thead'), hr = el('tr'), tb = el('tbody'), on = desk.people.filter((p) => !p.off);
    hr.append(el('td')); DAYS.forEach((d) => { const h = el('th', '', d); h.scope = 'col'; hr.append(h); }); hd.append(hr);
    for (const [name, lead, s] of [['Agents AM', false, 'AM'], ['Agents PM', false, 'PM'], ['Leads AM', true, 'AM'], ['Leads PM', true, 'PM']]) {
      const r = el('tr'), h = el('th', '', name); h.scope = 'row'; r.append(h);
      DAYS.forEach((_, i) => r.append(el('td', '', String(on.filter((p) => p.lead === lead && p.shift === s && p.days & (1 << i)).length)))); tb.append(r);
    }
    t.append(hd, tb); box.append(el('h2', 'h2', 'Scheduled Each Day'), t); body.append(box);
  }
  function drawPeople() {
    const top = el('div', 'sd-box'), acts = el('div', 'sd-acts'), box = el('div', 'sd-box'), head = el('h2', 'h2'), q = el('input'), chips = el('div', 'chips'), ul = el('ul', 'sd-list');
    if (!desk.people.length) top.append(el('h2', 'h2', 'Who Is On Your Team?'), el('p', '', 'Copy your agents from your Google Sheet and paste them here, all at once.'));
    acts.append(btn('Paste From Sheet', '', paste), btn('Add One Person', 'ghost', () => person())); top.append(acts); body.append(top); if (!desk.people.length) return;
    drawDays();
    const line = (p) => {
      const li = el('li'), b = el('button', `sd-p${p.off ? ' off' : ''}`); b.type = 'button'; b.onclick = () => person(p);
      b.append(el('b', '', p.name), el('span', `sd-s ${p.off ? 'no' : p.shift.toLowerCase()}`, p.off ? 'Not Working' : p.shift || 'No Shift Yet'), el('small', '', [spell(p.days), p.lead && 'Shift Lead', p.alias, p.team && `Team ${p.team}`].filter(Boolean).join(' · '))); li.append(b); return li;
    };
    const list = () => {
      const f = FILTERS.find((x) => x[0] === only)[2], w = key(find), l = desk.people.filter((p) => f(p) && (!w || [p.name, p.alias, p.team].some((s) => key(s).includes(w))));
      head.textContent = `People (${l.length})`; ul.replaceChildren(...(l.length ? l.map(line) : [el('li', 'sd-none', 'Nobody here.')])); [...chips.children].forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.f === only)));
    };
    for (const [id, name, f] of FILTERS) {
      const n = desk.people.filter(f).length; if (id !== 'all' && !n) { if (only === id) only = 'all'; continue; }
      const c = el('button', 'chip', `${name} ${n}`); c.type = 'button'; c.dataset.f = id; c.onclick = () => { only = id; list(); }; chips.append(c);
    }
    q.type = 'search'; q.placeholder = 'Find A Name Or Team Leader'; q.setAttribute('aria-label', q.placeholder); q.value = find; q.oninput = () => { find = q.value; list(); }; list(); box.append(head, q, chips, ul); body.append(box);
  }
  function drawLines(k, title, hint, ph) {
    const box = el('div', 'sd-box'), ul = el('ul', 'sd-list'), row = el('form', 'sd-add'), i = text('', ph), b = el('button', 'btn', 'Add'), l = desk[k]; i.id = `sd-${k}`; i.setAttribute('aria-label', ph);
    const add = async (m) => { if (m.length && await keep({ [k]: [...l, ...m] })) { draw(); $(i.id).focus(); } };
    // several lines at once
    i.onpaste = (e) => { const m = e.clipboardData.getData('text').split(/[\n\t]+/).map(squash).filter(Boolean); if (m.length > 1) { e.preventDefault(); add(m); } };
    l.forEach((t, n) => {
      const li = el('li', 'sd-line'), up = btn('Up', 'ghost sm', async () => { const c = [...l]; [c[n - 1], c[n]] = [c[n], c[n - 1]]; if (await keep({ [k]: c })) draw(); }), x = btn('Remove', 'ghost sm', async () => { if (await keep({ [k]: l.filter((_, j) => j !== n) })) draw(); });
      up.disabled = !n; up.setAttribute('aria-label', `Move ${t} Up`); x.setAttribute('aria-label', `Remove ${t}`); li.append(el('span', '', t), up, x); ul.append(li);
    });
    row.append(i, b); row.onsubmit = (e) => { e.preventDefault(); add([squash(i.value)].filter(Boolean)); };
    box.append(el('h2', 'h2', title), el('p', '', hint)); if (l.length) box.append(ul); box.append(row); body.append(box);
  }
  function drawHours() {
    const clock = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`, box = el('div', 'sd-box'); box.append(el('h2', 'h2', 'When Each Shift Starts And Ends'), el('p', '', 'Philippine time.'));
    desk.hours.forEach((h, n) => {
      const two = el('div', 'sd-two'), g = el('div', 'sd-f'), name = `${h.lead ? 'Shift Leads' : 'Agents'} ${h.pm ? 'PM' : 'AM'}`;
      for (const k of ['from', 'to']) {
        const i = el('input'); i.type = 'time'; i.value = clock(h[k]); i.setAttribute('aria-label', `${name} ${k === 'from' ? 'Start' : 'End'}`); two.append(i);
        i.onchange = async () => { const m = /^(\d\d):(\d\d)/.exec(i.value); if (!m || !await keep({ hours: desk.hours.map((x, j) => (j === n ? { ...x, [k]: +m[1] * 60 + +m[2] } : x)) })) i.value = clock(desk.hours[n][k]); };
      }
      g.append(el('span', '', name), two); box.append(g);
    });
    body.append(box);
  }
  // The notes save themselves, a moment after the last letter.
  let late = 0, notes = null; const unsaved = () => !!notes && notes.value.replace(/\r\n/g, '\n') !== desk.notes;
  async function flush() { clearTimeout(late); if (!unsaved()) return true; if (busy) { late = setTimeout(flush, 300); return false; } return keep({ notes: notes.value }); }
  function drawNotes() {
    const box = el('div', 'sd-box'), a = el('textarea', 'sd-notes'); a.value = desk.notes; a.maxLength = 40000; a.placeholder = 'Type Or Paste Here'; a.setAttribute('aria-label', 'Notes');
    a.oninput = () => { say('Typing…'); clearTimeout(late); late = setTimeout(flush, 900); }; a.onblur = flush; notes = a; box.append(el('h2', 'h2', 'Notes'), el('p', '', 'Rules, report wording, or anything else. It saves by itself.'), a); body.append(box);
  }
  function draw() {
    document.querySelectorAll('.sd-tabs [data-tab]').forEach((b) => { const on = b.dataset.tab === tab; b.setAttribute('aria-selected', String(on)); b.classList.toggle('on', on); }); notes = null; body.replaceChildren();
    if (tab === 'people') drawPeople(); else if (tab === 'hours') drawHours(); else if (tab === 'notes') drawNotes();
    else { drawLines('queues', 'Queues', 'The tasks you assign people to. You can paste several at once, one on each line.', 'Queue Name'); drawLines('counts', 'End Of Shift Counts', 'What you count for the report, in the order you want it.', 'Count Name'); }
  }
  document.querySelectorAll('.sd-tabs [data-tab]').forEach((b) => { b.onclick = async () => { if (!desk || !await flush()) return; tab = b.dataset.tab; draw(); }; });
  addEventListener('beforeunload', (e) => { if (desk && unsaved()) { flush(); e.preventDefault(); } });
  ask(DATA).then((j) => { ({ rev, desk } = j); undo.hidden = !j.undo; draw(); }).catch((e) => { body.replaceChildren(el('p', 'me-empty', e.message)); });
})();
