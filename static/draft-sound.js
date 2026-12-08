// The Draft Game's sounds (release 118): anime and only subtle, made by Claude (GPTcode/sounds_claude/make.py puts them all into one file). Every one goes with a
// movement: a swing as the blade goes by, a shot as the gun flashes, a landing. Walking and running are silent (the owner's choice).
// The other players are heard too, quieter the further off. Nothing sounds before the first touch (browsers forbid it), or with
// Sound off in the menu's Options.
import { bd } from '/static/draft-rocky.js?v=5';
const DIR = '/static/draft-sound/', V = 1;
// what is heard in each weapon's attack: [seconds into the move, sound, loudness]; a sound's own hit lands on that moment
const SWORD = 0.40, STAB = 0.42, CHOP = 0.62, G = 0.45, L = 0.5;
const USE = {
  katana: [[SWORD, 'swing_light_1']], longsword: [[SWORD, 'swing_light_2']], rapier: [[STAB, 'swing_light_3']], dagger: [[STAB, 'swing_light_4']], spear: [[STAB, 'thrust']],
  greatsword: [[CHOP, 'swing_heavy_1']], scythe: [[CHOP, 'swing_heavy_2']], battle_axe: [[CHOP, 'swing_heavy_1'], [0.68, 'hit_ground']], war_hammer: [[CHOP, 'swing_heavy_2'], [0.68, 'hit_ground']], mace: [[SWORD, 'swing_club']], spiked_club: [[SWORD, 'swing_club']], flail: [[0.46, 'flail']],
  recurve_bow: [[0.95, 'bow_draw'], [1.2, 'bow_release']], magical_bow: [[0.95, 'bow_draw'], [1.2, 'bow_release']], light_crossbow: [[L, 'crossbow']], heavy_crossbow: [[L, 'crossbow']], repeating_crossbow: [[L, 'crossbow']],
  pistol: [[G, 'shot_pistol']], revolver: [[G, 'shot_revolver']], smg: [G, 0.617, 0.783, 0.95].map((t) => [t, 'shot_smg']), rifle: [L, 0.708, 0.917].map((t) => [t, 'shot_rifle']), shotgun: [[L, 'shot_shotgun'], [1.02, 'shotgun_pump']], sniper: [[L, 'shot_sniper']], flintlock: [[G, 'shot_flintlock']], blaster: [[0.33, 'blaster_charge'], [G, 'blaster_shot']],
  attack_draw: [[0.15, 'swing_light_3']], attack_sheathe: [],
  attack_cut1: [[0.12, 'swing_light_1']], attack_cut2: [[0.1, 'swing_light_2']], attack_cut3: [[0.26, 'swing_light_4']],      // (release 125) Russ Guy1's own sword
  '': [[0.38, 'palm']], power: [[0, 'power_charge'], [1.3, 'power_throw'], [1.3, 'power_fly']],
  cats: [[0, 'power_charge', 0.8], [0.74, 'power_throw'], [0.78, 'power_fly']],      // (release 135) Felis's
  swords: [[0, 'power_charge'], [0.68, 'swing_heavy_1'], [0.72, 'power_throw'], [1.96, 'hit_ground'], [2.3, 'power_fly', 0.7], [2.9, 'swing_light_3']],      // (release 134) the samurai's: thrown, down, called, caught
};

export function createSound({ on }) {
  let ctx = null, out = null, buf = null, T = null; const last = {};
  const files = fetch(`${DIR}sounds.json?v=${V}`).then((r) => { if (!r.ok) throw new Error('sounds'); return r.json(); }).then((t) => { T = t; return fetch(`${DIR}sounds.flac?v=${V}`); }).then((r) => { if (!r.ok) throw new Error('sounds'); return r.arrayBuffer(); }).catch((err) => { console.error(err); return null; });
  function wake() {
    if (!on()) return;
    if (!ctx) {
      const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
      ctx = new A({ latencyHint: 'interactive' }); const c = ctx.createDynamicsCompressor(); c.threshold.value = -10; c.ratio.value = 6; c.attack.value = 0.002; c.release.value = 0.12; out = ctx.createGain(); out.gain.value = 2; out.connect(c); c.connect(ctx.destination);
      files.then((a) => a && new Promise((ok, no) => ctx.decodeAudioData(a, ok, no))).then((b) => { buf = b || null; }).catch((err) => console.error(err));
    }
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
  // where somebody is heard from: [how loud, how far left or right], or nothing
  let ear = { x: 0, y: 0, yaw: 0 };
  function from(x, y) { const dx = x - ear.x, dy = y - ear.y, d = Math.hypot(dx, dy); if (d > 18) return null; const r = dx * Math.cos(ear.yaw) - dy * Math.sin(ear.yaw); return { vol: 1 / (1 + d * 0.22), pan: Math.max(-0.7, Math.min(0.7, r / 8)) }; }
  const vary = () => 0.95 + Math.random() * 0.1, AHEAD = 0.12;
  // after a character's own move has been worked out: what it can be heard doing
  function person(p, own) {
    const e = p.e, s = p.snd || (p.snd = { m: e.move, t: -1, once: '' }), w = own ? { vol: 1, pan: 0 } : from(e.x, e.y), was = s.m; s.m = e.move;
    const ground = bd(e.x, e.y) < -0.5 ? 'rock' : 'grass', hear = (n, o = {}) => w && play(n, { pan: w.pan, ...o, vol: w.vol * (o.vol || 1) });
    if (e.move === 'jump' && was !== 'jump' && (!own || e.vz > 0)) hear('jump', { rate: vary() });
    if (was === 'jump' && e.move !== 'jump') hear(`land_${ground}`, { rate: vary() });
    const once = p.hit ? p.hit.mv : '', t = p.hit ? p.hit.t : -1;
    if (once !== s.once || t < s.t - 0.2) { s.t = -1; s.once = once; if (s.hold) { if (once !== 'attack_power' && s.holdT < 1.2) s.hold.stop(); s.hold = null; } }
    if (once) {
      for (const [at, n, vol] of USE[once === 'attack_power' ? (p.c.id === 'russguy' ? 'swords' : p.c.id === 'felis' ? 'cats' : 'power') : once === 'attack_palm' ? '' : USE[once] ? once : e.weapon] || USE['']) { const go = Math.max(0, at - AHEAD - (n === 'bow_draw' ? 0.68 : T ? (T[n] || T[n + '_1'] || [0, 0, 0, 0])[3] : 0)); if (t >= go && s.t < go) { const h = hear(n, { vol, rate: once === 'attack_power' ? 1 : vary(), late: n === 'bow_draw' ? 0 : Math.max(0, at - t) }); if (n === 'power_charge') s.hold = h; } }
      s.t = t; s.holdT = t; if (s.hold && (p.c.id === 'russguy' || p.c.id === 'felis') && t > 0.66) { s.hold.stop(); s.hold = null; }
    }
  }
  return { play, person, from, listen(x, y, yaw) { ear = { x, y, yaw }; }, at(n, x, y, vol = 1) { const w = from(x, y); if (w) play(n, { vol: vol * Math.min(1, w.vol * 1.8), pan: w.pan }); }, changed() { if (!on()) { if (ctx) ctx.suspend().catch(() => {}); } else wake(); }, state: () => ({ ctx: ctx && ctx.state, loaded: !!buf }) };
}
