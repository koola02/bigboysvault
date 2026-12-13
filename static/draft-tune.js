// What the admins set in the game's menu instead of the game's own numbers (the owner, 14 Dec 2026: "add all titans and shadows in the character admin menu where we can adjust their stats", "titan and fountain
// damage and other things that could deal damage", "their movement speed and attack speed. Anything that can be adjusted"). The server keeps them (src/draft_tune.rs); a number nobody has set stays where it
// always was, beside what it is for: `tune('base.fountain', 2000)`. They come with the page, and again whenever somebody changes one, in every game that is open. What can be set: static/draft-adjust.js.
const page = () => { try { return JSON.parse(document.getElementById('dg').dataset.tune || '{}'); } catch (_) { return {}; } };
let { v: turn = 0, set = {} } = page(), asking = false; const told = [];
export const tune = (key, own) => { const n = set && set[key]; return typeof n === 'number' ? n : own; };
// so many hundredths (100: as the game has it)
export const part = (key, own = 100) => tune(key, own) / 100;
export const isSet = (key) => typeof (set && set[key]) === 'number';
export const onTune = (fn) => { told.push(fn); fn(null); };
// `j`: { v, set, people } from the server; people: the characters' own stats as they are set now (src/draft.rs)
export function put(j) { if (!j || !j.set) return; set = j.set; turn = j.v || turn; for (const fn of told) fn(j.people || null); }
// the server's answers say which round of changes it is at: another one than this, and all of it is fetched again
export async function heard(v) {
  if (!v || v === turn || asking) return; asking = true;
  try { const r = await fetch('/arcade/draft-game/tune', { cache: 'no-store', signal: AbortSignal.timeout(8000) }); if (r.ok) put(await r.json()); } catch (_) { /* at the next answer again */ }
  setTimeout(() => { asking = false; }, 1200);
}
export async function save(some) {
  const r = await fetch('/arcade/draft-game/tune', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ set: some }) }), j = await r.json().catch(() => ({}));
  if (!r.ok || !j.ok) throw new Error(j.error || 'That could not be saved. Please try again.'); put(j);
}
