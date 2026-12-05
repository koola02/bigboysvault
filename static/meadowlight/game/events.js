// MEADOWLIGHT — the event bus (Tutorial Part 11.1). Every gameplay system talks through it: the garden says "harvested",
// the quests and achievements listen, the UI shows a toast. Systems never call each other's internals for news.
//
//   const ev = createEvents();
//   const off = ev.on('fish:caught', (data, type) => ...);   // returns an unsubscribe function
//   ev.on('*', (data, type) => ...);                         // every event (quests, achievements, the debug log)
//   ev.emit('fish:caught', { species: 'bluegill', size: 18 });
//
// A listener that throws never stops the others (the error is reported on console.error). Events emitted from inside
// a listener are queued and delivered after the current one finishes, so the order is always the order of emitting
// and no listener sees a half-finished change. Listener lists are copy-on-write and an event with no queue behind it
// is delivered without allocating, so the per-frame 'clock:tick' costs no garbage.

const NOISY = new Set(['clock:tick']);           // not kept in the history (they happen every frame)

export function createEvents() {
  const map = new Map();                         // type -> array of listeners (replaced, never mutated)
  const queue = [];
  let busy = false;
  const history = [];                            // the last 50 events, for the debug panel and tests

  function on(type, fn) {
    map.set(type, [...(map.get(type) || []), fn]);
    return () => off(type, fn);
  }
  function off(type, fn) { const a = map.get(type); if (a) map.set(type, a.filter((f) => f !== fn)); }
  function once(type, fn) { const o = on(type, (d, t) => { o(); fn(d, t); }); return o; }

  function run(list, type, data) {
    if (!list) return;
    for (let i = 0; i < list.length; i++) {
      try { list[i](data, type); } catch (e) { console.error('[meadowlight events] listener for', type, 'failed:', e); }
    }
  }
  function deliver(type, data) {
    if (!NOISY.has(type)) { history.push({ type, data }); if (history.length > 50) history.shift(); }
    run(map.get(type), type, data);
    run(map.get('*'), type, data);
  }
  function emit(type, data = {}) {
    if (busy) { queue.push(type, data); return; }
    busy = true;
    try {
      deliver(type, data);
      while (queue.length) { const t = queue.shift(), d = queue.shift(); deliver(t, d); }
    } finally { busy = false; }
  }
  return { on, off, once, emit, history, clear: () => map.clear(), get busy() { return busy; } };
}
