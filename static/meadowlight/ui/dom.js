// MEADOWLIGHT — small DOM helpers shared by every UI module (Tutorial Part 12.2). No framework: screens are built with
// h(), redrawn when their data changes, and every interactive element is marked as UI so camera gestures never start
// on it.
import { icon, itemIcon } from './icons.js';

// h('div', { class: 'x', on: { click }, style: {...}, html: '...' }, ...children)
export function h(tag, attrs = null, ...kids) {
  const el = document.createElement(tag);
  if (attrs) for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'text') el.textContent = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k === 'on') for (const [ev, fn] of Object.entries(v)) el.addEventListener(ev, fn);
    else if (k === 'data') for (const [dk, dv] of Object.entries(v)) el.dataset[dk] = dv;
    else if (k.startsWith('--')) el.style.setProperty(k, v);
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  add(el, kids);
  return el;
}
function add(el, kids) {
  for (const c of kids) {
    if (c == null || c === false) continue;
    if (Array.isArray(c)) add(el, c);
    else if (c instanceof Node) el.append(c);
    else el.append(document.createTextNode(String(c)));
  }
}
export const H = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };
// append children, skipping null / false (conditional parts)
export const put = (el, ...kids) => { el.append(...kids.flat().filter((k) => k != null && k !== false)); return el; };
export const clear = (el) => { while (el.firstChild) el.firstChild.remove(); return el; };

// a button: btn('Buy', { icon: 'coin', cls: 'primary', on: fn })
export function btn(label, { icon: ic = null, cls = '', on = null, title = null, disabled = false } = {}) {
  const b = h('button', { class: 'ml-btn ' + cls, type: 'button', title: title || (label ? null : ic), 'aria-label': label || title || ic, disabled });
  if (ic) b.insertAdjacentHTML('beforeend', icon(ic));
  if (label) b.append(h('span', null, label));
  if (on) b.addEventListener('click', (e) => { e.stopPropagation(); if (!b.disabled) on(e); });
  return b;
}
export const ico = (name, cls = '') => H(icon(name, { cls }));
export const glyph = (g, color, cls = '') => H(itemIcon(g, color, { cls }));

// a segmented control: seg([{ id, label, icon }], current, onChange)
export function seg(options, current, onChange) {
  const el = h('div', { class: 'ml-seg', role: 'tablist' });
  const draw = () => {
    clear(el);
    for (const o of options) {
      const b = h('button', { type: 'button', class: o.id === current ? 'on' : '', role: 'tab', 'aria-selected': String(o.id === current) });
      if (o.icon) b.insertAdjacentHTML('beforeend', icon(o.icon));
      if (o.label) b.append(o.label);
      b.addEventListener('click', (e) => { e.stopPropagation(); if (current === o.id) return; current = o.id; draw(); onChange(o.id); });
      el.append(b);
    }
  };
  draw(); el.set = (v) => { current = v; draw(); }; return el;
}
// a labelled slider: range('Music', 0, 1, 0.05, value, fmt, onInput)
export function range(label, min, max, step, value, fmt, onInput) {
  const out = h('output'); const inp = h('input', { type: 'range', min, max, step, value, 'aria-label': label });
  const paint = () => { const p = ((+inp.value - min) / (max - min)) * 100; inp.style.setProperty('--p', p + '%'); out.textContent = fmt ? fmt(+inp.value) : inp.value; };
  inp.addEventListener('input', () => { paint(); onInput && onInput(+inp.value); });
  inp.addEventListener('pointerdown', (e) => e.stopPropagation());
  paint();
  const el = h('label', { class: 'ml-range' }, h('span', null, label), inp, out);
  el.set = (v) => { inp.value = v; paint(); }; el.input = inp; return el;
}
// a toggle switch row
export function toggle(label, on, onChange, sub = null) {
  const sw = h('button', { type: 'button', class: 'ml-switch' + (on ? ' on' : ''), role: 'switch', 'aria-checked': String(!!on), 'aria-label': label });
  sw.addEventListener('click', (e) => { e.stopPropagation(); on = !on; sw.classList.toggle('on', on); sw.setAttribute('aria-checked', String(on)); onChange(on); });
  return h('div', { class: 'ml-setrow' }, h('div', null, h('b', { style: { fontWeight: 800 } }, label), sub ? h('div', { class: 'ml-sub' }, sub) : null), sw);
}
// colour swatches: swatches(['#..', ...] | {name: hex}, current, onPick, { square })
export function swatches(colors, current, onPick, { square = false, names = null } = {}) {
  const list = Array.isArray(colors) ? colors.map((c, i) => [names ? names[i] : c, c]) : Object.entries(colors);
  const el = h('div', { class: 'ml-swatches' });
  const draw = () => {
    clear(el);
    for (const [name, hex] of list) {
      const b = h('button', { type: 'button', class: 'ml-swatch' + (square ? ' sq' : '') + (sameHex(hex, current) || name === current ? ' on' : ''), '--c': hex, title: properCase(name), 'aria-label': properCase(name) });
      b.addEventListener('click', (e) => { e.stopPropagation(); current = hex; draw(); onPick(hex, name); });
      el.append(b);
    }
  };
  draw(); el.set = (v) => { current = v; draw(); }; return el;
}
const sameHex = (a, b) => typeof a === 'string' && typeof b === 'string' && a.toLowerCase() === b.toLowerCase();

export const coinHTML = (n) => `<span class="ml-coin">${icon('coin')}${fmt(n)}</span>`;
export function starsHTML(q, max = 3) { let s = '<span class="ml-stars" aria-label="' + q + ' of ' + max + ' stars">'; for (let i = 0; i < max; i++) s += icon('star', { cls: i < q ? '' : 'off' }); return s + '</span>'; }
export function heartsHTML(v, max = 5) {
  let s = '<span class="ml-hearts" aria-label="' + v + ' of ' + max + ' hearts">';
  for (let i = 0; i < max; i++) s += icon('heart', { cls: v >= i + 1 ? '' : v > i + 0.25 ? 'half' : 'off' });
  return s + '</span>';
}
export const fmt = (n) => (Number.isFinite(+n) ? Math.round(+n).toLocaleString('en-GB') : '0');
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
// 'mirror_carp' / 'mirrorCarp' / 'mirror carp' -> 'Mirror Carp' (labels are always Proper Case)
const SMALL = new Set(['a', 'an', 'and', 'of', 'the', 'to', 'in', 'on', 'at', 'for', 'with', 'or']);
export function properCase(s) {
  return String(s ?? '').replace(/[_-]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').trim().split(/\s+/)
    .map((w, i) => (i > 0 && SMALL.has(w.toLowerCase()) ? w.toLowerCase() : w.charAt(0).toUpperCase() + w.slice(1))).join(' ');
}
// time "08:30" from game minutes in the day
export const hhmm = (minute) => { const h = Math.floor(minute / 60) % 24, m = Math.floor(minute % 60); return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0'); };
// call a function, return a default on any error (adapters to modules that may still be missing pieces)
export function safe(fn, def = null) { try { const v = fn(); return v === undefined ? def : v; } catch { return def; } }

// mark an element as interface: pointers that start on it never reach the camera, and are flagged for the lead's
// gesture filter (e.mlUi === true)
export function markUi(el) {
  el.setAttribute('data-ml-ui', '');
  const stop = (e) => { e.mlUi = true; e.stopPropagation(); };
  el.addEventListener('pointerdown', stop); el.addEventListener('wheel', (e) => e.stopPropagation(), { passive: true });
  el.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });
  return el;
}

// a confirm card over everything: confirmBox(host, { title, text, ok, cancel, danger, icon }) -> Promise<boolean>
export function confirmBox(host, { title = 'Are You Sure?', text = '', ok = 'Yes', cancel = 'Cancel', danger = false, icon: ic = 'info' } = {}) {
  return new Promise((resolve) => {
    const scrim = markUi(h('div', { class: 'ml-scrim', style: { zIndex: 39 } }));
    const box = markUi(h('div', { class: 'ml-confirm', role: 'alertdialog', 'aria-label': title }));
    const done = (v) => { scrim.remove(); box.remove(); removeEventListener('keydown', key, true); resolve(v); };
    const key = (e) => { if (e.key === 'Escape') { e.stopPropagation(); done(false); } };
    const ci = h('div', { class: 'ci', html: icon(ic) }); if (!danger) ci.style.cssText = 'background:var(--ml-accent3-l);color:#3f569a';
    box.append(ci, h('h2', { class: 'ml-h2' }, title), h('p', { class: 'ml-p' }, text),
      h('div', { class: 'ml-row' }, btn(cancel, { on: () => done(false) }), btn(ok, { cls: danger ? 'danger' : 'primary', on: () => done(true) })));
    scrim.addEventListener('click', () => done(false));
    addEventListener('keydown', key, true);
    host.append(scrim, box);
    box.querySelector('.ml-btn.' + (danger ? 'danger' : 'primary'))?.focus({ preventScroll: true });
  });
}

// the scrollable area of a screen keeps its scroll position across redraws
export function keepScroll(el, fn) { const t = el.scrollTop; fn(); el.scrollTop = t; }

// an empty state (icon + one friendly sentence) and an inline hint line
export function empty(ic, text) { return h('div', { class: 'ml-empty' }, ico(ic), h('div', null, text)); }
export function hint(text) { return h('div', { class: 'ml-sub', style: { display: 'flex', gap: '8px', alignItems: 'flex-start' }, html: icon('info', { size: 18 }) + `<span>${text}</span>` }); }
