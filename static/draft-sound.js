// The Draft Game's sounds (release 118): anime and only subtle, made by Claude (GPTcode/sounds_claude/make.py puts them all into one file). Every one goes with a
// movement: a swing as the blade goes by, a shot as the gun flashes, a landing. Walking and running are silent (the owner's choice).
// The other players are heard too, quieter the further off. Nothing sounds before the first touch (browsers forbid it), or with
// Sound off in the menu's Options.
import { paved } from '/static/draft-border.js?v=203';
import { bd } from '/static/draft-rocky.js?v=213';
import { BASES } from '/static/draft-bases.js?v=206';
const DIR = '/static/draft-sound/', V = 3;
// what is heard in each attack: [seconds into the move, sound, loudness]; a sound's own hit lands on that moment
const G = 0.45;
const USE = {
  attack_aim: [[0.33, 'blaster_charge'], [G, 'blaster_shot']], attack_throw1: [[0.31, 'power_fly', 0.45]], attack_throw2: [[0.31, 'power_fly', 0.45]], attack_shear1: [[0.16, 'steel', 0.3], [0.3, 'swing_light_1', 0.8]], attack_shear2: [[0.16, 'steel', 0.3], [0.3, 'swing_light_2', 0.8]], attack_string: [[0.3, 'swing_light_1', 0.9], [0.34, 'power_fly', 0.45], [1.04, 'swing_heavy_1', 0.6]], attack_swing1: [[0.22, 'swing_heavy_1', 0.5]], attack_swing2: [[0.22, 'swing_heavy_2', 0.5]],      // (release 137)
  attack_fan: [[0.12, 'steel', 0.25], [0.34, 'swing_heavy_2', 0.6]], attack_call: [[0.06, 'power_charge', 0.35], [0.46, 'power_throw', 0.5]],      // (12 Dec 2026) the White Emissary's
  attack_reap1: [[0.27, 'swing_heavy_1', 0.9]], attack_reap2: [[0.27, 'swing_heavy_2', 0.9]], attack_pounce: [[0.36, 'power_throw', 0.6]], attack_scratch: [[0.2, 'swing_light_1', 0.9], [0.46, 'swing_light_2', 0.9], [0.76, 'swing_heavy_1', 0.7]], attack_laser: [[0.36, 'blaster_charge'], [0.44, 'blaster_shot']],      // (release 141)
  attack_volt: [[0.04, 'blaster_charge', 0.5]], attack_orbs: [[0.2, 'power_charge', 0.6]], attack_orb1: [[0.36, 'swing_light_1', 0.6]], attack_orb2: [[0.36, 'swing_light_2', 0.6]], attack_orb3: [[0.28, 'swing_heavy_1', 0.6]], attack_orb4: [[0.28, 'swing_heavy_2', 0.6]], attack_beam: [[0.14, 'blaster_shot']], attack_zap: [[0.14, 'blaster_shot', 0.8]],      // (the owner, 12 Dec 2026) Kairi's
  attack_draw: [[0.17, 'steel']], attack_sheathe: [],
  attack_cut1: [[0.185, 'steel']], attack_cut2: [[0.18, 'steel']], attack_cut3: [[0.19, 'steel']], attack_cut4: [[0.205, 'steel_heavy', 0.8]], attack_cut5: [[0.25, 'steel_heavy'], [0.29, 'hit_ground', 0.8]], attack_dash1: [[0.17, 'steel']], attack_dash2: [[0.15, 'steel']], attack_dash3: [[0.27, 'steel_heavy', 0.9]],      // (release 154) the samurai's own sword: standing, running,
  attack_leap1: [[0.34, 'steel_heavy']], attack_leap2: [[0.14, 'swing_heavy_1', 0.8], [0.46, 'steel_heavy']], attack_hop: [[0.1, 'swing_light_1', 0.4]], attack_poise: [[0.08, 'sheath']], attack_heavy: [[0.04, 'steel_heavy']], attack_omni: [[0.08, 'sheath'], [0.44, 'steel'], [1.03, 'steel'], [1.57, 'steel'], [2.21, 'steel'], [2.69, 'steel'], [3.29, 'steel_heavy', 0.9]],      // jumping, held
  '': [[0.38, 'palm']], power: [[0, 'power_charge'], [1.3, 'power_throw'], [1.3, 'power_fly']],
  cats: [[0, 'power_charge', 0.8], [0.74, 'power_throw'], [0.78, 'power_fly']],      // (release 135) Felis's
  court: [[0, 'power_charge', 0.8], [0.72, 'slam', 0.7], [0.75, 'power_throw', 0.7]],
  bloom: [[0, 'power_charge', 0.7], [0.72, 'power_fly', 0.6]],      // Yuna's: her angel leaves her
  swords: [[0, 'power_charge'], [0.66, 'steel_heavy'], [0.7, 'power_throw'], [1.78, 'slam'], [1.86, 'power_fly', 0.7], [2.383, 'steel']],      // (release 134) the samurai's: thrown, down, called, caught
};

export function createSound({ on }) {
  let ctx = null, out = null, buf = null, T = null; const last = {};
  const files = fetch(`${DIR}sounds.json?v=${V}`).then((r) => { if (!r.ok) throw new Error('sounds'); return r.json(); }).then((t) => { T = t; return fetch(`${DIR}sounds.flac?v=${V}`); }).then((r) => { if (!r.ok) throw new Error('sounds'); return r.arrayBuffer(); }).catch((err) => { console.error(err); return null; });
  // (14 Dec 2026) all of it made and unpacked behind the loading screen, silent: starting it took a good part of a second, in the middle of the first touch
  function prepare() { try { if (on() && !ctx) make(); } catch (err) { console.error(err); } }
  function make() {
      const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
      ctx = new A({ latencyHint: 'interactive' }); const c = ctx.createDynamicsCompressor(); c.threshold.value = -10; c.ratio.value = 6; c.attack.value = 0.002; c.release.value = 0.12; out = ctx.createGain(); out.gain.value = 2; out.connect(c); c.connect(ctx.destination);
      files.then((a) => a && new Promise((ok, no) => ctx.decodeAudioData(a, ok, no))).then((b) => { buf = b || null; }).catch((err) => console.error(err));
  }
  function wake() {
    if (!on()) return; if (!ctx) make(); if (!ctx) return;
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  }
  for (const ev of ['pointerdown', 'pointerup', 'keydown', 'touchend']) addEventListener(ev, wake, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend().catch(() => {}); else if (on()) ctx.resume().catch(() => {}); });
  // one of a family (thrust: thrust_1 and _2), never the same twice running
  function choose(n) { if (!T) return ''; if (T[n]) return n; let k = 0; while (T[`${n}_${k + 1}`]) k++; if (!k) return ''; let i = Math.floor(Math.random() * k); if (i === last[n] && k > 1) i = (i + 1) % k; last[n] = i; return `${n}_${i + 1}`; }
  // `late`: seconds from now its hit should land
  function play(name, { vol = 1, pan = 0, rate = 1, late = 0 } = {}) {
    if (!on()) return null;
    const n = choose(name); if (!n) return null;
    const [at, len, gain, hit] = T[n], wait = Math.max(0, late - hit / rate); if (window.__hear) window.__hear(n, vol * gain, pan, wait, rate);
    if (!ctx || !buf || ctx.state !== 'running') return null;
    const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf; s.playbackRate.value = rate; g.gain.value = vol * gain; s.connect(g);
    if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(out); } else g.connect(out);
    s.start(ctx.currentTime + wait, at, len);
    return { stop() { try { g.gain.setTargetAtTime(0, ctx.currentTime, 0.04); s.stop(ctx.currentTime + 0.25); } catch (_) { /* over already */ } } };
  }
  // (release 141) Kaede's laser: a soft, warm note, held as long as the beam
  function hum(vol, pan) {
    if (!on() || !ctx || ctx.state !== 'running') return null;
    const t = ctx.currentTime, g = ctx.createGain(), low = ctx.createBiquadFilter(), lfo = ctx.createOscillator(), deep = ctx.createGain(), all = [lfo]; low.type = 'lowpass'; low.frequency.value = 1500; g.gain.value = 0; g.gain.setTargetAtTime(0.02 * vol, t, 0.06); lfo.frequency.value = 9; deep.gain.value = 7; lfo.connect(deep);
    for (const [hz, k, kind] of [[330, 1, 'triangle'], [332.5, 0.8, 'triangle'], [660, 0.35, 'sine'], [990, 0.12, 'sine']]) { const o = ctx.createOscillator(), a = ctx.createGain(); o.type = kind; o.frequency.value = hz; a.gain.value = k; deep.connect(o.detune); o.connect(a); a.connect(low); all.push(o); }
    low.connect(g); if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(out); } else g.connect(out); for (const o of all) { o.start(t); o.stop(t + 7); }
    return { stop() { try { g.gain.setTargetAtTime(0, ctx.currentTime, 0.07); for (const o of all) o.stop(ctx.currentTime + 0.5); } catch (_) { /* over already */ } } };
  }
  // where somebody is heard from: [how loud, how far left or right], or nothing
  let ear = { x: 0, y: 0, yaw: 0 };
  function from(x, y) { const dx = x - ear.x, dy = y - ear.y, d = Math.hypot(dx, dy); if (d > 18) return null; const r = dx * Math.cos(ear.yaw) - dy * Math.sin(ear.yaw); return { vol: 1 / (1 + d * 0.22), pan: Math.max(-0.7, Math.min(0.7, r / 8)) }; }
  const vary = () => 0.95 + Math.random() * 0.1, AHEAD = 0.12;
  // after a character's own move has been worked out: what it can be heard doing
  function person(p, own) {
    const e = p.e, s = p.snd || (p.snd = { m: e.move, t: -1, once: '' }), w = own ? { vol: 1, pan: 0 } : from(e.x, e.y), was = s.m; s.m = e.move;
    const ground = bd(e.x, e.y) < -0.5 || paved(e.x, e.y) || BASES.some((b) => Math.hypot(e.x - b.x, e.y - b.y) < b.r) ? 'rock' : 'grass', hear = (n, o = {}) => w && play(n, { pan: w.pan, ...o, vol: w.vol * (o.vol || 1) });
    if (e.move === 'jump' && was !== 'jump' && (!own || e.vz > 0)) hear('jump', { rate: vary() });
    if (was === 'jump' && e.move !== 'jump') hear(`land_${ground}`, { rate: vary() });
    const once = p.hit ? p.hit.mv : '', t = p.hit ? p.hit.t : -1;
    { const beam = ((once === 'attack_laser' && t > 0.62 && t < 5.62) || (once === 'attack_beam' && t > 0.16)) && on(); if (beam && !s.hum && w) s.hum = hum(w.vol, w.pan); else if (!beam && s.hum) { s.hum.stop(); s.hum = null; } }
    if (once !== s.once || t < s.t - 0.06) { s.t = -1; s.once = once; if (s.hold) { if (once !== 'attack_power' && s.holdT < 1.2) s.hold.stop(); s.hold = null; } }
    if (once) {
      for (const [at, n, vol] of USE[once === 'attack_power' ? (p.c.id === 'russguy' ? 'swords' : p.c.id === 'felis' ? 'cats' : p.c.id === 'yuna' || p.c.id === 'ray' ? 'bloom' : p.c.id === 'emissary' ? 'court' : 'power') : once === 'attack_palm' ? '' : once] || []) { const go = Math.max(0, at - AHEAD - (T ? (T[n] || T[n + '_1'] || [0, 0, 0, 0])[3] : 0)); if (t >= go && s.t < go) { const h = hear(n, { vol, rate: once === 'attack_power' ? 1 : vary(), late: Math.max(0, at - t) }); if (n === 'power_charge') s.hold = h; } }
      s.t = t; s.holdT = t; if (s.hold && (p.c.id === 'russguy' || p.c.id === 'felis' || p.c.id === 'yuna' || p.c.id === 'emissary' || p.c.id === 'ray') && t > (p.c.id === 'yuna' ? 0.72 : p.c.id === 'ray' ? 0.78 : 0.66)) { s.hold.stop(); s.hold = null; }
    }
  }
  return { prepare, play, person, from, listen(x, y, yaw) { ear = { x, y, yaw }; }, at(n, x, y, vol = 1) { const w = from(x, y); if (w) play(n, { vol: vol * Math.min(1, w.vol * 1.8), pan: w.pan }); }, changed() { if (!on()) { if (ctx) ctx.suspend().catch(() => {}); } else wake(); }, state: () => ({ ctx: ctx && ctx.state, loaded: !!buf }) };
}
