// The loading screens (the owner, 14 Dec 2026): "add a loading screen before the lobby to ensure that everything has been loaded in the game first so that no one encounters a lag on the first time or after an
// update. Also one after the picking ... actually make sure that the arena is full ready". One screen for all of it, there from the first moment (it stands in the page itself, templates/draft_game.html):
//   before the lobby: the game starts, every file it has comes down into the store on this device (static/draft-fetch.js: after an update only what has changed), the lobby is made ready; then it opens;
//   on the way to a battle or back: until the place, everybody in it and their pictures are there and the game runs smoothly (static/draft-3d.js, settled).
// Nobody is shut out by it: with no line for a while, whoever has waited may go in, and the rest comes as before, in the lobby.
export function createBoot({ box, CHARS }) {
  const q = (s) => box.querySelector(s), head = q('.dg-bt-h'), row = q('.dg-bt-c'), num = q('b'), what = q('p'), bar = q('i'), fill = q('u'), note = q('small'), go = q('button');
  let at = 0, first = true, faces = new Map(), creep = 0, over = null, shown = '';
  const draw = (f, text) => { at = Math.max(at, Math.min(1, f)); const p = Math.floor(at * 100), k = `${p}|${text}`; if (k === shown) return; shown = k; num.textContent = `${p}%`; fill.style.transform = `scaleX(${at})`; bar.setAttribute('aria-valuenow', p); if (text != null) what.textContent = text; };
  // while something is under way that can't be measured: slowly on, never quite there
  const slowly = (to, secs, text) => { clearInterval(creep); const from = at, t0 = performance.now(); draw(at, text); creep = setInterval(() => { const t = (performance.now() - t0) / 1000; draw(from + (to - from) * (1 - Math.exp((-2.2 * t) / secs)), what.textContent); }, 120); };
  function people() { if (faces.size) return; for (const c of CHARS) if (c.model && c.face) { const s = document.createElement('span'); s.style.backgroundImage = `url(${c.face})`; row.append(s); faces.set(c.id, s); } }
  const MB = (n) => Math.max(1, Math.round(n / 1e6));
  return {
    get on() { return !box.hidden; },
    // ---------------------------------------------------------------- before the lobby
    starting() { slowly(0.14, 6, 'Starting The Game'); },
    // everything there is, on this device. `m`: static/draft-fetch.js (null: it is all here, or nothing can be kept on this device)
    async files(m) {
      clearInterval(creep); if (!m) { draw(0.9, 'Getting The Lobby Ready'); return; } const from = at, to = 0.94; people(); box.classList.add('files'); note.textContent = m.before ? 'Getting The New Update. Only The New Parts Are Downloaded' : 'This Big Download Is Only Once. It Stays On This Device';
      let last = -1, since = performance.now(), gone = false; go.onclick = () => { gone = true; };
      for (;;) {
        const s = m.state(), now = performance.now(); if (s.over || gone) break; if (s.got !== last) { last = s.got; since = now; }
        const ids = new Map(); for (const [who, done] of s.who) ids.set(who, (ids.get(who) ?? true) && done); for (const [id, e] of faces) e.classList.toggle('ok', ids.get(id) !== false);
        draw(from + (to - from) * (s.got / Math.max(1, s.sum)), s.lost ? 'Waiting For The Internet. It Goes On By Itself' : `Downloading ${s.now} · ${MB(s.got)} Of ${MB(s.sum)} MB`); go.hidden = now - since < 20000;
        await new Promise((ok) => setTimeout(ok, 150));
      }
      go.hidden = true; for (const e of faces.values()) e.classList.add('ok'); draw(to, 'Getting The Lobby Ready');
    },
    // ---------------------------------------------------------------- how far the place is that is being gone to (0 to 1)
    step(f, text) { if (box.hidden) return; clearInterval(creep); draw(first ? 0.94 + 0.06 * f : f, text); },
    open(title, text) { clearTimeout(over); if (!box.hidden && first) return; first = false; at = 0; shown = ''; box.classList.remove('bye', 'files'); head.textContent = title; note.textContent = ''; go.hidden = true; box.hidden = false; slowly(0.6, 5, text); },
    close() { if (box.hidden || box.classList.contains('bye')) return; clearInterval(creep); draw(1, 'Ready'); first = false; box.classList.add('bye'); over = setTimeout(() => { box.hidden = true; box.classList.remove('bye'); }, 380); },
  };
}
