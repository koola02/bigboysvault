// The quiet downloads behind static/draft-fetch.js, beside the game and not in it, so that nothing stops for them: two files at a time, into the game's own store on this
// device (under the name static/draft-fetch.js gives each). No new file is begun while somebody is in a battle, unless the game itself asks for it.
let queue = [], going = false, busy = 0, resting = 0, box = null, over = false, keys = {}; const on = new Set(), here = new Set();      // (here: files the browser may keep or has kept: pictures, and what it has just had)
const tell = (u, got, state) => postMessage({ u, got, state }), open = () => (box = box || caches.open('vault-war'));
async function one(u) {
  let got = 0, last = 0, kept = true; on.add(u); tell(u, 0, 'begun');
  try {
    const r = await fetch(u, { credentials: 'same-origin', cache: here.has(u) ? 'default' : 'no-store' });
    if (!r.ok) { if (r.status >= 500) throw new Error(r.status); tell(u, 0, 'gone'); return; }      // (a file that isn't there is not waited for)
    const s = r.body.getReader(), parts = []; for (;;) { const { done, value } = await s.read(); if (done) break; parts.push(value); got += value.byteLength; const now = performance.now(); if (now - last > 120) { last = now; tell(u, got, 'some'); } }
    try { await (await open()).put(keys[u], new Response(new Blob(parts), { headers: { 'Content-Type': r.headers.get('Content-Type') || 'application/octet-stream' } })); } catch (_) { kept = false; }
    if (!kept) { over = true; tell(u, 0, 'full'); return; }      // (no room on this device: each thing comes when it is needed, as before)
    tell(u, got, 'done');
  } catch (_) { on.delete(u); if (!queue.includes(u)) queue.unshift(u); tell(u, 0, 'lost'); resting++; await new Promise((ok) => setTimeout(ok, 4000)); resting--; } finally { on.delete(u); }      // the line fell away: again in a while
}
const begin = (u) => { busy++; one(u).finally(() => { busy--; next(); }); };
function next() { while (!over && going && busy < 2 && !resting && queue.length) begin(queue.shift()); }
onmessage = ({ data: d }) => {
  if (d.list) { queue = d.list; keys = d.keys; for (const u of d.here) here.add(u); } if ('going' in d) going = d.going;
  if (d.now && !over && !on.has(d.now)) { queue = queue.filter((u) => u !== d.now); begin(d.now); }      // the game is waiting for this one
  next();
};
