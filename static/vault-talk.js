// The vault chat, live for everyone, and Ask the Vault. Both work on their own page and in the floating window.
(() => {
  const make = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const jsonPost = async (url, body) => {
    const r = await fetch(url, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'That didn\'t work. Please try again.');
    return j;
  };
  const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const visible = () => document.hidden ? new Promise((ok) => document.addEventListener('visibilitychange', ok, { once: true })) : null;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Who's here is asked once per page and shared (see fb-shell.js).
  const bbvWho = () => (window.bbvWho ? window.bbvWho() : (window.bbvWhoAnswer ||= fetch('/me/who', { credentials: 'same-origin', headers: { Accept: 'application/json' } }).then((r) => (r.ok ? r.json() : {})).catch(() => ({}))));

  /* ---------- the chat ---------- */
  // (release 54, the owner: "Add all the features personal Dm or chat has. Also add an option to mention someone or click
  // on the users to see whos online") Words, photos (from the camera or the gallery, opening big when tapped), voice
  // messages, cards and anything else shared from the share menu, @mentions (the trainer mentioned is told), and the
  // list of who's here, each with their page, a private message and a mention.
  const ICON = {
    play: '<path d="M7 4l13 8-13 8z" fill="currentColor"/>',
    pause: '<path d="M7 4h4v16H7zM13 4h4v16h-4z" fill="currentColor"/>',
    close: '<path d="M18 6L6 18M6 6l12 12"/>',
  };
  const svg = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const condClass = (t) => { t = (t || '').toLowerCase(); return /psa|bgs|cgc|graded/.test(t) ? 'gr' : /near mint|^nm|mint/.test(t) ? 'nm' : /lightly|^lp/.test(t) ? 'lp' : /moderately|^mp/.test(t) ? 'mp' : /heavily|^hp/.test(t) ? 'hp' : /damaged/.test(t) ? 'dm' : /sealed/.test(t) ? 'sl' : ''; };
  const formPost = async (url, body) => {
    const r = await fetch(url, { method: 'POST', credentials: 'same-origin', headers: { Accept: 'application/json' }, body });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'That didn\'t send. Please try again.');
    return j;
  };
  function cardView(c) {
    const a = make('a', 'dm-card chat-card'); a.href = c.url || '#';
    if (c.image) { const img = make('img'); img.src = c.image; img.alt = ''; img.loading = 'lazy'; a.append(img); }
    const t = make('span', 'dm-card-t');
    t.append(make('b', '', c.title || 'Card'));
    const meta = [c.set, c.number].filter(Boolean).join(' · ');
    if (meta) t.append(make('small', '', meta));
    const row = make('span', 'dm-card-r');
    if (c.cond) { const k = make('span', 'dm-card-c', c.cond); const cc = condClass(c.cond); if (cc) k.dataset.c = cc; row.append(k); }
    if (c.price) row.append(make('span', 'dm-card-p', c.price));
    if (c.sold) row.append(make('span', 'dm-card-c sold', 'Sold'));
    t.append(row, make('span', 'dm-card-go', c.go || 'View Card ›'));
    a.append(t);
    if (c.src === 'vault' || c.src === 'store' || /\/(products|cards)\//.test(c.url || '')) a.dataset.float = '';
    return a;
  }
  function voiceView(m) {
    const w = make('div', 'dm-voice chat-voice');
    const b = make('button', 'dm-ib dm-play'); b.type = 'button'; b.innerHTML = svg(ICON.play); b.setAttribute('aria-label', 'Play Voice Message');
    const bar = make('span', 'dm-vbar'); const fill = make('i'); bar.append(fill);
    const t = make('span', 'dm-vt', mmss(m.secs || 0));
    let audio = null;
    b.addEventListener('click', () => {
      if (!audio) {
        audio = new Audio(m.media); audio.preload = 'auto';
        audio.addEventListener('timeupdate', () => { const d = audio.duration && isFinite(audio.duration) ? audio.duration : m.secs || 1; fill.style.width = `${Math.min(100, (audio.currentTime / d) * 100)}%`; t.textContent = mmss(Math.max(0, d - audio.currentTime)); });
        audio.addEventListener('ended', () => { b.innerHTML = svg(ICON.play); fill.style.width = '0%'; t.textContent = mmss(m.secs || 0); });
        audio.addEventListener('pause', () => { b.innerHTML = svg(ICON.play); });
        audio.addEventListener('play', () => { b.innerHTML = svg(ICON.pause); });
      }
      if (audio.paused) { if (voiceView.now && voiceView.now !== audio) voiceView.now.pause(); voiceView.now = audio; audio.play().catch(() => {}); } else audio.pause();
    });
    w.append(b, bar, t);
    return w;
  }
  function lightbox(src) {
    const o = make('div', 'dm-lightbox'); o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', 'Photo');
    const img = make('img'); img.src = src; img.alt = 'Photo'; o.append(img);
    const x = make('button', 'dm-ib dm-lb-x'); x.type = 'button'; x.innerHTML = svg(ICON.close); x.setAttribute('aria-label', 'Close'); o.append(x);
    const esc = (e) => { if (e.key === 'Escape') close(); };
    const close = () => { o.remove(); document.removeEventListener('keydown', esc); };
    o.addEventListener('click', (e) => { if (e.target === o || e.target.closest('.dm-lb-x')) close(); });
    document.addEventListener('keydown', esc);
    document.body.append(o); x.focus();
  }

  async function chat(root) {
    const log = root.querySelector('[data-log]'), list = root.querySelector('[data-list]'), form = root.querySelector('[data-form]');
    const text = root.querySelector('[data-text]'), note = root.querySelector('[data-note]'), join = root.querySelector('[data-join]');
    const newer = root.querySelector('[data-new]'), older = root.querySelector('[data-older]'), online = root.querySelector('[data-online]');
    const hereBtn = root.querySelector('[data-here-btn]'), here = root.querySelector('[data-here]'), hereList = root.querySelector('[data-here-list]');
    const atList = root.querySelector('[data-at]'), recbar = root.querySelector('[data-recbar]');
    const windowId = Math.random().toString(36).slice(2, 14);
    let who = { admin: false, full: false, member: null }, first = 0, last = 0, version = 0;
    // The trainers picked from the @ list while typing: their names and numbers.
    const picked = new Map();

    const nearEnd = () => log.scrollHeight - log.scrollTop - log.clientHeight < 90;
    const toEnd = (smooth) => log.scrollTo({ top: log.scrollHeight, behavior: smooth && !still ? 'smooth' : 'auto' });
    const clock = (at) => {
      const d = new Date(at * 1000), now = new Date();
      const time = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
      return d.toDateString() === now.toDateString() ? time : `${d.toLocaleDateString([], { month: 'short', day: 'numeric' })}, ${time}`;
    };
    const say = (msg) => { note.textContent = msg || ''; note.hidden = !msg; };

    // The words, with each @mention picked out (yours stands out more).
    function words(m) {
      const p = make('p', 'msg-text');
      const names = (m.mentions || []).filter((x) => x && x.name).sort((a, b) => b.name.length - a.name.length);
      if (!names.length) { p.textContent = m.text; return p; }
      const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const re = new RegExp(`@(${names.map((x) => esc(x.name)).join('|')})`, 'gi');
      let at = 0;
      for (const hit of m.text.matchAll(re)) {
        if (hit.index > at) p.append(m.text.slice(at, hit.index));
        const who2 = names.find((x) => x.name.toLowerCase() === hit[1].toLowerCase());
        const all = who2 && who2.id === 0;
        const a = make(all ? 'span' : 'a', `msg-at${all || (who2 && who2.id === who.member?.id) ? ' me' : ''}`, hit[0]); if (!all) a.href = `/trainers/${who2 ? who2.id : ''}`;
        p.append(a); at = hit.index + hit[0].length;
      }
      if (at < m.text.length) p.append(m.text.slice(at));
      return p;
    }

    // (release 60, the owner) a deleted message leaves a mark where it was
    function mark(m, by) {
      const n = make('p', 'msg-gone');
      n.dataset.id = m.id; n.dataset.member = m.member; n.dataset.at = m.at;
      n.textContent = by === 'staff' ? `A message from ${m.name} was removed` : `${m.name} deleted a message`;
      return n;
    }
    const STAFF = () => !!(who.admin || who.full);
    function bubble(m) {
      if (m.kind === 'deleted') return mark(m, m.text);
      const mine = who.member?.id === m.member;
      const atMe = !mine && who.member && (m.mentions || []).some((x) => x.id === who.member.id || x.id === 0);
      const n = make('article', `msg${mine ? ' mine' : ''}${atMe ? ' at-me' : ''} k-${m.kind || 'text'}`);
      n.id = `m${m.id}`;
      n.dataset.id = m.id; n.dataset.member = m.member; n.dataset.at = m.at; n.dataset.role = m.role;
      const face = make('a', 'msg-face'); face.href = `/trainers/${m.member}`; face.setAttribute('aria-label', m.name);
      if (m.avatar) { const i = make('img', 'av'); i.src = m.avatar; i.width = 56; i.height = 56; i.alt = ''; i.loading = 'lazy'; face.append(i); } else face.append(make('span', 'av', (m.name[0] || '?').toUpperCase()));
      const body = make('div', 'msg-body');
      const head = make('header', 'msg-head');
      const name = make('a', 'msg-name', m.name); name.href = `/trainers/${m.member}`;
      head.append(name);
      if (m.role) { const r = make('span', 'role', m.role === 'admin' ? 'Admin' : 'Moderator'); r.dataset.role = m.role; head.append(r); }
      (m.tags || []).forEach((g) => head.append(make('span', 'tag-hl mtag', g)));
      const t = make('time', 'msg-time', clock(m.at)); head.append(t);
      body.append(head);
      if (m.kind === 'card' && m.card) body.append(cardView(m.card));
      if (m.kind === 'photo' && m.media) {
        const a = make('a', 'msg-photo'); a.href = m.media; a.target = '_blank'; a.rel = 'noopener';
        const img = make('img'); img.src = m.thumb || m.media; img.alt = 'Photo'; img.decoding = 'async'; img.loading = 'lazy'; a.append(img);
        img.addEventListener('load', () => { if (log.scrollHeight - log.scrollTop - log.clientHeight < 300) log.scrollTop = log.scrollHeight; }, { once: true });
        a.addEventListener('click', (e) => { e.preventDefault(); lightbox(m.media); });
        body.append(a);
      }
      if (m.kind === 'voice' && m.media) { const v = make('div', 'msg-text msg-voice'); v.append(voiceView(m)); body.append(v); }
      if (m.text) body.append(words(m));
      // your own message: deletable within an hour of sending it (the vault's team any time, and anyone's)
      const fresh = Date.now() / 1000 - m.at < 3600;
      if ((mine && (fresh || STAFF())) || who.full || (who.admin && !m.role)) {
        const x = make('button', mine ? 'msg-x' : 'msg-x staff-only', '✕'); x.type = 'button'; x.setAttribute('aria-label', 'Delete This Message');
        if (mine && !STAFF()) setTimeout(() => x.remove(), Math.max(0, (m.at + 3600) * 1000 - Date.now()));
        x.addEventListener('click', async () => {
          if (!(await (window.bbvConfirm ? window.bbvConfirm('Delete this message? A note that it was deleted stays in the chat.', { yes: 'Delete', no: 'Keep It' }) : Promise.resolve(confirm('Delete this message?'))))) return;
          try { const j = await jsonPost(`/chat/messages/${m.id}/delete`, {}); n.replaceWith(mark(m, j.by || (mine ? 'self' : 'staff'))); tidy(); } catch (e) { say(e.message); }
        });
        body.append(x);
      }
      n.append(face, body);
      return n;
    }
    // Messages in a row from one trainer sit together under one name.
    function tidy() {
      let prev = null;
      list.querySelectorAll('.msg, .msg-gone').forEach((n) => {
        if (n.classList.contains('msg-gone')) { prev = null; return; }
        n.classList.toggle('cont', !!prev && prev.dataset.member === n.dataset.member && n.dataset.at - prev.dataset.at < 300);
        prev = n;
      });
      if (!list.querySelector('.msg')) { if (!list.querySelector('.chat-empty')) list.append(make('p', 'chat-empty', 'Nobody has said anything yet. Say hello.')); } else list.querySelector('.chat-empty')?.remove();
    }
    function apply(j, prepend) {
      const stick = nearEnd();
      const had = log.scrollHeight;
      const fresh = (j.messages || []).filter((m) => !list.querySelector(`[data-id="${m.id}"]`));
      if (prepend) list.prepend(...fresh.map(bubble));
      else fresh.forEach((m) => { list.append(bubble(m)); });
      fresh.forEach((m) => { first = first ? Math.min(first, m.id) : m.id; last = Math.max(last, m.id); });
      (j.gone || []).forEach((id) => list.querySelector(`[data-id="${id}"]`)?.remove());
      // deleted since: the message becomes its mark
      (j.marked || []).forEach(({ id, by }) => {
        const n = list.querySelector(`.msg[data-id="${id}"]`); if (!n) return;
        const name = n.querySelector('.msg-name')?.textContent || 'A trainer';
        n.replaceWith(mark({ id, member: n.dataset.member, at: n.dataset.at, name }, by));
      });
      tidy();
      if (prepend) log.scrollTop = log.scrollHeight - had;
      else if (fresh.length) { if (stick || fresh.some((m) => m.member === who.member?.id)) toEnd(true); else newer.hidden = false; }
      if (j.here != null) online.textContent = j.here === 1 ? 'Just You Here Now' : `${j.here} Here Now`;
      if (j.v) version = j.v;
    }

    try { const w = await bbvWho(); if (w && 'member' in w) who = w; } catch (_) {}
    if (who.member) {
      form.hidden = false;
      if (who.member.locked) { form.hidden = true; say(`Your trainer is locked for another ${who.member.lock_left}.`); }
    } else join.hidden = false;

    const firstLoad = await fetch(`/chat/messages?c=${windowId}`, { credentials: 'same-origin' }).then((r) => r.json()).catch(() => null);
    if (firstLoad) {
      apply(firstLoad);
      older.hidden = (firstLoad.messages || []).length < 60;
      toEnd(false);
      // A mention's alert links to its message: show it, lit for a moment.
      const target = /^#m\d+$/.test(location.hash) && root.querySelector(location.hash);
      if (target) { target.scrollIntoView({ block: 'center' }); target.classList.add('flash'); setTimeout(() => target.classList.remove('flash'), 2400); }
    }

    log.addEventListener('scroll', () => { if (nearEnd()) newer.hidden = true; }, { passive: true });
    newer.addEventListener('click', () => { newer.hidden = true; toEnd(true); });
    older.addEventListener('click', async () => {
      older.disabled = true;
      try {
        const j = await (await fetch(`/chat/messages?before=${first}`, { credentials: 'same-origin' })).json();
        apply({ messages: j.messages }, true);
        older.hidden = (j.messages || []).length < 60;
      } catch (_) {}
      older.disabled = false;
    });

    // A phone's box is narrow: the short hint (the @ list still opens on @).
    if (root.clientWidth < 600 || matchMedia('(max-width: 599px)').matches) text.placeholder = 'Say Something…';
    const grow = () => { text.style.height = 'auto'; text.style.height = `${Math.min(text.scrollHeight, 132)}px`; };
    // Who the words mention now: the trainers picked whose @Name is still in them.
    const mentions = () => [...picked].filter(([nm]) => text.value.toLowerCase().includes(`@${nm.toLowerCase()}`)).map(([, id]) => id);
    const mention = (p) => {
      // Puts "@Name " where the @ being typed is (or at the end), and remembers who it is.
      const v = text.value, caret = text.selectionStart ?? v.length;
      const before = v.slice(0, caret).replace(/(^|\s)@[^\s@]*$/, (m0, sp) => sp);
      const add = `${before && !/\s$/.test(before) ? ' ' : ''}@${p.name} `;
      text.value = before + add + v.slice(caret);
      const at = (before + add).length; text.setSelectionRange(at, at);
      picked.set(p.name, p.id); closeAt(); grow(); text.focus({ preventScroll: true });
    };

    /* the @ list: trainers by name as you type after an @ (those here now first) */
    let atPeople = [], atOn = -1, atTimer = 0, atSeq = 0, hereNow = [];
    const closeAt = () => { atList.hidden = true; atList.replaceChildren(); atPeople = []; atOn = -1; text.removeAttribute('aria-activedescendant'); };
    const drawAt = () => {
      atList.replaceChildren(...atPeople.map((p, i) => {
        const li = make('li', `chat-at-i${i === atOn ? ' on' : ''}`); li.id = `chatAt${i}`; li.setAttribute('role', 'option'); li.setAttribute('aria-selected', String(i === atOn));
        if (p.all) li.append(make('span', 'av chat-at-all', '@')); else if (p.avatar) { const im = make('img', 'av'); im.src = p.avatar; im.alt = ''; im.width = 28; im.height = 28; li.append(im); } else li.append(make('span', 'av', (p.initial || p.name[0] || '?').toUpperCase()));
        const t2 = make('span', 'chat-at-t'); t2.append(make('b', '', p.all ? '@everyone' : p.name)); if (p.all) t2.append(make('small', '', 'Tells Every Trainer')); else if (p.here) t2.append(make('small', '', 'Here Now')); li.append(t2);
        li.addEventListener('mousedown', (e) => { e.preventDefault(); mention(p); });
        return li;
      }));
      atList.hidden = !atPeople.length;
      if (atOn >= 0) text.setAttribute('aria-activedescendant', `chatAt${atOn}`); else text.removeAttribute('aria-activedescendant');
    };
    const lookAt = () => {
      const m = text.value.slice(0, text.selectionStart ?? text.value.length).match(/(?:^|\s)@([^\s@]{0,24})$/);
      if (!m || !who.member) { closeAt(); return; }
      const q = m[1].toLowerCase(), seq = ++atSeq;
      clearTimeout(atTimer);
      atTimer = setTimeout(async () => {
        const near = hereNow.filter((p) => p.id !== who.member.id && p.name.toLowerCase().includes(q)).map((p) => ({ ...p, here: true }));
        let more = [];
        try { const r = await fetch(`/dm/people?q=${encodeURIComponent(q)}`, { credentials: 'same-origin', headers: { Accept: 'application/json' } }); if (r.ok) more = (await r.json()).people || []; } catch (_) {}
        if (seq !== atSeq) return;
        // @everyone tells every trainer (anyone; once an hour for a trainer who isn't staff)
        const all = 'everyone'.startsWith(q) ? [{ id: 0, name: 'everyone', all: true }] : [];
        atPeople = [...all, ...near, ...more.filter((p) => !near.some((x) => x.id === p.id))].slice(0, 8);
        atOn = atPeople.length ? 0 : -1; drawAt();
      }, q ? 160 : 0);
    };
    text.addEventListener('input', () => { grow(); lookAt(); });
    text.addEventListener('click', lookAt);
    text.addEventListener('blur', () => setTimeout(closeAt, 120));
    text.addEventListener('keydown', (e) => {
      if (!atList.hidden && atPeople.length) {
        if (e.key === 'ArrowDown') { e.preventDefault(); atOn = (atOn + 1) % atPeople.length; drawAt(); return; }
        if (e.key === 'ArrowUp') { e.preventDefault(); atOn = (atOn + atPeople.length - 1) % atPeople.length; drawAt(); return; }
        if ((e.key === 'Enter' || e.key === 'Tab') && atOn >= 0) { e.preventDefault(); mention(atPeople[atOn]); return; }
        if (e.key === 'Escape') { e.preventDefault(); closeAt(); return; }
      }
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(pointer: fine)').matches) { e.preventDefault(); form.requestSubmit(); }
    });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const said = text.value.trim();
      if (!said) return;
      const btn = form.querySelector('button[type=submit]');
      btn.disabled = true; say('');
      try { await jsonPost('/chat/messages', { text: said, mentions: mentions() }); text.value = ''; picked.clear(); grow(); text.focus({ preventScroll: true }); } catch (err) { say(err.message); }
      btn.disabled = false;
    });

    /* photos: from the camera or the gallery */
    root.querySelectorAll('[data-photo]').forEach((inp) => inp.addEventListener('change', async () => {
      const f = inp.files[0]; inp.value = ''; if (!f) return;
      const fd = new FormData(); fd.append('photo', f);
      say('Sending Photo…');
      try { await formPost('/chat/photo', fd); say(''); } catch (err) { say(err.message); }
    }));

    /* voice messages: tap the microphone, then send or throw away */
    const rec = { mr: null, chunks: [], t0: 0, timer: 0, stream: null };
    const recStop = (send) => {
      if (!rec.mr) return;
      const mr = rec.mr, secs = Math.round((Date.now() - rec.t0) / 1000);
      rec.mr = null; clearInterval(rec.timer);
      form.hidden = false; recbar.hidden = true;
      mr.onstop = async () => {
        rec.stream.getTracks().forEach((x) => x.stop());
        if (!send || secs < 1) return;
        const blob = new Blob(rec.chunks, { type: (mr.mimeType || 'audio/webm').split(';')[0] });
        say('Sending Voice Message…');
        try { await formPost(`/chat/voice?secs=${secs}`, blob); say(''); } catch (err) { say(err.message); }
      };
      mr.stop();
    };
    root.querySelector('[data-rec]').addEventListener('click', async () => {
      if (!navigator.mediaDevices || !window.MediaRecorder) { say('This browser can\'t record voice messages.'); return; }
      try { rec.stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (_) { say('Allow the microphone to record a voice message.'); return; }
      const types = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4', 'audio/webm'];
      const type = types.find((x) => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(x));
      rec.mr = new MediaRecorder(rec.stream, type ? { mimeType: type, audioBitsPerSecond: 32000 } : undefined);
      rec.chunks = []; rec.mr.ondataavailable = (e) => { if (e.data.size) rec.chunks.push(e.data); };
      rec.mr.start(250); rec.t0 = Date.now(); say('');
      form.hidden = true; recbar.hidden = false;
      const t = root.querySelector('[data-rec-t]');
      rec.timer = setInterval(() => { const s = (Date.now() - rec.t0) / 1000; t.textContent = mmss(s); if (s >= 180) recStop(true); }, 250);
    });
    root.querySelector('[data-rec-x]').addEventListener('click', () => recStop(false));
    root.querySelector('[data-rec-go]').addEventListener('click', () => recStop(true));

    /* who's here: tap the count */
    const drawHere = (j) => {
      hereNow = j.people || [];
      hereList.replaceChildren(...hereNow.map((p) => {
        const li = make('li', 'chat-here-i');
        const a = make('a', 'chat-here-who'); a.href = p.url;
        if (p.avatar) { const im = make('img', 'av'); im.src = p.avatar; im.alt = ''; im.width = 36; im.height = 36; im.loading = 'lazy'; a.append(im); } else a.append(make('span', 'av', (p.initial || p.name[0] || '?').toUpperCase()));
        const nm = make('span', 'chat-here-nm'); nm.append(make('b', '', p.name)); if (p.role) nm.append(make('small', 'role', p.role === 'admin' ? 'Admin' : 'Moderator'));
        a.append(nm); li.append(a);
        if (who.member && p.id !== who.member.id) {
          const acts = make('span', 'chat-here-acts');
          const at = make('button', 'chat-here-b', '@'); at.type = 'button'; at.title = `Mention ${p.name}`; at.setAttribute('aria-label', `Mention ${p.name}`);
          at.addEventListener('click', () => { closeHere(); text.focus(); text.setSelectionRange(text.value.length, text.value.length); mention(p); });
          const dm = make('button', 'chat-here-b'); dm.type = 'button'; dm.dataset.dmTo = p.id; dm.title = `Message ${p.name}`; dm.setAttribute('aria-label', `Message ${p.name}`);
          dm.innerHTML = svg('<path d="M21 11.5a8.4 8.4 0 0 1-9 8.3 9 9 0 0 1-3.8-.8L3 20l1.2-4.3A8 8 0 0 1 3 11.5 8.4 8.4 0 0 1 12 3.2a8.4 8.4 0 0 1 9 8.3z"/>');
          acts.append(at, dm); li.append(acts);
        } else if (who.member && p.id === who.member.id) li.append(make('small', 'chat-here-you', 'You'));
        return li;
      }));
      if (j.guests > 0) hereList.append(make('li', 'chat-here-g', `${j.guests} Reading Without Signing In`));
      if (!hereNow.length && !(j.guests > 0)) hereList.append(make('li', 'chat-here-g', 'Nobody else is here right now.'));
    };
    const loadHere = async () => { try { const r = await fetch('/chat/here', { credentials: 'same-origin', headers: { Accept: 'application/json' } }); if (r.ok) drawHere(await r.json()); } catch (_) {} };
    const closeHere = () => { here.hidden = true; hereBtn.setAttribute('aria-expanded', 'false'); };
    hereBtn.addEventListener('click', async (e) => {
      e.stopPropagation();
      if (!here.hidden) { closeHere(); return; }
      here.hidden = false; hereBtn.setAttribute('aria-expanded', 'true');
      await loadHere();
    });
    document.addEventListener('click', (e) => { if (!here.hidden && !e.target.closest('[data-here], [data-here-btn]')) closeHere(); });
    root.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !here.hidden) { closeHere(); hereBtn.focus(); } });
    if (who.member) loadHere();

    // Wait for news. The server answers the moment anything changes.
    let wait = 0;
    while (root.isConnected) {
      const hidden = visible();
      if (hidden) await hidden;
      try {
        const r = await fetch(`/chat/messages?after=${last}&v=${version}&c=${windowId}`, { credentials: 'same-origin' });
        const j = await r.json();
        if (!root.isConnected) return;
        apply(j);
        if (!here.hidden) loadHere();
        wait = j.retry || 0;
      } catch (_) { wait = Math.min(15000, (wait || 1000) * 2); }
      if (wait) await sleep(wait);
    }
  }

  /* ---------- Ask the Vault ---------- */
  // A card from any seller. The vault's own cards have a handle (and, while for sale, `id` and `amount`); a store's card
  // has its listing number `lid`, its page `url` and its store (`seller`...), and only comes with a price. `me` is the
  // visitor's member number: a seller gets no "+" or Message on their own store's cards.
  function tile(c, me) {
    const store = c.lid > 0;
    const a = make('a', 'card'); a.href = store ? c.url : `/products/${c.handle}`; a.dataset.foil = c.foil; a.dataset.c = c.c;
    if (store) a.dataset.store = c.seller_id;
    const box = make('div', 'card-img');
    if (c.img) { const i = make('img'); i.src = c.img; i.alt = c.full; i.loading = 'lazy'; i.decoding = 'async'; box.append(i); }
    if (c.grade) box.append(make('span', 'grade', c.grade));
    a.append(box, make('div', 'card-t', c.title));
    const meta = make('div', 'card-m');
    if (c.set) { const s = make('span', 'card-set'); if (c.sym) { const y = make('img', 'card-sym'); y.src = c.sym; y.width = 16; y.height = 16; y.alt = ''; s.append(y); } s.append(c.set); meta.append(s); }
    if (c.cond) { const p = make('span', 'card-cond', c.cond); p.dataset.c = c.c; meta.append(p); }
    a.append(meta);
    if (c.tags?.length) { const t = make('div', 'card-tags'); c.tags.forEach((x) => t.append(make('span', 'tag-hl', x))); a.append(t); }
    if (c.notes) a.append(make('div', 'card-note', c.notes));
    const p = make('div', 'card-p', c.price);
    // The "+" only shows when the server sent the card's own number and real price: that means it is still for sale.
    const mini = () => {
      const d = make('span', 'dm-mini'); d.setAttribute('role', 'button'); d.tabIndex = 0; d.title = 'Message The Seller'; d.setAttribute('aria-label', `Message The Seller About ${c.title}`);
      const b = make('span', 'cart-mini', '+');
      b.setAttribute('role', 'button'); b.tabIndex = 0; b.title = 'Add To Cart'; b.setAttribute('aria-label', `Add ${c.title} To Cart`);
      p.append(d, b);
      return [d, b];
    };
    if (store) {
      if (c.amount > 0 && c.seller_id !== me) {
        const [d, b] = mini();
        d.dataset.dmCard = c.lid;
        Object.assign(b.dataset, { cartCard: c.lid, title: c.title, price: c.amount, image: c.img || '', url: c.url, seller: c.seller || '', sellerSlug: c.seller_slug || '' });
      }
    } else if (c.id && c.amount > 0) {
      const [d, b] = mini();
      d.dataset.dmVault = c.id;
      Object.assign(b.dataset, { cartVault: c.id, title: c.title, price: c.amount, image: c.img || '', url: `/products/${c.handle}` });
    }
    a.append(p);
    // Whose card it is, the way The Vault page says it: the store's picture (or its first letter) and name.
    if (store) {
      const by = make('div', 'card-by');
      if (c.seller_img) { const i = make('img', 'card-by-av'); i.src = c.seller_img; i.width = 16; i.height = 16; i.alt = ''; i.loading = 'lazy'; i.decoding = 'async'; by.append(i); } else { const l = make('span', 'card-by-av', ([...(c.seller || '?').trim()][0] || '?').toUpperCase()); l.setAttribute('aria-hidden', 'true'); by.append(l); }
      by.append(make('span', 'card-by-t', c.seller || ''));
      a.append(by);
    }
    return a;
  }

  function ask(root) {
    const log = root.querySelector('[data-log]'), chips = root.querySelector('[data-chips]'), form = root.querySelector('[data-form]'), box = root.querySelector('[data-text]');
    let last_ctx = null;
    const toEnd = () => log.scrollTo({ top: log.scrollHeight, behavior: still ? 'auto' : 'smooth' });
    const typeOut = async (node, words) => {
      if (still) { node.textContent = words; return; }
      const parts = words.split(' ');
      for (let i = 1; i <= parts.length && root.isConnected; i++) {
        node.textContent = parts.slice(0, i).join(' ');
        if (i % 3 === 0) { toEnd(); await sleep(26); }
      }
      node.textContent = words;
    };
    async function send(q, quiet) {
      if (q && !quiet) log.append(make('p', 'bub me-said', q));
      chips.replaceChildren();
      const dots = make('p', 'bub vault-said typing'); dots.append(make('i'), make('i'), make('i'));
      dots.setAttribute('aria-label', 'Thinking');
      log.append(dots); toEnd();
      let j;
      const payload = { q };
      if (last_ctx) payload.ctx = last_ctx;
      try { j = await jsonPost('/api/ask', payload); } catch (_) { j = { say: 'I lost my connection for a moment. Please ask again.', cards: [], chips: [] }; }
      dots.remove();
      const said = make('p', 'bub vault-said');
      log.append(said);
      await typeOut(said, j.say);
      if (j.link) {
        const a = make('a', 'btn ask-link', j.link.text); a.href = j.link.href;
        if (j.link.href === '/chat') a.dataset.float = '';
        log.append(a);
      }
      if (j.cards?.length) {
        let me = 0;
        try { me = (await bbvWho())?.member?.id || 0; } catch (_) {}
        const grid = make('div', 'grid ask-cards');
        j.cards.forEach((c) => grid.append(tile(c, me)));
        log.append(grid);
      }
      if (j.ctx) last_ctx = j.ctx;
      (j.chips || []).forEach((c) => {
        const b = make('button', 'ask-chip', c); b.type = 'button';
        b.addEventListener('click', () => send(c));
        chips.append(b);
      });
      toEnd();
    }
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const q = box.value.trim();
      if (!q) return;
      box.value = '';
      send(q);
    });
    send('', true);
    if (matchMedia('(pointer: fine)').matches) box.focus({ preventScroll: true });
  }

  const start = () => document.querySelectorAll('[data-chat],[data-ask]').forEach((n) => {
    if (n.dataset.on) return;
    n.dataset.on = '1';
    if (n.matches('[data-chat]')) chat(n); else ask(n);
  });
  start();
  document.addEventListener('float:filled', start);
})();
