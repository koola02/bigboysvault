// MEADOWLIGHT — the in-game HUD (Tutorial Part 12.4).
//
//   top-left      area name, clock and weather; the interior chip; the daily-task tracker chip
//   top-right     coins, the level ring (experience to the next level), the Map button and the Menu button
//   bottom-left   the virtual joystick (also WASD / arrow keys)
//   bottom-right  Jump (also Space) and the Walk / Jog / Run toggle (Shift held = run)
//   bottom-centre the context action bar: appears only when something can be done here
//   top-centre    toasts; the performance readout (Settings > Show Performance)
//
// Gesture separation: the joystick, the buttons and every chip stop their pointer events (and flag them e.mlUi), and
// the HUD layer itself lets pointers through everywhere else (pointer-events: none), so a swipe on open ground always
// reaches the camera and a touch on a control never does. Each joystick pointer is captured, so a thumb that slides
// off the stick keeps steering instead of turning the camera.
//
// createHud(host, ctx, ui) -> { el, update(dt), input(), prompt(actions), toast(text, kind, opts), setInterior(on, name),
//   setPerf(on), setVisible(on), setTasksDot(on), dispose() }
import { h, H, markUi, clear, fmt, properCase, safe, clamp } from './dom.js';
import { icon, itemIcon, actionIcon, weatherIcon, hasIcon } from './icons.js';

const SPEEDS = [{ id: 'walk', label: 'Walk' }, { id: 'jog', label: 'Jog' }, { id: 'run', label: 'Run' }];
const RING = 2 * Math.PI * 20;      // level ring circumference (r = 20 in a 46 px box)

export function createHud(host, ctx, ui) {
  const game = ctx.game || null;
  const el = h('div', { class: 'ml-hud' });
  // ---------------------------------------------------------------- top-left
  const areaName = h('b', null, ' ');
  const timeTxt = h('span', null, ' ');
  const wxIco = h('span', { class: 'wx' });
  const where = markUi(h('div', { class: 'ml-where ml-i', role: 'status', 'aria-live': 'polite' }, areaName, h('span', { class: 'ml-time' }, wxIco, timeTxt)));
  where.addEventListener('click', () => ui.openMenu('map'));
  const indoor = h('div', { class: 'ml-indoor', hidden: true, html: icon('home') + '<span></span>' });
  const ringSvg = `<svg class="tk-ring" viewBox="0 0 30 30"><circle cx="15" cy="15" r="12" fill="none" style="stroke:var(--ml-panel3)" stroke-width="4"/><circle class="fg" cx="15" cy="15" r="12" fill="none" style="stroke:var(--ml-accent2)" stroke-width="4" stroke-linecap="round" stroke-dasharray="75.4" stroke-dashoffset="75.4" transform="rotate(-90 15 15)"/><text x="15" y="19.5" text-anchor="middle" font-size="11" font-weight="900" style="fill:var(--ml-text)">0</text></svg>`;
  const tasks = markUi(h('button', { type: 'button', class: 'ml-tasks ml-i', hidden: true, 'aria-label': 'Daily Tasks', html: ringSvg + '<div><b>Daily Tasks</b><small></small></div>' }));
  tasks.addEventListener('click', () => ui.openMenu('quests'));
  const tl = h('div', { class: 'ml-hud-tl' }, where, indoor, tasks);

  // ---------------------------------------------------------------- top-right
  const coins = markUi(h('button', { type: 'button', class: 'ml-chip ml-coins ml-i', 'aria-label': 'Coins', html: icon('coin') + '<span>0</span>' }));
  coins.addEventListener('click', () => ui.openMenu('inventory'));
  const lvl = markUi(h('button', { type: 'button', class: 'ml-lvl ml-i', 'aria-label': 'Level', html: `<svg viewBox="0 0 46 46"><circle class="bg" cx="23" cy="23" r="20"/><circle class="fg" cx="23" cy="23" r="20" stroke-dasharray="${RING}" stroke-dashoffset="${RING}"/></svg><b>1</b><small>LV</small>` }));
  lvl.addEventListener('click', () => ui.openMenu('profile'));
  const mapBtn = markUi(h('button', { type: 'button', class: 'ml-hbtn ml-i', 'aria-label': 'Map', title: 'Map', html: icon('map') }));
  mapBtn.addEventListener('click', () => ui.openMenu('map'));
  const menuBtn = markUi(h('button', { type: 'button', class: 'ml-hbtn ml-i', 'aria-label': 'Menu', title: 'Menu', html: icon('menu') + '<i class="dot"></i>' }));
  menuBtn.addEventListener('click', () => ui.openMenu());
  const tr = h('div', { class: 'ml-hud-tr' }, coins, lvl, mapBtn, menuBtn);

  // ---------------------------------------------------------------- joystick
  const knob = h('div', { class: 'ml-joy-knob' });
  const joy = markUi(h('div', { class: 'ml-joy ml-i', role: 'application', 'aria-label': 'Move' }, knob));
  const stick = { id: null, x: 0, y: 0, cx: 0, cy: 0, R: 46 };
  joy.addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation(); e.mlUi = true;
    if (stick.id !== null) return;
    stick.id = e.pointerId; joy.setPointerCapture?.(e.pointerId);
    const r = joy.getBoundingClientRect(); stick.cx = r.left + r.width / 2; stick.cy = r.top + r.height / 2; stick.R = r.width * 0.36;
    joy.classList.add('on'); moveStick(e);
  });
  const moveStick = (e) => {
    if (e.pointerId !== stick.id) return;
    e.stopPropagation(); e.mlUi = true;
    let dx = e.clientX - stick.cx, dy = e.clientY - stick.cy; const d = Math.hypot(dx, dy);
    if (d > stick.R) { dx *= stick.R / d; dy *= stick.R / d; }
    stick.x = dx / stick.R; stick.y = dy / stick.R;
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
  };
  const endStick = (e) => { if (e.pointerId !== stick.id) return; e.stopPropagation(); stick.id = null; stick.x = 0; stick.y = 0; knob.style.transform = ''; joy.classList.remove('on'); };
  joy.addEventListener('pointermove', moveStick); joy.addEventListener('pointerup', endStick); joy.addEventListener('pointercancel', endStick);
  joy.addEventListener('lostpointercapture', endStick);

  // ---------------------------------------------------------------- jump + speed
  let jumpQueued = false, speed = 0;
  const jump = markUi(h('button', { type: 'button', class: 'ml-jump ml-i', 'aria-label': 'Jump', title: 'Jump (Space)', html: icon('jump') }));
  jump.addEventListener('pointerdown', (e) => { e.preventDefault(); jumpQueued = true; jump.classList.add('is-down'); });
  jump.addEventListener('click', (e) => e.stopPropagation());
  const jumpUp = () => jump.classList.remove('is-down');
  jump.addEventListener('pointerup', jumpUp); jump.addEventListener('pointercancel', jumpUp); jump.addEventListener('pointerleave', jumpUp);
  const speedBtn = markUi(h('button', { type: 'button', class: 'ml-speed ml-i', 'aria-label': 'Speed: Walk', title: 'Walk, Jog or Run (Shift to run)' }));
  const drawSpeed = () => { const s = SPEEDS[speed]; speedBtn.className = 'ml-speed ml-i ' + s.id; speedBtn.innerHTML = icon(s.id) + `<small>${s.label}</small>`; speedBtn.setAttribute('aria-label', 'Speed: ' + s.label); };
  speedBtn.addEventListener('click', (e) => { e.stopPropagation(); speed = (speed + 1) % SPEEDS.length; drawSpeed(); });
  drawSpeed();
  const br = h('div', { class: 'ml-hud-br' }, speedBtn, jump);

  // ---------------------------------------------------------------- action bar, toasts, perf
  const actions = h('div', { class: 'ml-actions', role: 'toolbar', 'aria-label': 'Actions' });
  const toasts = h('div', { class: 'ml-toasts', 'aria-live': 'polite' });
  const perf = h('div', { class: 'ml-perf', hidden: true });
  el.append(tl, tr, joy, br, actions, toasts, perf);
  host.append(el);

  // ---------------------------------------------------------------- keyboard
  const keys = new Set();
  const typing = (e) => e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName);
  const kd = (e) => {
    if (typing(e) || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (ui.isBlocking && ui.isBlocking()) return;
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift'].includes(k)) { keys.add(k); if (k.startsWith('arrow')) e.preventDefault(); }
    else if (k === ' ' || k === 'spacebar') { if (!e.repeat) jumpQueued = true; e.preventDefault(); }
    else if (k === 'enter' || /^[1-4]$/.test(k)) { const i = k === 'enter' ? 0 : +k - 1; if (cur[i]) { e.preventDefault(); runAction(cur[i]); } }
    else if (k === 'm' && !e.repeat) ui.openMenu('map');
    else if ((k === 'escape' || k === 'i') && !e.repeat) { e.preventDefault(); ui.openMenu(k === 'i' ? 'inventory' : undefined); }
    else if (k === 'c' && !e.repeat) { speed = (speed + 1) % SPEEDS.length; drawSpeed(); }
  };
  const ku = (e) => keys.delete(e.key.toLowerCase());
  const blur = () => { keys.clear(); };
  addEventListener('keydown', kd); addEventListener('keyup', ku); addEventListener('blur', blur);

  // ---------------------------------------------------------------- context actions
  let cur = [], sig = '';
  function runAction(a) { try { a.run && a.run(); } catch (err) { console.error('[meadowlight ui] action failed', a.id, err); } }
  function prompt(list) {
    list = Array.isArray(list) ? list.filter(Boolean).slice(0, 4) : [];
    const s = list.map((a) => a.id + '|' + a.label + '|' + (a.icon || '')).join(';');
    cur = list;
    if (s === sig) return;
    sig = s; clear(actions);
    const fine = matchMedia('(pointer: fine)').matches;
    list.forEach((a, i) => {
      const b = markUi(h('button', { type: 'button', class: 'ml-act ml-i' + (i === 0 ? ' primary' : ''), 'aria-label': a.label }));
      b.innerHTML = `<span class="ai">${icon(hasIcon(a.icon) ? a.icon : actionIcon(a.icon || a.id || a.label))}</span><span>${esc(properCase(a.label))}</span>` + (fine ? `<kbd>${i === 0 ? 'Enter' : i + 1}</kbd>` : '');
      b.addEventListener('click', (e) => { e.stopPropagation(); runAction(cur[i]); });
      actions.append(b);
    });
  }

  // ---------------------------------------------------------------- toasts
  const live = [];
  function toast(text, kind = 'info', opts = {}) {
    const ms = opts.ms || (kind === 'level' ? 4200 : 2800);
    // the same message again within a moment: refresh the existing toast instead of stacking a copy
    const twin = live.find((t) => t.text === text && !t.out);
    if (twin) { clearTimeout(twin.timer); twin.timer = setTimeout(() => drop(twin), ms); return null; }
    const ic = opts.glyph ? itemIcon(opts.glyph, opts.color) : icon(opts.icon || { good: 'check', warn: 'info', bad: 'close', level: 'star', coin: 'coin', info: 'sparkle' }[kind] || 'sparkle');
    const node = h('div', { class: 'ml-toast ' + kind, role: 'status', html: `<span class="ti">${ic}</span><span>${esc(text)}</span>` });
    toasts.append(node);
    const t = { node, text, out: false }; live.push(t);
    t.timer = setTimeout(() => drop(t), ms);
    while (live.filter((x) => !x.out).length > 3) drop(live.find((x) => !x.out));
    return t;
  }
  function drop(t) { if (!t || t.out) return; t.out = true; clearTimeout(t.timer); t.node.classList.add('out'); setTimeout(() => { t.node.remove(); const i = live.indexOf(t); if (i >= 0) live.splice(i, 1); }, 320); }

  // ---------------------------------------------------------------- per-frame update (writes the DOM only on change)
  const last = { area: null, time: '', wx: '', coins: -1, lvl: -1, frac: -1, tasks: '', perfT: 0 };
  let perfOn = false, acc = 0;
  function update(dt = 0.016) {
    acc += dt;
    if (acc < 0.1) return; acc = 0;                // ten times a second is plenty for text
    const pos = safe(() => ctx.playerPos && ctx.playerPos(), null);
    const areaId = pos && pos.area ? (typeof pos.area === 'string' ? pos.area : pos.area.id) : null;
    const a = areaId && ctx.layout && ctx.layout.AREAS ? ctx.layout.AREAS.find((x) => x.id === areaId) : (pos && pos.area && pos.area.name ? pos.area : null);
    const areaLabel = a ? a.name : (pos && typeof pos.area === 'string' ? properCase(pos.area) : 'Meadowlight');
    if (areaLabel !== last.area) { last.area = areaLabel; areaName.textContent = areaLabel; }
    const clock = game && game.clock;
    if (clock) {
      const t = safe(() => `Day ${clock.day} · ${clock.format()}`, '');
      if (t !== last.time) { last.time = t; timeTxt.textContent = t; }
      const night = safe(() => clock.isNight(), false), w = safe(() => clock.weather, 'sunny');
      const wi = weatherIcon(w, night);
      if (wi !== last.wx) { last.wx = wi; wxIco.innerHTML = icon(wi, { cls: 'wx-' + wi }); wxIco.title = properCase(w); }
    }
    const P = game && game.profile;
    if (P) {
      const c = P.coins | 0;
      if (c !== last.coins) { if (last.coins >= 0 && c > last.coins) { coins.classList.remove('bump'); void coins.offsetWidth; coins.classList.add('bump'); } last.coins = c; coins.lastChild.textContent = fmt(c); }
      const pr = safe(() => game.progression.progress(), { level: P.level, frac: 0 });
      if (pr.level !== last.lvl) { last.lvl = pr.level; lvl.querySelector('b').textContent = pr.level; lvl.title = `Level ${pr.level}`; }
      const f = clamp(+pr.frac || 0, 0, 1);
      if (Math.abs(f - last.frac) > 0.002) { last.frac = f; lvl.querySelector('.fg').setAttribute('stroke-dashoffset', String(RING * (1 - f))); lvl.setAttribute('aria-label', `Level ${pr.level}, ${Math.round(f * 100)}% to the next level`); }
    }
    const td = ui.dailyTasks ? ui.dailyTasks() : null;
    const ts = td ? td.done + '/' + td.total + '|' + td.next : '';
    if (ts !== last.tasks) {
      last.tasks = ts; tasks.hidden = !td || !td.total;
      if (td && td.total) {
        tasks.querySelector('.fg').setAttribute('stroke-dashoffset', String(75.4 * (1 - td.done / td.total)));
        tasks.querySelector('text').textContent = td.total - td.done || '✓';
        tasks.querySelector('small').textContent = td.done >= td.total ? 'All Done Today' : td.next || `${td.done} of ${td.total} Done`;
      }
    }
    if (perfOn) {
      last.perfT += 0.1;
      if (last.perfT >= 0.5) {
        last.perfT = 0; const s = (ctx.engine && (ctx.engine.stats || ctx.engine)) || {};
        const NL = '\n';
        perf.textContent = `${s.fps ?? '–'} fps  ${s.ms != null ? (+s.ms).toFixed(1) : '–'} ms${NL}${fmt(s.calls)} draws  ${fmt(Math.round((s.tris || 0) / 1000))}k tris${s.heap ? NL + s.heap + ' MB' : ''}`;
      }
    }
  }

  // ---------------------------------------------------------------- movement input
  let blocked = false;
  function input() {
    let x = stick.x, y = -stick.y;                       // y: +1 = forward (stick pushed up, W)
    const kx = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
    const ky = (keys.has('w') || keys.has('arrowup') ? 1 : 0) - (keys.has('s') || keys.has('arrowdown') ? 1 : 0);
    if (kx || ky) { const n = Math.hypot(kx, ky); x = kx / n; y = ky / n; }
    const m = Math.hypot(x, y);
    if (m < 0.12) { x = 0; y = 0; } else { const k = Math.min(1, (m - 0.12) / 0.88) / m; x *= k; y *= k; }   // dead zone, then full range
    const j = jumpQueued; jumpQueued = false;
    if (blocked) return { x: 0, y: 0, jump: false, run: false, jog: false, speed: 'walk', mag: 0 };
    const shift = keys.has('shift');
    const sp = shift ? 'run' : SPEEDS[speed].id;
    return { x, y, jump: j, run: sp === 'run', jog: sp === 'jog', speed: sp, mag: Math.min(1, Math.hypot(x, y)) };
  }
  function resetInput() { keys.clear(); jumpQueued = false; if (stick.id !== null) { stick.id = null; stick.x = 0; stick.y = 0; knob.style.transform = ''; joy.classList.remove('on'); } }

  return {
    el, update, input, prompt, toast, resetInput,
    setBlocked(on) { blocked = !!on; if (on) resetInput(); },
    setInterior(on, name = '') { indoor.hidden = !on; indoor.lastChild.textContent = on ? (name ? 'Inside · ' + name : 'Inside') : ''; },
    setPerf(on) { perfOn = !!on; perf.hidden = !perfOn; },
    setVisible(on) { el.classList.toggle('is-hidden', !on); if (!on) resetInput(); },
    setMenuDot(on) { menuBtn.classList.toggle('has-dot', !!on); },
    get speed() { return SPEEDS[speed].id; }, set speed(id) { const i = SPEEDS.findIndex((s) => s.id === id); if (i >= 0) { speed = i; drawSpeed(); } },
    dispose() { removeEventListener('keydown', kd); removeEventListener('keyup', ku); removeEventListener('blur', blur); el.remove(); },
  };
}
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export { esc };
