// Vault Arcade (templates/arcade.html; scores: src/arcade.rs). Four light games, a phone first: no downloads, no 3D,
// only small moves. Each opens from its tile (#who, #memory, #types, #price) with Play and Top 10; Back returns.
// Anyone can play; a logged-in trainer's score is saved when a game ends. The leaderboards are never reset: each
// trainer's best ever, which only a better score replaces.
(() => {
  const root = document.getElementById('arcade'); if (!root || !window.ArcadeDex) return;
  const D = window.ArcadeDex;
  const home = document.getElementById('arcHome'), stage = document.getElementById('arcStage');
  const signed = root.dataset.signed === 'true';
  let boards = {}; try { boards = JSON.parse(document.getElementById('arcBoards').textContent || '{}'); } catch (_) {}
  const NAMES = { who: 'Who’s That Pokémon?', memory: 'Memory Match', types: 'Type Challenge', price: 'Price Check' };

  // ---------- little helpers ----------
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const btn = (cls, text, on) => { const b = el('button', cls, text); b.type = 'button'; if (on) b.addEventListener('click', on); return b; };
  const rnd = (n, r = Math.random) => Math.floor(r() * n);
  const shuffle = (a, r = Math.random) => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1, r); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const peso = (n) => '₱' + Math.round(n).toLocaleString('en-US');
  const clock = (ms) => { const s = Math.round(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  // Words on a type's colour: white on the dark ones, dark on the rest (easy to read either way).
  const DARK_TYPES = ['fighting', 'poison', 'ghost', 'dragon', 'dark'];
  const typeChip = (t) => { const s = el('span', 'arc-type', D.cap(t)); s.style.setProperty('--c', D.COLOR[t]); s.style.setProperty('--fg', DARK_TYPES.includes(t) ? '#fff' : '#10131f'); return s; };

  // ---------- the tiles: today's top score on each ----------
  function tops() {
    root.querySelectorAll('[data-top]').forEach((n) => {
      const b = boards[n.dataset.top] || [];
      n.textContent = b.length ? `Top Player: ${b[0].name} · ${b[0].score}` : 'No Scores Yet. Be The First!';
    });
  }

  // ---------- leaderboard ----------
  function detail(game, r) {
    if (game === 'memory') return `Board ${r.level} · ${r.moves} Moves · ${clock(r.ms)}`;
    if (game === 'types') return `${r.score}/10 · ${clock(r.ms)}`;
    if (game === 'who') return `Level ${r.level}`;
    return `Best Streak ${r.score}`;
  }
  function boardView(game) {
    const box = el('div', 'arc-board');
    const rows = boards[game] || [];
    if (!rows.length) { box.append(el('p', 'arc-empty', 'No scores yet. Play now and take the top spot!')); return box; }
    const ol = el('ol', 'arc-rows');
    rows.forEach((r, i) => {
      const li = el('li', r.me ? 'me' : null);
      li.append(el('b', 'arc-rank', String(i + 1)));
      const av = el('span', 'av sm'); if (r.avatar) { const im = el('img'); im.src = r.avatar; im.alt = ''; av.append(im); } else av.textContent = (r.name || '?')[0].toUpperCase();
      const who = el('span', 'arc-who'); who.append(el('b', null, r.name), el('small', null, detail(game, r)));
      li.append(av, who, el('b', 'arc-score', String(r.score)));
      ol.append(li);
    });
    box.append(ol);
    return box;
  }

  // ---------- saving a score ----------
  async function save(game, data, out) {
    const line = el('p', 'arc-saved');
    out.append(line);
    if (!signed) {
      line.append('Log in to save your score and join the leaderboard. ');
      const a = el('a', null, 'Log In'); a.href = '/login?next=/arcade%23' + game; line.append(a);
      return;
    }
    line.textContent = 'Saving…';
    try {
      const r = await fetch(`/arcade/${game}/score`, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(data) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || 'Your score didn’t save. Please try again.');
      boards[game] = j.board || boards[game]; tops();
      line.textContent = j.kept === 'best' ? `New personal best! You’re #${j.rank} on the leaderboard.` : `Your personal best is still higher. You’re #${j.rank} on the leaderboard.`;
      line.classList.add('ok');
    } catch (e) { line.textContent = e.message; line.classList.add('bad'); }
  }

  // ---------- the game frame ----------
  let stop = () => {};
  function frame(game) {
    stop(); stop = () => {};
    stage.replaceChildren();
    const top = el('div', 'arc-bar');
    top.append(btn('btn ghost sm arc-out', '‹ Arcade', () => { location.hash = ''; }), el('h1', 'arc-gt', NAMES[game]));
    const tabs = el('div', 'arc-tabs'); tabs.setAttribute('role', 'tablist');
    const play = btn('on', 'Play'), lead = btn(null, 'Top 10');
    [play, lead].forEach((b) => b.setAttribute('role', 'tab'));
    tabs.append(play, lead);
    const body = el('div', 'arc-body t-' + game);
    stage.append(top, tabs, body);
    const show = (which) => {
      play.classList.toggle('on', which === 'play'); lead.classList.toggle('on', which === 'lead');
      play.setAttribute('aria-selected', String(which === 'play')); lead.setAttribute('aria-selected', String(which === 'lead'));
      body.hidden = which !== 'play';
      stage.querySelector('.arc-board')?.remove();
      if (which === 'lead') stage.append(boardView(game));
    };
    play.addEventListener('click', () => show('play')); lead.addEventListener('click', () => show('lead'));
    return { body, show };
  }

  // A screen at the end of a game: what you got, saving, and play again.
  function finish(body, game, title, lines, data, again, f) {
    body.replaceChildren();
    const card = el('div', 'arc-end');
    card.append(el('h2', 'arc-end-t', title));
    lines.forEach((l) => card.append(el('p', 'arc-end-l', l)));
    const acts = el('div', 'arc-acts');
    acts.append(btn('btn arc-go', 'Play Again', again), btn('btn ghost', 'Top 10', () => f.show('lead')));
    card.append(acts);
    body.append(card);
    save(game, data, card);
  }

  // ===================== 1. Who's That Pokémon? =====================
  // Every Pokémon of every generation, with regional, Gigantamax and Mega forms (static/arcade-mons.json, made by
  // tools/arcade_mons.py). Always four answers, and a timer on every picture: out of time scores nothing and costs a
  // heart, like a wrong answer. Five right answers make a level:
  //   1: the best-known Pokémon, silhouettes, 12 seconds;
  //   2: generations 1 to 5, 10 seconds, and some close-ups (a part of the Pokémon in colour: an eye, a foot, a tail);
  //   3: every generation, 9 seconds, more close-ups;
  //   4 and up: forms too (Alolan, Galarian, Hisuian, Paldean, Gigantamax, Mega), 8 seconds (7 from level 6), close-ups
  //   nearly half the time, closer in.
  // A right answer is worth 10 points times the level (15 for a close-up). Three hearts lost end the run.
  const POPULAR = [...D.EASY, 448, 658, 778, 700, 197, 196, 249, 250, 384, 445, 282, 887, 906, 909, 912, 25];
  let allMons = null;
  async function monsList() {
    if (allMons) return allMons;
    const r = await fetch('/static/arcade-mons.json?v=2');
    allMons = (await r.json()).map(([id, name, kind, sp, types]) => ({ id, name, kind, sp, types: types || [] }));
    return allMons;
  }
  // A spot on the Pokémon itself (not empty background) for a close-up, as fractions of the picture; the middle if the
  // picture can't be read.
  function focus(img) {
    try {
      const n = 64, c = document.createElement('canvas'); c.width = n; c.height = n;
      const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, n, n);
      const a = x.getImageData(0, 0, n, n).data, solid = (i, j) => i >= 0 && j >= 0 && i < n && j < n && a[(j * n + i) * 4 + 3] > 200;
      const pts = [];
      for (let j = 6; j < n - 6; j++) for (let i = 6; i < n - 6; i++) if (solid(i, j) && solid(i - 5, j) && solid(i + 5, j) && solid(i, j - 5) && solid(i, j + 5)) pts.push([i, j]);
      if (!pts.length) return [0.5, 0.5];
      const [i, j] = pts[rnd(pts.length)];
      return [i / n, j / n];
    } catch (_) { return [0.5, 0.5]; }
  }
  function who() {
    const f = frame('who');
    let st, mons = [];
    const level = () => 1 + Math.floor(st.right / 5);
    const start = async () => {
      f.body.replaceChildren(el('p', 'arc-empty', 'Gathering every Pokémon…'));
      try { mons = await monsList(); } catch (_) { f.body.replaceChildren(el('p', 'arc-empty', 'The Pokémon didn’t load. Please try again.')); return; }
      st = { right: 0, score: 0, lives: 3, seen: new Set(), t0: Date.now() };
      ask();
    };
    function plan(lv) {
      const species = mons.filter((m) => !m.kind);
      if (lv === 1) return { pool: species.filter((m) => POPULAR.includes(m.id)), secs: 12, zoom: 0, close: 0 };
      if (lv === 2) return { pool: species.filter((m) => m.id <= 649), secs: 10, zoom: 3, close: 0.25 };
      if (lv === 3) return { pool: species, secs: 9, zoom: 3.4, close: 0.35 };
      return { pool: mons, secs: lv >= 6 ? 7 : 8, zoom: 4, close: 0.45 };
    }
    // Three wrong answers that could fool you: for a form, its own species and other forms; otherwise Pokémon near it
    // in number (the same generation), or for level 1 other well-known ones.
    function choices(mon, lv, pool) {
      const out = new Map([[mon.name, mon]]);
      const add = (list) => { for (const m of shuffle(list.slice())) { if (out.size >= 4) break; if (!out.has(m.name)) out.set(m.name, m); } };
      if (mon.kind) { add(mons.filter((m) => m.sp === mon.sp && m !== mon)); add(mons.filter((m) => m.kind === mon.kind)); }
      if (lv === 1) add(pool);
      else add(mons.filter((m) => !m.kind && Math.abs(m.id - (mon.sp || mon.id)) <= 40));
      add(pool);
      return shuffle([...out.values()]);
    }
    function ask() {
      const lv = level(), p = plan(lv);
      let fresh = p.pool.filter((m) => !st.seen.has(m.id)); if (fresh.length < 4) { st.seen.clear(); fresh = p.pool; }
      const mon = fresh[rnd(fresh.length)]; st.seen.add(mon.id);
      const close = Math.random() < p.close;
      f.body.replaceChildren();
      const hud = el('div', 'arc-hud');
      hud.append(el('span', null, `Level ${lv}`), el('span', null, `Score ${st.score}`), el('span', 'arc-lives', '♥'.repeat(st.lives) + '♡'.repeat(3 - st.lives)));
      const pic = el('div', 'arc-who-pic' + (close ? ' arc-close' : ''));
      const img = el('img', close ? null : 'arc-shadow'); if (close) img.style.visibility = 'hidden'; img.alt = close ? 'A Close-Up Of A Pokémon' : 'A Pokémon In Shadow'; img.crossOrigin = 'anonymous'; img.width = 240; img.height = 240;
      pic.append(img);
      const say = el('p', 'arc-who-say', close ? 'Whose close-up is this?' : 'Who’s that Pokémon?');
      const bar = el('div', 'arc-time'); const fill = el('i'); bar.append(fill);
      const opts = el('div', 'arc-opts');
      let timer = null, done = false, ready = false;
      const answer = (m, b) => {
        if (done || !ready) return; done = true; clearInterval(timer);
        const good = m && m.name === mon.name;
        img.classList.remove('arc-shadow'); img.classList.add('arc-reveal'); img.style.transform = '';
        say.textContent = good ? `Yes! It’s ${mon.name}!` : m ? `It’s ${mon.name}!` : `Time’s up! It’s ${mon.name}.`; say.classList.add(good ? 'good' : 'bad');
        opts.querySelectorAll('button').forEach((x) => { x.disabled = true; if (x.textContent === mon.name) x.classList.add('right'); });
        if (b && !good) b.classList.add('wrong');
        if (good) { st.right++; st.score += (close ? 15 : 10) * lv; } else st.lives--;
        setTimeout(() => (st.lives > 0 ? ask() : over()), good ? 1200 : 1900);
      };
      choices(mon, lv, p.pool).forEach((m) => { const b = btn('arc-opt', m.name, () => answer(m, b)); opts.append(b); });
      f.body.append(hud, pic, bar, say, opts);
      // The timer starts once the picture shows (a slow connection doesn't eat the time).
      const go = () => {
        if (ready) return; ready = true;
        // A close-up is zoomed in before it shows, so the whole Pokémon never flashes up; answering zooms back out.
        if (close) { const [fx, fy] = focus(img); img.style.transformOrigin = `${fx * 100}% ${fy * 100}%`; img.style.transform = `scale(${p.zoom})`; void img.offsetWidth; img.classList.add('arc-zoom'); img.style.visibility = ''; }
        const t0 = Date.now(), total = p.secs * 1000;
        timer = setInterval(() => { const left = total - (Date.now() - t0); fill.style.width = `${Math.max(0, left / total) * 100}%`; if (left <= 0) answer(null, null); }, 100);
        stop = () => clearInterval(timer);
      };
      img.addEventListener('load', go, { once: true });
      img.addEventListener('error', () => { ready = true; done = true; ask(); }, { once: true });
      img.src = D.art(mon.id);
      // The next one's picture starts loading now.
      const next = new Image(); next.crossOrigin = 'anonymous'; next.src = D.art(fresh[rnd(fresh.length)].id);
    }
    function over() {
      finish(f.body, 'who', 'Game Over!', [`Score: ${st.score}`, `You reached level ${level()} with ${st.right} right.`], { score: st.score, level: level(), moves: st.right, ms: Date.now() - st.t0 }, start, f);
    }
    const intro = el('div', 'arc-intro');
    intro.append(el('p', null, 'Every Pokémon, from every generation. Pick its name before the time runs out! It gets harder every five right answers: close-ups, rare forms and less time. Three misses and the run ends.'), btn('btn arc-go', 'Start', start));
    f.body.append(intro);
  }

  // ===================== 2. Memory Match =====================
  // Find the pairs. Board 1 is 6×6, board 2 is 6×8, board 3 is 8×8. Each board is worth 100 points a pair, less 10 for
  // each extra move and 2 for each second (at least 50). The score after each board is saved.
  const BOARDS = [{ cols: 6, rows: 6 }, { cols: 6, rows: 8 }, { cols: 8, rows: 8 }];
  function memory() {
    const f = frame('memory');
    let run;
    const start = () => { run = { board: 0, total: 0, moves: 0, ms: 0 }; play(); };
    function play() {
      const { cols, rows } = BOARDS[run.board];
      const pairs = (cols * rows) / 2;
      const ids = shuffle(D.MONS.map((m) => m.id)).slice(0, pairs);
      const deck = shuffle([...ids, ...ids]);
      let first = null, lock = false, moves = 0, found = 0, t0 = 0, tick = null;
      f.body.replaceChildren();
      const hud = el('div', 'arc-hud');
      const mv = el('span', null, 'Moves 0'), tm = el('span', null, '0:00');
      hud.append(el('span', null, `Board ${run.board + 1} Of 3`), mv, tm, el('span', null, `Score ${run.total}`));
      const grid = el('div', 'arc-mem'); grid.style.setProperty('--cols', cols);
      // The whole board fits the screen: never wider than 560px, nor so tall it needs scrolling.
      grid.style.maxWidth = `min(100%, 560px, calc((100dvh - 240px) * ${cols} / ${rows}))`;
      deck.forEach((id) => {
        const c = btn('arc-cell'); c.dataset.id = id; c.setAttribute('aria-label', 'A Hidden Card');
        const face = el('img'); face.alt = ''; face.loading = 'lazy'; face.src = D.sprite(id); face.width = 96; face.height = 96;
        c.append(el('span', 'arc-back'), face);
        c.addEventListener('click', () => {
          if (lock || c.classList.contains('on') || c.classList.contains('done')) return;
          if (!t0) { t0 = Date.now(); tick = setInterval(() => { tm.textContent = clock(Date.now() - t0); }, 500); stop = () => clearInterval(tick); }
          c.classList.add('on'); c.setAttribute('aria-label', D.byId(id).name);
          if (!first) { first = c; return; }
          moves++; mv.textContent = `Moves ${moves}`;
          if (first.dataset.id === c.dataset.id) {
            first.classList.add('done'); c.classList.add('done'); first = null; found++;
            if (found === pairs) cleared();
          } else {
            lock = true; const a = first; first = null;
            setTimeout(() => { a.classList.remove('on'); c.classList.remove('on'); a.setAttribute('aria-label', 'A Hidden Card'); c.setAttribute('aria-label', 'A Hidden Card'); lock = false; }, 800);
          }
        });
        grid.append(c);
      });
      f.body.append(hud, grid);
      function cleared() {
        clearInterval(tick);
        const ms = Date.now() - t0, secs = Math.round(ms / 1000);
        const pts = Math.max(50, pairs * 100 - (moves - pairs) * 10 - secs * 2);
        run.total += pts; run.moves += moves; run.ms += ms;
        const last = run.board === BOARDS.length - 1;
        const data = { score: run.total, level: run.board + 1, moves: run.moves, ms: run.ms };
        if (last) {
          finish(f.body, 'memory', 'All Boards Cleared!', [`Score: ${run.total}`, `${run.moves} moves in ${clock(run.ms)}.`], data, start, f);
        } else {
          const card = el('div', 'arc-end');
          card.append(el('h2', 'arc-end-t', `Board ${run.board + 1} Cleared!`), el('p', 'arc-end-l', `+${pts} points · ${moves} moves · ${clock(ms)}`), el('p', 'arc-end-l', `Score So Far: ${run.total}`));
          const acts = el('div', 'arc-acts');
          acts.append(btn('btn arc-go', `Next Board (${BOARDS[run.board + 1].cols}×${BOARDS[run.board + 1].rows})`, () => { run.board++; play(); }));
          card.append(acts);
          f.body.replaceChildren(card);
          save('memory', data, card);
        }
      }
    }
    const intro = el('div', 'arc-intro');
    intro.append(el('p', null, 'Flip two cards at a time and find every pair. Three boards: 6×6, then 6×8, then 8×8. Fewer moves and a faster time score more.'), btn('btn arc-go', 'Start', start));
    f.body.append(intro);
  }

  // ===================== 3. Type Challenge =====================
  // Ten new questions every time it opens (the owner, 20 Nov 2026: random each time, not the same set and order), from
  // every Pokémon and form: what type it is, or which type is super effective against a type or a Pokémon. About half
  // the Pokémon are ones people often get wrong (Charizard isn't Dragon, Gyarados isn't Dragon, Clefairy is Fairy…),
  // and the wrong answers are the types people mix them up with (for Charizard: Fire / Dragon, Dragon / Flying, Fire).
  // Every run counts: the leaderboard keeps each trainer's best.
  const TRICKY = [6, 130, 149, 142, 131, 94, 38, 35, 39, 122, 184, 282, 468, 303, 81, 212, 208, 448, 445, 330, 334, 373, 230, 302, 442, 105, 103,
    12, 18, 85, 83, 249, 250, 384, 151, 133, 143, 95, 76, 124, 54, 55, 80, 121, 778, 887, 823, 748, 598, 479, 700, 197, 196, 359, 609, 635,
    612, 681, 715, 776, 784, 801, 892, 1000, 997, 10034, 10035, 10104, 10115, 10114, 10166, 10169];
  // The types people confuse a type with.
  const LOOKS = {
    fire: ['dragon', 'flying', 'fighting'], water: ['ice', 'dragon', 'psychic'], grass: ['bug', 'poison', 'fairy'], electric: ['steel', 'flying', 'psychic'],
    flying: ['dragon', 'normal', 'fairy'], dragon: ['flying', 'fire', 'ground'], psychic: ['fairy', 'ghost', 'dark'], ghost: ['dark', 'psychic', 'poison'],
    dark: ['ghost', 'fighting', 'poison'], fairy: ['psychic', 'normal', 'flying'], steel: ['rock', 'electric', 'ground'], rock: ['ground', 'steel', 'fighting'],
    ground: ['rock', 'steel', 'dragon'], ice: ['water', 'flying', 'fairy'], bug: ['grass', 'flying', 'poison'], poison: ['dark', 'ghost', 'grass'],
    fighting: ['normal', 'dark', 'steel'], normal: ['flying', 'fairy', 'fighting'],
  };
  const key = (ts) => ts.slice().sort().join('/');
  // Three wrong answers that look right: one type swapped for a look-alike, a type dropped, or one added.
  function lookalikes(ts) {
    const out = new Map([[key(ts), ts]]);
    const add = (o) => { if (o.length && o[0] !== o[1] && !out.has(key(o)) && out.size < 4) out.set(key(o), o); };
    const [a, b] = ts;
    if (b) {
      shuffle([() => add([a]), () => add([b]), () => add([a, pick(LOOKS[b])]), () => add([pick(LOOKS[a]), b]), () => add([pick(LOOKS[a]), pick(LOOKS[b])])]).forEach((f) => f());
    } else {
      shuffle([() => add([a, pick(LOOKS[a])]), () => add([pick(LOOKS[a])]), () => add([pick(LOOKS[a]), a === 'flying' ? 'normal' : 'flying']), () => add([pick(LOOKS[a])])]).forEach((f) => f());
    }
    while (out.size < 4) add([pick(D.TYPES)].concat(Math.random() < 0.5 ? [pick(D.TYPES)] : []));
    return shuffle([...out.values()]);
  }
  const pick = (a) => a[rnd(a.length)];
  function questions(mons) {
    const byId = new Map(mons.map((m) => [m.id, m])), qs = [], used = new Set();
    const tricky = shuffle(TRICKY.map((id) => byId.get(id)).filter(Boolean));
    const anyMon = () => { const pool = mons.filter((m) => m.kind !== 'gmax'); return pool[rnd(pool.length)]; };
    const fresh = (m) => m && !used.has(m.id) && (used.add(m.id), true);
    // 6 or 7 "what type", the rest "super effective", in a random order.
    const kinds = shuffle(Array.from({ length: 10 }, (_, i) => (i < 6 + rnd(2) ? 'type' : 'beats')));
    for (const kind of kinds) {
      if (kind === 'type') {
        let mon = Math.random() < 0.5 ? tricky.pop() : null;
        while (!fresh(mon)) mon = anyMon();
        qs.push({ kind, mon, right: key(mon.types), opts: lookalikes(mon.types) });
      } else {
        // Against a one-type Pokémon, or a type on its own.
        let mon = null;
        if (Math.random() < 0.5) { for (let k = 0; k < 40 && !mon; k++) { const m = anyMon(); if (m.types.length === 1 && fresh(m)) mon = m; } }
        const t = mon ? mon.types[0] : pick(D.TYPES);
        const good = D.beats(t), right = pick(good);
        // Wrong answers: types that seem strong but aren't (the look-alikes first), then others.
        const wrong = [...new Set([...LOOKS[t], ...shuffle(D.TYPES.slice())])].filter((x) => !good.includes(x)).slice(0, 3);
        qs.push({ kind, t, mon, right, opts: shuffle([right, ...wrong]).map((x) => [x]) });
      }
    }
    return qs;
  }
  function types() {
    const f = frame('types');
    let st, mons = [];
    const start = async () => {
      f.body.replaceChildren(el('p', 'arc-empty', 'Shuffling the questions…'));
      try { mons = await monsList(); } catch (_) { f.body.replaceChildren(el('p', 'arc-empty', 'The Pokémon didn’t load. Please try again.')); return; }
      st = { i: 0, right: 0, t0: Date.now(), qs: questions(mons) };
      ask();
    };
    function ask() {
      const q = st.qs[st.i];
      f.body.replaceChildren();
      const hud = el('div', 'arc-hud'); hud.append(el('span', null, `Question ${st.i + 1} Of 10`), el('span', null, `Right ${st.right}`));
      const card = el('div', 'arc-tq');
      if (q.mon) {
        const img = el('img', 'arc-reveal'); img.alt = q.mon.name; img.src = D.art(q.mon.id); img.width = 200; img.height = 200;
        card.append(img, el('p', 'arc-tq-q', q.kind === 'type' ? `What type is ${q.mon.name}?` : `Which type is super effective against ${q.mon.name}?`));
      } else {
        const big = el('div', 'arc-bigtype'); big.append(typeChip(q.t));
        card.append(big, el('p', 'arc-tq-q', `Which type is super effective against ${D.cap(q.t)}?`));
      }
      const opts = el('div', 'arc-opts arc-topts');
      let done = false;
      const isRight = (o) => (q.kind === 'type' ? key(o) === q.right : o[0] === q.right);
      q.opts.forEach((o) => {
        const b = btn('arc-opt');
        o.forEach((t) => b.append(typeChip(t)));
        b.setAttribute('aria-label', o.map(D.cap).join(' And '));
        b.addEventListener('click', () => {
          if (done) return; done = true;
          const good = isRight(o);
          opts.querySelectorAll('button').forEach((x, j) => { x.disabled = true; if (isRight(q.opts[j])) x.classList.add('right'); });
          if (!good) b.classList.add('wrong'); else st.right++;
          setTimeout(() => { st.i++; if (st.i < 10) ask(); else end(); }, good ? 900 : 1600);
        });
        opts.append(b);
      });
      f.body.append(hud, card, opts);
    }
    function end() {
      const ms = Date.now() - st.t0;
      finish(f.body, 'types', `${st.right}/10!`, [`You got ${st.right} of 10 in ${clock(ms)}.`, 'Play again for 10 new questions!'], { score: st.right, level: 0, moves: 10, ms }, start, f);
    }
    const intro = el('div', 'arc-intro');
    intro.append(el('p', null, 'Ten questions, new every time: a Pokémon’s type, or which type is super effective. Watch out for the tricky ones! Your best run goes on the leaderboard.'), btn('btn arc-go', 'Start', start));
    f.body.append(intro);
  }

  // ===================== 4. Price Check =====================
  // Two real cards for sale on Big Boys Vault: tap the one that costs more. Each right pick adds one to the streak; a
  // wrong pick ends the run. The streak is the score.
  function price() {
    const f = frame('price');
    let cards = [], st;
    const load = async () => {
      const r = await fetch('/arcade/cards', { credentials: 'same-origin', headers: { Accept: 'application/json' } });
      const j = await r.json().catch(() => ({}));
      cards = shuffle((j.cards || []).filter((c) => c.price > 0 && c.img));
    };
    const start = async () => {
      st = { streak: 0, t0: Date.now() };
      f.body.replaceChildren(el('p', 'arc-empty', 'Shuffling the cards…'));
      try { await load(); } catch (_) {}
      if (cards.length < 2) { f.body.replaceChildren(el('p', 'arc-empty', 'Not enough cards for sale right now. Please try again later.')); return; }
      round();
    };
    // Two cards whose prices differ by at least 15%, so there is a real answer.
    const pair = async () => {
      for (let tries = 0; tries < 2; tries++) {
        for (let i = 0; i < cards.length; i++) for (let j = i + 1; j < cards.length; j++) {
          const a = cards[i], b = cards[j];
          if (a.title !== b.title && Math.max(a.price, b.price) >= Math.min(a.price, b.price) * 1.15) { cards.splice(j, 1); cards.splice(i, 1); return [a, b]; }
        }
        await load();
      }
      return null;
    };
    async function round() {
      const p = await pair();
      if (!p) { over(); return; }
      f.body.replaceChildren();
      const hud = el('div', 'arc-hud'); hud.append(el('span', null, `Streak ${st.streak}`), el('span', null, 'Tap The Pricier Card'));
      const duo = el('div', 'arc-duo');
      let done = false;
      const tiles = p.map((c) => {
        const b = btn('arc-pc');
        const img = el('img'); img.src = c.img; img.alt = ''; img.loading = 'eager'; img.onerror = () => { img.style.visibility = 'hidden'; };
        const info = el('span', 'arc-pc-i'); info.append(el('b', null, c.title), el('small', null, c.seller));
        const tag = el('span', 'arc-pc-p', '₱?');
        b.append(img, info, tag);
        b.addEventListener('click', () => {
          if (done) return; done = true;
          const other = p[0] === c ? p[1] : p[0], good = c.price > other.price;
          tiles.forEach((t, k) => { t.disabled = true; t.querySelector('.arc-pc-p').textContent = peso(p[k].price); if (p[k].price > (p[1 - k].price)) t.classList.add('right'); });
          if (!good) b.classList.add('wrong'); else st.streak++;
          setTimeout(() => (good ? round() : over()), good ? 1100 : 1800);
        });
        return b;
      });
      duo.append(tiles[0], el('span', 'arc-vs', 'VS'), tiles[1]);
      f.body.append(hud, duo);
    }
    function over() {
      finish(f.body, 'price', st.streak ? `${st.streak} In A Row!` : 'So Close!', [`Your Streak: ${st.streak}`, 'Every card here is really for sale on Big Boys Vault.'], { score: st.streak, level: 0, moves: st.streak, ms: Date.now() - st.t0 }, start, f);
    }
    const intro = el('div', 'arc-intro');
    intro.append(el('p', null, 'Two real cards for sale on Big Boys Vault. Tap the one that costs more! Keep your streak going: one wrong pick ends the run.'), btn('btn arc-go', 'Start', start));
    f.body.append(intro);
  }

  // ---------- which screen ----------
  const GAMES = { who, memory, types, price };
  function route() {
    const g = location.hash.slice(1);
    if (GAMES[g]) { home.hidden = true; stage.hidden = false; GAMES[g](); window.scrollTo(0, 0); }
    else { stop(); stop = () => {}; stage.hidden = true; stage.replaceChildren(); home.hidden = false; }
  }
  window.addEventListener('hashchange', route);
  tops(); route();
})();
