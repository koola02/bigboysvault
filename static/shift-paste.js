/* The Shift Desk's page (templates/shift_desk.html, src/desk.rs): what is pasted is kept as it is, and the code for the Google Sheet is put together here. */
(() => {
  const $ = (id) => document.getElementById(id), box = $('spText'), state = $('spState'), URL = '/me/shift-desk/'; let kept = '', ready = '', words = '', late = 0, busy = false;
  const toast = (t, bad) => { if (window.bbvToast) window.bbvToast(t, bad); }, say = (t, bad) => { state.textContent = t; state.classList.toggle('bad', !!bad); };
  async function ask(path, what) {
    const r = await fetch(URL + path, { credentials: 'same-origin', ...(what ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(what) } : {}) });
    if (r.status === 404) throw new Error('You’re signed out. Log in again, then come back.');
    const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'That didn’t work. Please try again.'); return j;
  }
  // One save at a time; what was typed during it is saved next.
  async function save() {
    clearTimeout(late); if (busy || box.value === kept) return; busy = true; const text = box.value; say('Saving…');
    try { await ask('data', { text }); kept = text; say(text.trim() ? 'Saved' : ''); } catch (e) { say('Not Saved', true); toast(e.message, true); return; } finally { busy = false; }
    if (box.value !== kept) save();
  }
  box.oninput = () => { if (box.value === kept) { clearTimeout(late); say(kept.trim() ? 'Saved' : ''); return; } say('Typing…'); clearTimeout(late); late = setTimeout(save, 800); }; box.onblur = save;
  addEventListener('beforeunload', (e) => { if (!box.disabled && box.value !== kept) { save(); e.preventDefault(); } });
  const copy = async (what) => { try { await navigator.clipboard.writeText(await what()); toast('Copied.'); } catch (_) { toast('That didn’t copy. Please try again.', true); } };
  $('spTake').onclick = () => copy(() => ready);
  $('spDone').onclick = async () => {
    const q = 'Delete what you pasted and what was ready? Only do this when your Sheet is updated.', yes = window.bbvConfirm ? await window.bbvConfirm(q, { yes: 'Delete', no: 'Keep', danger: true }) : confirm(q); if (!yes) return;
    clearTimeout(late); try { await ask('done', {}); kept = box.value = ready = ''; $('spReady').hidden = true; say(''); toast('Deleted.'); } catch (e) { toast(e.message, true); }
  };
  /* The code in one piece: what runs in the Sheet (shift-sheet.txt), with the desk's page and its looks put in at the mark. */
  const file = (u) => fetch(u).then((r) => (r.ok ? r.text() : Promise.reject(new Error('no')))).then((t) => t.replace(/\r\n/g, '\n'));
  const code = async () => {
    const [gs, js, css] = await Promise.all(['/static/shift-sheet.txt?v=21', '/static/shift-desk.js?v=44', '/static/shift-desk.css?v=30'].map(file)), all = gs.replace("const WORDING = '';", () => `const WORDING = ${JSON.stringify(words)};`).replace('/*:DESK:*/\n', () => `/* ---- The desk itself. */\nfunction deskPage() {\n${js.trim()}\n}\n\nconst DESK_STYLE = \`\n${css.trim()}\n\`;\n\n`);
    if (!all.includes('function deskPage()')) throw new Error('no'); return all;
  };
  $('spCode').onclick = () => copy(code); $('spFind').onclick = () => copy(() => file('/static/page-search.txt?v=4')); $('spQueue').onclick = () => copy(() => file('/static/queue-allocation.txt?v=1'));
  ask('data').then((j) => { kept = box.value = j.text; ready = j.ready; words = j.words; $('spReady').hidden = !ready; box.disabled = false; if (kept) say('Saved'); }).catch((e) => { say('Not Opened', true); toast(e.message, true); });
})();
