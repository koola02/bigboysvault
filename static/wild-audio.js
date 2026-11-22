// Wild Adventures: music and sound (release 15a; the owner, 22 Nov 2026: "very clean and nice music and sound effects
// for the entire game. music will be more intense when starting a fight ... each unique attack with a unique sound
// effect. make sure volume variety is perfect not too loud not too soft").
//
// Everything is made on the player's device with the Web Audio synthesiser: no recordings, nothing downloaded, nothing
// from any other game. Every tune is written here by rules (a scale, a chord pattern, a rhythm) and a seed, so each area
// has a tune of its own that is the same every visit:
//   town (calm, light shaker), route (bouncy), water (flowing, an echo), cave (dark, sparse, low toms), fire (driving),
//   indoor (soft, no drums); at night every tune is a little slower and darker.
//   A battle starts with a short build-up (a rising rush, a falling run of notes, a drum roll and a crash) and then the
//   battle tune: faster, minor, a driving bass and full drums; trainer battles faster still; Epic, Celestial and Divine
//   Pokémon get a slower, grander one. A jingle when it is won, caught, lost; another for a level, healing, evolving.
// Sounds: every move's sound comes from what the move is (its name, as the animations read it: a punch, a flame, a wave,
// a beam ...) and its own move DNA (pitch, length, colour), and the Pokémon's DNA moves it again (pitch and tone), so a
// move never sounds quite the same from two Pokémon; a hit thumps by its power, cracks on a critical hit, rings when it
// is super effective and is muffled when it isn't. Every kind has its own cry, worked out from its size and its kind DNA.
//
// The mix: three channels (music, sound effects, menu sounds) into a gentle compressor and then a limiter, so nothing can
// clip and soft sounds stay audible; the levels are set so music sits under the sound effects (checked by
// tests/browser/audio-levels.mjs). Settings on each device: Sound on or off, Music and Sound Effects volume. Nothing plays
// until the player first taps or presses a key (browsers require it), and it pauses while the page is hidden.
(function (root) {
  'use strict';

  // ---------------------------------------------------------------- settings
  const store = { get: (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (_) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, String(v)); } catch (_) {} } };
  const clampPct = (v, d) => { const n = Number(v); return Number.isFinite(n) ? Math.max(0, Math.min(100, Math.round(n))) : d; };
  const settings = {
    get on() { return store.get('wa-snd-on', 'on') !== 'off'; },
    set on(v) { store.set('wa-snd-on', v ? 'on' : 'off'); apply(); if (v) resumeArea(); },
    get music() { return clampPct(store.get('wa-snd-music', 60), 60); },
    set music(v) { store.set('wa-snd-music', clampPct(v, 60)); apply(); },
    get sfx() { return clampPct(store.get('wa-snd-sfx', 80), 80); },
    set sfx(v) { store.set('wa-snd-sfx', clampPct(v, 80)); apply(); },
  };
  // The channel levels (with the sliders at their defaults this is the balance the level test checks).
  const LEVEL = { master: 0.85, music: 0.36, sfx: 0.62, ui: 0.42 };
  // Each family of move sounds and each menu sound brought to the same loudness (measured by tests/browser/audio-levels.mjs:
  // moves at their loudest moment about -16 dB, menu sounds about -22 dB, taps softer, music under both).
  const KGAIN = {'drain': 6.53, 'goo': 2.99, 'rush': 6.46, 'wind': 12.74, 'boost': 5.75, 'slash': 7.24, 'charge': 6.76, 'water': 4.9, 'swish': 8.71, 'blow': 6.76, 'jab': 7.24, 'status': 4.84, 'pulse': 4.17, 'sparkle': 5.31, 'bite': 7.5, 'fire': 5.43, 'zap': 3.39, 'spin': 15.14, 'voice': 3.09, 'bubble': 6.84, 'rumble': 1.68, 'rustle': 10.84, 'beam': 3.43, 'psy': 2.04, 'ghost': 1.33, 'roar': 2.48, 'drill': 8.51, 'ice': 3.72, 'clang': 3.63, 'whip': 4.68, 'thunder': 3.2};
  const UGAIN = {'tap': 4.52, 'select': 3.85, 'back': 4.27, 'open': 4.17, 'close': 5.43, 'error': 4.57, 'coins': 5.01, 'throw': 5.62, 'shake': 5.96, 'pop': 2.88, 'faint': 3.94, 'stat-up': 5.82, 'stat-down': 5.82, 'brn': 2.24, 'psn': 4.37, 'tox': 4.37, 'par': 6.84, 'slp': 4.07, 'frz': 5.07, 'conf': 3.8, 'fizzle': 5.82, 'door': 12.45};
  const levelNode = (e, bus, g) => { const n = e.ac.createGain(); n.gain.value = g; n.connect(bus); return n; };
  const curve = (pct) => Math.pow(pct / 100, 1.5) * 1.3; // a slider at half sounds about half as loud

  // ---------------------------------------------------------------- seeds (the same tune and sound every time)
  function hash(s) { let h = 2166136261 >>> 0; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

  // ---------------------------------------------------------------- the engine (one per audio context)
  // Made for the live speakers, and again on a silent offline context by the level test, so both are the same mix.
  function makeEngine(ac) {
    const E = { ac };
    const out = ac.createGain(); out.gain.value = LEVEL.master;
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -20; comp.knee.value = 12; comp.ratio.value = 3; comp.attack.value = 0.006; comp.release.value = 0.22;
    const lim = ac.createDynamicsCompressor();
    lim.threshold.value = -2; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.06;
    // A soft ceiling at the very end: untouched below 70% of full scale, rounded off above it, never past 90%.
    const ceil = ac.createWaveShaper(), curve = new Float32Array(2049);
    for (let i = 0; i < curve.length; i++) { const x = (i / 1024) - 1, ax = Math.abs(x); curve[i] = Math.sign(x) * (ax <= 0.7 ? ax : 0.7 + 0.23 * Math.tanh((ax - 0.7) / 0.23)); }
    ceil.curve = curve; ceil.oversample = 'none';
    comp.connect(lim); lim.connect(out); out.connect(ceil); ceil.connect(ac.destination);
    const bus = (lvl) => { const g = ac.createGain(); g.gain.value = lvl; g.connect(comp); return g; };
    E.out = out;
    E.bus = { music: bus(LEVEL.music), sfx: bus(LEVEL.sfx), ui: bus(LEVEL.ui) };
    // A second of white noise, shared by every noisy sound.
    const nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), nd = nb.getChannelData(0), nr = rng(7);
    for (let i = 0; i < nd.length; i++) nd[i] = nr() * 2 - 1;
    E.noiseBuf = nb;
    // Narrow pulse waves (the bright retro lead).
    const pulse = (duty) => { const n = 32, re = new Float32Array(n), im = new Float32Array(n); for (let k = 1; k < n; k++) im[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty); return ac.createPeriodicWave(re, im); };
    E.waves = { pulse25: pulse(0.25), pulse12: pulse(0.125) };

    // A note: an oscillator with an envelope, optional pitch slide, vibrato and low-pass filter.
    E.tone = (dest, o) => {
      const t = Math.max(o.t ?? ac.currentTime, ac.currentTime), d = Math.max(0.02, o.d || 0.2), v = o.v ?? 0.2, a = o.a ?? 0.005;
      const osc = ac.createOscillator();
      if (E.waves[o.w]) osc.setPeriodicWave(E.waves[o.w]); else osc.type = o.w || 'sine';
      osc.frequency.setValueAtTime(o.f, t);
      if (o.f2) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.f2), t + d * (o.slide ?? 1));
      if (o.det) osc.detune.setValueAtTime(o.det, t);
      let lfo = null;
      if (o.vib) { lfo = ac.createOscillator(); lfo.frequency.value = o.vib; const lg = ac.createGain(); lg.gain.value = o.vibd || 18; lfo.connect(lg); lg.connect(osc.detune); lfo.start(t); lfo.stop(t + d + 0.1); }
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(v, t + a);
      if (o.sus != null) { g.gain.setTargetAtTime(v * o.sus, t + a, (o.dec || 0.08) / 3); g.gain.setValueAtTime(Math.max(0.0001, v * o.sus), t + d - (o.rel || 0.06)); g.gain.linearRampToValueAtTime(0.0001, t + d); }
      else g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      let node = osc;
      if (o.lp) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(o.lp, t); if (o.lp2) f.frequency.exponentialRampToValueAtTime(Math.max(40, o.lp2), t + d); f.Q.value = o.q || 0.8; osc.connect(f); node = f; }
      node.connect(g); g.connect(dest);
      osc.start(t); osc.stop(t + d + 0.05);
      return t + d;
    };
    // A burst of filtered noise: whooshes, hats, snares, crackle, splash, rumble.
    E.noise = (dest, o) => {
      const t = Math.max(o.t ?? ac.currentTime, ac.currentTime), d = Math.max(0.01, o.d || 0.2), v = o.v ?? 0.2, a = o.a ?? 0.003;
      const src = ac.createBufferSource(); src.buffer = E.noiseBuf; src.loop = true;
      if (o.rate) src.playbackRate.value = o.rate;
      const f = ac.createBiquadFilter(); f.type = o.type || 'bandpass'; f.frequency.setValueAtTime(o.f || 1200, t); if (o.f2) f.frequency.exponentialRampToValueAtTime(Math.max(30, o.f2), t + d); f.Q.value = o.q ?? 1;
      const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a);
      if (o.sus != null) { g.gain.setValueAtTime(v * o.sus, t + d * 0.6); g.gain.linearRampToValueAtTime(0.0001, t + d); } else g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      src.connect(f); f.connect(g); g.connect(dest);
      src.start(t, (o.off ?? 0) % 0.9); src.stop(t + d + 0.05);
      return t + d;
    };
    return E;
  }

  // ---------------------------------------------------------------- the live engine
  let E = null, unlocked = false, wantMusic = null, current = null, areaWant = null, ducked = 0;
  function engine() {
    if (E) return E;
    const AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return null;
    try { E = makeEngine(new AC({ latencyHint: 'interactive' })); } catch (_) { E = null; return null; }
    apply();
    return E;
  }
  function apply() {
    if (!E) return;
    const t = E.ac.currentTime, on = settings.on;
    E.out.gain.setTargetAtTime(on ? LEVEL.master : 0, t, 0.05);
    E.bus.music.gain.setTargetAtTime(LEVEL.music * curve(settings.music) * (ducked ? 0.3 : 1), t, 0.08);
    E.bus.sfx.gain.setTargetAtTime(LEVEL.sfx * curve(settings.sfx), t, 0.05);
    E.bus.ui.gain.setTargetAtTime(LEVEL.ui * curve(settings.sfx), t, 0.05);
  }
  // Browsers only allow sound after the player does something: the first tap or key starts it.
  function unlock() {
    if (unlocked) return;
    const e = engine(); if (!e) return;
    unlocked = true;
    if (e.ac.state === 'suspended') e.ac.resume().catch(() => {});
    if (wantMusic) { const w = wantMusic; wantMusic = null; startSong(w.style, w.seed, w.opts); }
  }
  if (root.addEventListener) {
    for (const ev of ['pointerdown', 'keydown', 'touchend']) root.addEventListener(ev, unlock, { capture: true, passive: true });
    if (root.document) root.document.addEventListener('visibilitychange', () => { if (!E || !unlocked) return; if (root.document.hidden) E.ac.suspend().catch(() => {}); else E.ac.resume().catch(() => {}); });
  }
  const ready = () => { const e = engine(); return e && unlocked && settings.on ? e : null; };

  // ---------------------------------------------------------------- music: writing a tune
  const SCALES = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], lydian: [0, 2, 4, 6, 7, 9, 11], phrygian: [0, 1, 3, 5, 7, 8, 10], harmonic: [0, 2, 3, 5, 7, 8, 11], mixolydian: [0, 2, 4, 5, 7, 9, 10] };
  const STYLES = {
    town: { trim: 0.98, bpm: 96, scale: 'major', prog: [0, 5, 3, 4], progB: [3, 4, 2, 5], lead: 'triangle', leadV: 0.2, arp: 'eighth', arpW: 'sine', bass: 'walk', drums: 'shaker', swing: 0.12, density: 0.55, legato: 0.9 },
    route: { trim: 1.17, bpm: 120, scale: 'major', prog: [0, 3, 4, 3], progB: [5, 3, 1, 4], lead: 'pulse25', leadV: 0.13, leadLp: 3600, arp: 'eighth', arpW: 'triangle', bass: 'bounce', drums: 'light', density: 0.65, legato: 0.8 },
    water: { trim: 0.79, bpm: 100, scale: 'lydian', prog: [0, 1, 3, 0], progB: [5, 3, 1, 4], lead: 'sine', vib: 5, leadV: 0.22, arp: 'sixteenth', arpW: 'triangle', bass: 'long', drums: 'soft', echo: 0.3, density: 0.5, legato: 0.95 },
    cave: { trim: 0.73, bpm: 84, scale: 'phrygian', prog: [0, 5, 6, 0], progB: [3, 5, 6, 4], lead: 'triangle', leadV: 0.2, oct: -1, arp: 'pad', bass: 'drone', drums: 'toms', echo: 0.35, density: 0.35, legato: 0.95, dark: 1 },
    fire: { trim: 1.13, bpm: 112, scale: 'dorian', prog: [0, 6, 5, 6], progB: [3, 4, 6, 0], lead: 'sawtooth', leadLp: 2200, leadV: 0.12, arp: 'eighth', arpW: 'square', arpLp: 1600, bass: 'pump', drums: 'rock', density: 0.6, legato: 0.75 },
    indoor: { trim: 0.8, bpm: 88, scale: 'major', prog: [0, 3, 0, 4], progB: [5, 3, 1, 4], lead: 'sine', leadV: 0.2, arp: 'pad', bass: 'long', drums: 'none', density: 0.45, legato: 0.95 },
    battle: { trim: 1.82, bpm: 150, scale: 'minor', prog: [0, 5, 2, 6], progB: [3, 6, 0, 4], lead: 'sawtooth', leadLp: 3200, leadV: 0.12, counter: 'pulse25', arp: 'stab', bass: 'drive', drums: 'battle', density: 0.75, legato: 0.7, battle: 1 },
    trainer: { trim: 1.7, bpm: 162, scale: 'harmonic', prog: [0, 3, 4, 0], progB: [5, 3, 6, 4], lead: 'square', leadLp: 2800, leadV: 0.11, counter: 'sawtooth', arp: 'stab', bass: 'drive', drums: 'battle', density: 0.8, legato: 0.65, battle: 1 },
    legend: { trim: 1.43, bpm: 132, scale: 'harmonic', prog: [0, 5, 3, 4], progB: [1, 4, 0, 5], lead: 'sawtooth', leadLp: 2400, leadV: 0.12, counter: 'triangle', arp: 'pad', bass: 'drive', drums: 'epic', echo: 0.25, density: 0.6, legato: 0.85, battle: 1 },
  };
  // Sixteen bars: A A' B A'', one chord a bar, sixteen steps a bar; the melody is a motif of its own, repeated and varied.
  function compose(styleName, seed) {
    const st = STYLES[styleName] || STYLES.route, r = rng(seed), S = SCALES[st.scale];
    const root = 55 + (seed % 9); // G3 .. D#4
    const deg = (d, oct = 0) => { const n = S.length, o = Math.floor(d / n); return root + 12 * (oct + o) + S[((d % n) + n) % n]; };
    const bars = [...st.prog, ...st.prog, ...st.progB, ...st.prog];
    const motif = () => {
      const strong = [0, 4, 8, 12], weak = [2, 6, 10, 14], off = [1, 3, 5, 7, 9, 11, 13, 15];
      const on = new Set([0]);
      for (const s of strong) if (r() < 0.55 + st.density * 0.4) on.add(s);
      for (const s of weak) if (r() < st.density * 0.75) on.add(s);
      for (const s of off) if (r() < st.density * 0.18) on.add(s);
      const steps = [...on].sort((a, b) => a - b);
      return { steps, moves: steps.map(() => [-2, -1, -1, 1, 1, 2, 0, 3, -3][Math.floor(r() * 9)]) };
    };
    const mA = motif(), mB = motif();
    const lead = [], bass = [], arp = [], counter = [];
    let prev = 4;
    bars.forEach((c, b) => {
      const sec = Math.floor(b / 4), m = sec === 2 ? mB : mA, base = b * 16, chord = [c, c + 2, c + 4];
      const nearChord = (x) => { let best = chord[0], bd = 99; for (const ct of chord) for (const o of [-7, 0, 7]) { const v = ct + o, dd = Math.abs(v - x); if (dd < bd && v >= -1 && v <= 11) { bd = dd; best = v; } } return best; };
      const cadence = b % 4 === 3;
      const steps = cadence ? [0, 8].filter((s) => m.steps.includes(s) || s === 0) : m.steps;
      steps.forEach((s, i) => {
        let mv = m.moves[i];
        if (sec === 1 && b % 4 >= 2 && i >= steps.length - 2) mv = -mv; // A': the end of each phrase turns the other way
        if (sec === 3 && b % 4 === 2 && i === steps.length - 1) mv += 1;
        let d = (s === 0 || s === 8 || cadence) ? nearChord(prev + (i ? mv : 0)) : Math.max(-1, Math.min(11, prev + mv));
        if (cadence && s === 8) d = nearChord(c);
        prev = d;
        const nxt = i + 1 < steps.length ? steps[i + 1] : 16, len = Math.min(cadence ? 8 : 6, nxt - s);
        lead.push({ step: base + s, len, midi: deg(d, 1 + (st.oct || 0)) });
      });
      // Bass.
      const R = deg(c, -1), F = deg(c + 4, -1), T = deg(c + 2, -1);
      const B = (s, m2, len) => bass.push({ step: base + s, len, midi: m2 });
      switch (st.bass) {
        case 'walk': B(0, R, 4); B(4, F, 4); B(8, R + 12, 4); B(12, T, 4); break;
        case 'bounce': B(0, R, 5); B(6, R, 2); B(8, F, 5); B(14, R + 12, 2); break;
        case 'long': B(0, R, 16); break;
        case 'drone': B(0, R - 12, 16); B(8, F - 12, 8); break;
        case 'pump': for (let s = 0; s < 16; s += 2) B(s, s % 4 ? R + 12 : R, 2); break;
        case 'drive': for (let s = 0; s < 16; s += 2) B(s, s % 8 === 6 ? R + 12 : s === 14 ? F : R, 2); break;
        default: B(0, R, 8); B(8, F, 8);
      }
      // Harmony.
      const tones = [deg(c, 0), deg(c + 2, 0), deg(c + 4, 0), deg(c, 1)];
      switch (st.arp) {
        case 'eighth': for (let s = 0; s < 16; s += 2) arp.push({ step: base + s, len: 2, midi: tones[(s / 2) % 4] }); break;
        case 'sixteenth': for (let s = 0; s < 16; s++) arp.push({ step: base + s, len: 1, midi: tones[[0, 1, 2, 3, 2, 1][s % 6]] + 12 }); break;
        case 'pad': arp.push({ step: base, len: 16, midi: tones[0], pad: 1 }, { step: base, len: 16, midi: tones[1], pad: 1 }, { step: base, len: 16, midi: tones[2], pad: 1 }); break;
        case 'stab': for (const s of [2, 6, 10, 14]) arp.push({ step: base + s, len: 1, midi: tones[1], stab: 1 }, { step: base + s, len: 1, midi: tones[2], stab: 1 }); break;
        default: break;
      }
      if (st.counter && b % 2 === 1) for (let s = 0; s < 16; s += 4) counter.push({ step: base + s, len: 3, midi: tones[(s / 4) % 3] + 12 });
    });
    return { st, lead, bass, arp, counter, steps: bars.length * 16 };
  }
  // Drum patterns, sixteen steps a bar.
  const DRUMS = {
    none: {}, shaker: { hat: [2, 6, 10, 14] }, light: { kick: [0, 8], snare: [4, 12], hat: [2, 6, 10, 14] }, soft: { kick: [0], hat: [4, 12] },
    toms: { tom: [0, 10] }, rock: { kick: [0, 3, 8, 11], snare: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14] },
    battle: { kick: [0, 7, 8, 11], snare: [4, 12], hat: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15] }, epic: { kick: [0, 8, 10], snare: [4, 12], tom: [14, 15], hat: [2, 6, 10, 14] },
  };

  // ---------------------------------------------------------------- music: playing it
  function playNote(e, dest, st, n, t, sd, part) {
    const d = n.len * sd;
    switch (part) {
      case 'lead': e.tone(dest, { t, d: d * st.legato, f: mtof(n.midi), w: st.lead, v: st.leadV, a: 0.012, sus: 0.7, dec: 0.12, rel: 0.05, lp: st.leadLp, vib: st.vib, vibd: 12 }); break;
      case 'counter': e.tone(dest, { t, d: d * 0.8, f: mtof(n.midi), w: st.counter, v: 0.05, a: 0.01, sus: 0.6, lp: 2200 }); break;
      case 'bass': e.tone(dest, { t, d: d * 0.92, f: mtof(n.midi), w: st.battle ? 'sawtooth' : 'triangle', v: st.battle ? 0.16 : 0.22, a: 0.006, sus: 0.75, lp: st.battle ? 900 : 1400 }); break;
      case 'arp':
        if (n.pad) { e.tone(dest, { t, d, f: mtof(n.midi), w: 'triangle', v: 0.045, a: 0.35, sus: 0.85, rel: 0.4, det: -6, lp: st.dark ? 900 : 1800 }); e.tone(dest, { t, d, f: mtof(n.midi), w: 'sine', v: 0.04, a: 0.35, sus: 0.85, rel: 0.4, det: 7 }); }
        else if (n.stab) e.tone(dest, { t, d: d * 0.6, f: mtof(n.midi), w: 'square', v: 0.045, a: 0.003, lp: 2600 });
        else e.tone(dest, { t, d: d * 0.9, f: mtof(n.midi), w: st.arpW, v: 0.06, a: 0.004, lp: st.arpLp });
        break;
      default: break;
    }
  }
  function playDrum(e, dest, kind, t, v = 1) {
    switch (kind) {
      case 'kick': e.tone(dest, { t, d: 0.16, f: 150, f2: 45, slide: 0.6, w: 'sine', v: 0.5 * v, a: 0.002 }); e.noise(dest, { t, d: 0.02, f: 2500, type: 'highpass', v: 0.06 * v }); break;
      case 'snare': e.noise(dest, { t, d: 0.13, f: 1800, q: 0.7, v: 0.22 * v }); e.tone(dest, { t, d: 0.08, f: 200, f2: 160, w: 'triangle', v: 0.1 * v }); break;
      case 'hat': e.noise(dest, { t, d: 0.035, f: 8000, type: 'highpass', v: 0.07 * v }); break;
      case 'tom': e.tone(dest, { t, d: 0.3, f: 110, f2: 68, w: 'sine', v: 0.32 * v, a: 0.003 }); break;
      case 'crash': e.noise(dest, { t, d: 1.2, f: 6000, type: 'highpass', v: 0.16 * v, a: 0.002 }); break;
      default: break;
    }
  }
  // A song running on an engine: notes are put in a little ahead of time (a look-ahead clock) and it loops forever.
  function makeSong(e, styleName, seed, opts = {}) {
    const song = compose(styleName, seed), st = song.st, S0 = {};
    const night = !!opts.night, bpm = st.bpm * (night ? 0.92 : 1), sd = 60 / bpm / 4;
    const g = e.ac.createGain(); g.gain.value = 0.0001; S0.trim = st.trim || 1;
    let dest = g;
    if (st.echo) { const dl = e.ac.createDelay(1); dl.delayTime.value = sd * 3; const fb = e.ac.createGain(); fb.gain.value = st.echo; const wet = e.ac.createGain(); wet.gain.value = 0.35; g.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(wet); wet.connect(e.bus.music); }
    if (night || st.dark) { const lp = e.ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = night ? 2400 : 3200; g.connect(lp); lp.connect(e.bus.music); } else g.connect(e.bus.music);
    const idx = { lead: 0, bass: 0, arp: 0, counter: 0 };
    const pat = DRUMS[st.drums] || {};
    const S = { name: styleName, seed, gain: g, trim: S0.trim, t0: opts.at ?? e.ac.currentTime + 0.05, step: 0, timer: 0, stopped: false, sd };
    const swing = (s) => (s % 4 === 2 ? (st.swing || 0) * sd : 0);
    const tick = () => {
      if (S.stopped) return;
      const ahead = e.ac.currentTime + 0.18;
      while (true) {
        const loop = Math.floor(S.step / song.steps), s = S.step % song.steps, t = S.t0 + S.step * sd + swing(s % 16);
        if (t > ahead) break;
        if (s === 0) for (const k of Object.keys(idx)) idx[k] = 0;
        for (const part of ['lead', 'bass', 'arp', 'counter']) {
          const list = song[part];
          while (idx[part] < list.length && list[idx[part]].step < s) idx[part]++;
          while (idx[part] < list.length && list[idx[part]].step === s) { playNote(e, dest, st, list[idx[part]], t, sd, part); idx[part]++; }
        }
        const bs = s % 16, bar = Math.floor(s / 16);
        for (const [kind, steps] of Object.entries(pat)) if (steps.includes(bs)) playDrum(e, dest, kind, t, kind === 'hat' && bs % 2 ? 0.6 : 1);
        if (st.battle && bar % 4 === 3 && bs >= 12) playDrum(e, dest, 'snare', t, 0.7); // a fill into each new phrase
        if (st.battle && s === 0 && loop > 0) playDrum(e, dest, 'crash', t, 0.6);
        S.step++;
      }
    };
    S.start = (fade = 0.8) => { const t = Math.max(e.ac.currentTime, S.t0 - 0.02); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(S.trim, t + fade); tick(); S.timer = setInterval(tick, 30); };
    S.stop = (fade = 0.8) => { if (S.stopped) return; S.stopped = true; clearInterval(S.timer); const t = e.ac.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), t); g.gain.exponentialRampToValueAtTime(0.0001, t + fade); setTimeout(() => { try { g.disconnect(); } catch (_) {} }, (fade + 0.3) * 1000); };
    return S;
  }
  function startSong(style, seed, opts = {}) {
    const e = engine(); if (!e) return;
    if (!unlocked || !settings.on) { wantMusic = { style, seed, opts }; return; }
    if (current && current.name === style && current.seed === seed && !current.stopped) return;
    if (current) current.stop(opts.fadeOut ?? 0.8);
    current = makeSong(e, style, seed, opts);
    current.start(opts.fadeIn ?? 0.9);
  }
  function stopMusic(fade = 0.6) { if (current) { current.stop(fade); current = null; } wantMusic = null; }

  // ---------------------------------------------------------------- where the player is: which tune
  const TOWNS = /village|cinderpeak|azureport|town|center|mart|house/;
  function placeStyle(p) {
    if (p.indoor) return 'indoor';
    const a = `${p.area || ''} ${p.map || ''}`;
    if (/cave|depths|obsidian|tunnel/.test(a) || p.dark) return 'cave';
    if (TOWNS.test(p.area || '')) return 'town';
    if (/lake|shore|bay|reef|seabreeze|moonlit|azure|beach|sea/.test(a)) return 'water';
    if (/ember|cinder|solstice|magma|lava|ash/.test(a)) return 'fire';
    return 'route';
  }
  function resumeArea() { if (areaWant && !inBattle) startSong(areaWant.style, areaWant.seed, { night: areaWant.night }); }
  let inBattle = false;

  // ---------------------------------------------------------------- jingles
  const JINGLES = {
    victory: { bpm: 150, w: 'square', notes: [[0, 2, 72], [2, 2, 76], [4, 2, 79], [6, 4, 84], [10, 2, 79], [12, 8, 84]], chord: [72, 76, 79], v: 0.12 },
    caught: { bpm: 170, w: 'pulse25', notes: [[0, 1, 76], [1, 1, 79], [2, 2, 84], [4, 1, 79], [5, 1, 84], [6, 6, 88]], chord: [76, 79, 84], v: 0.12 },
    level: { bpm: 180, w: 'pulse25', notes: [[0, 1, 72], [1, 1, 76], [2, 1, 79], [3, 4, 84], [7, 4, 88]], chord: [72, 76, 79], v: 0.12 },
    heal: { bpm: 120, w: 'sine', notes: [[0, 2, 72], [2, 2, 76], [4, 2, 79], [6, 2, 84], [8, 8, 88]], chord: [72, 79, 84], v: 0.18 },
    evolve: { bpm: 140, w: 'triangle', notes: [[0, 1, 67], [1, 1, 69], [2, 1, 71], [3, 1, 72], [4, 1, 74], [5, 1, 76], [6, 1, 78], [7, 8, 79]], chord: [67, 71, 74, 79], v: 0.16 },
    lost: { bpm: 90, w: 'triangle', notes: [[0, 3, 67], [3, 3, 63], [6, 8, 60]], chord: [60, 63, 67], v: 0.16 },
    item: { bpm: 200, w: 'sine', notes: [[0, 1, 84], [1, 4, 91]], v: 0.14 },
  };
  function playJingle(e, name, t0) {
    const J = JINGLES[name]; if (!J) return 0;
    const sd = 60 / J.bpm / 4, t = t0 ?? e.ac.currentTime + 0.03;
    let end = t;
    for (const [s, len, m] of J.notes) end = Math.max(end, e.tone(e.bus.ui, { t: t + s * sd, d: len * sd * 0.95 + 0.05, f: mtof(m), w: J.w, v: J.v, a: 0.005, sus: 0.6, lp: 4200 }));
    if (J.chord) { const last = J.notes[J.notes.length - 1], tt = t + last[0] * sd; for (const m of J.chord) e.tone(e.bus.ui, { t: tt, d: last[1] * sd + 0.4, f: mtof(m - 12), w: 'triangle', v: 0.06, a: 0.01, sus: 0.7, rel: 0.3 }); }
    for (let i = 0; i < 3 && (name === 'heal' || name === 'evolve' || name === 'caught'); i++) e.tone(e.bus.ui, { t: end - 0.3 + i * 0.08, d: 0.4, f: mtof(96 + i * 4), w: 'sine', v: 0.04 });
    return end - t;
  }
  function jingle(name) {
    const e = ready(); if (!e) return;
    const len = playJingle(e, name);
    // The music steps back while a jingle plays.
    ducked++; apply(); setTimeout(() => { ducked = Math.max(0, ducked - 1); apply(); }, len * 1000 + 200);
  }

  // ---------------------------------------------------------------- the battle opening
  function stinger(e, t) {
    e.noise(e.bus.music, { t, d: 0.7, f: 300, f2: 5000, q: 1.2, v: 0.22, a: 0.5, sus: 1 });
    const run = [84, 81, 79, 76, 74, 72, 69, 67];
    run.forEach((m, i) => e.tone(e.bus.music, { t: t + 0.08 + i * 0.055, d: 0.09, f: mtof(m), w: 'square', v: 0.07, lp: 3000 }));
    for (let i = 0; i < 8; i++) playDrum(e, e.bus.music, 'snare', t + 0.36 + i * 0.045, 0.4 + i * 0.07);
    playDrum(e, e.bus.music, 'kick', t + 0.74, 1.2); playDrum(e, e.bus.music, 'crash', t + 0.74, 1);
    return 0.74;
  }

  // ---------------------------------------------------------------- move sounds
  // What a move is, as the animations read it (WAFX.meaning), grouped by how it sounds.
  const KIND = {
    fist: 'blow', chop: 'blow', kick: 'blow', head: 'blow', slam: 'blow', rush: 'rush', fang: 'bite', bone: 'blow', peck: 'jab', horn: 'jab', drill: 'drill',
    claw: 'slash', blade: 'slash', cross: 'slash', boomerang: 'spin', tail: 'swish', wing: 'swish', throw: 'swish',
    flame: 'fire', flare: 'fire', embers: 'fire', erupt: 'rumble', jet: 'water', wave: 'water', bubbles: 'bubble', mud: 'goo', sludge: 'goo', smog: 'goo',
    bolt: 'zap', skybolt: 'thunder', frost: 'ice', icicle: 'ice', storm: 'wind', gust: 'wind', vortex: 'wind', spore: 'rustle', leaves: 'rustle', petals: 'rustle', seeds: 'rustle', vine: 'whip', chain: 'whip',
    rocks: 'rumble', meteor: 'rumble', quake: 'rumble', psy: 'psy', shadow: 'ghost', dragon: 'roar', sound: 'voice', kiss: 'sparkle', stars: 'sparkle', moon: 'sparkle', aurora: 'sparkle',
    beam: 'beam', solar: 'beam', cannon: 'beam', blast: 'beam', pulse: 'pulse', orb: 'pulse', bomb: 'pulse', shot: 'jab', spikes: 'jab', charge: 'charge', metal: 'clang', gears: 'clang', drain: 'drain',
  };
  const TYPE_KIND = { fire: 'fire', water: 'water', electric: 'zap', grass: 'rustle', ice: 'ice', fighting: 'blow', poison: 'goo', ground: 'rumble', flying: 'wind', psychic: 'psy', bug: 'jab', rock: 'rumble', ghost: 'ghost', dragon: 'roar', dark: 'ghost', steel: 'clang', fairy: 'sparkle', normal: 'blow' };
  function soundKind(md) {
    const FX = root.WAFX, what = FX && FX.meaning ? FX.meaning(md) : '';
    if (KIND[what]) return KIND[what];
    if (md.cls === 'status') return md.target === 'self' ? 'boost' : 'status';
    const f = md.flags || {};
    if (f.sound) return 'voice';
    if (f.contact) return md.type === 'normal' || md.type === 'fighting' ? 'blow' : 'rush';
    return TYPE_KIND[md.type] || 'pulse';
  }
  // The genes that colour a sound: the move's own DNA, then the Pokémon's (pitch, length, tone).
  function voiceOf(o) {
    const FX = root.WAFX, md = o.moveData || {}, u = o.userMon || {};
    const mg = FX && FX.moveGenes && md.slug ? FX.moveGenes(md) : [128, 128, 128, 128, 128, 128, 128, 128];
    const g = FX && FX.genes ? FX.genes(u.dna, `${u.sp}:${u.id}`) : new Array(16).fill(128);
    const k = o.kind || {}, weight = k.weight || 300;
    const body = Math.max(0.6, Math.min(1.5, 1.45 - Math.log10(weight + 10) * 0.28)); // heavier kinds sound lower
    const pitch = body * Math.pow(2, ((mg[0] / 255) - 0.5) * 0.6 + ((g[1] / 255) - 0.5) * 0.25 + (u.gender === 'f' ? 0.06 : 0));
    const power = md.power || 40;
    return { md, mg, g, pitch, power, big: power >= 90, len: 0.22 + Math.min(0.55, power / 220) * (0.85 + (mg[1] / 255) * 0.3), bright: 0.7 + (g[7] / 255) * 0.6, r: rng(hash(`${u.dna || u.sp || ''}:${md.slug || ''}`)) };
  }
  function moveSound(e, o, t0) {
    const V = voiceOf(o), kind = soundKind(V.md), out = levelNode(e, e.bus.sfx, KGAIN[kind] || 5), t = t0 ?? e.ac.currentTime + 0.01, P = V.pitch, L = V.len, B = V.bright, r = V.r;
    const whoosh = (tt, d, f1, f2, v) => e.noise(out, { t: tt, d, f: f1 * B, f2: f2 * B, q: 1.4, v, a: d * 0.5, sus: 1 });
    // Its own opening note (move DNA: pitch, length, wave, loudness), so no two moves start alike.
    const mg = V.mg;
    e.tone(out, { t, d: 0.04 + (mg[4] / 255) * 0.08, f: (260 + mg[5] * 7) * Math.min(1.4, P), f2: (260 + mg[5] * 7) * Math.min(1.4, P) * (mg[6] % 2 ? 1.25 : 0.8), w: ['sine', 'triangle', 'square', 'pulse25'][mg[6] % 4], v: 0.025 + (mg[7] / 255) * 0.03, lp: 3200 });
    switch (kind) {
      case 'blow': case 'rush': whoosh(t, kind === 'rush' ? L * 0.9 : L * 0.6, 400 * P, 2200 * P, 0.22); break;
      case 'bite': whoosh(t, 0.18, 900 * P, 2600 * P, 0.16); e.tone(out, { t: t + 0.16, d: 0.06, f: 1400 * P, f2: 700 * P, w: 'square', v: 0.06 }); break;
      case 'jab': for (let i = 0; i < 2 + (V.mg[2] % 2); i++) e.noise(out, { t: t + i * 0.09, d: 0.06, f: 3200 * P, type: 'highpass', v: 0.12 }); break;
      case 'drill': e.tone(out, { t, d: L, f: 180 * P, f2: 360 * P, w: 'sawtooth', v: 0.06, lp: 2000, vib: 30, vibd: 60 }); whoosh(t, L, 800, 3000, 0.1); break;
      case 'slash': e.noise(out, { t, d: 0.22, f: 2600 * P, f2: 7000 * P, q: 2, v: 0.2 }); e.tone(out, { t: t + 0.04, d: 0.25, f: 2200 * P * B, w: 'sine', v: 0.05, f2: 2000 * P }); break;
      case 'swish': whoosh(t, L * 0.7, 600 * P, 1800 * P, 0.16); break;
      case 'spin': for (let i = 0; i < 4; i++) whoosh(t + i * 0.13, 0.14, 700 * P, 1600 * P, 0.1); break;
      case 'whip': whoosh(t, 0.25, 500 * P, 3000 * P, 0.12); e.noise(out, { t: t + 0.24, d: 0.05, f: 5000, type: 'highpass', v: 0.2 }); break;
      case 'fire': e.noise(out, { t, d: L + 0.2, f: 700 * P, f2: 400 * P, type: 'lowpass', v: 0.22, a: 0.06, sus: 0.9 }); for (let i = 0; i < 10; i++) e.noise(out, { t: t + r() * (L + 0.2), d: 0.02, f: 3000 + r() * 3000, type: 'highpass', v: 0.08 + r() * 0.06 }); break;
      case 'water': e.noise(out, { t, d: L + 0.15, f: 900 * P, f2: 500 * P, q: 0.8, v: 0.16, a: 0.04, sus: 0.9 }); for (let i = 0; i < 6; i++) e.tone(out, { t: t + r() * L, d: 0.08, f: (500 + r() * 700) * P, f2: (900 + r() * 900) * P, w: 'sine', v: 0.06 }); break;
      case 'bubble': for (let i = 0; i < 8; i++) e.tone(out, { t: t + i * (L / 8) + r() * 0.02, d: 0.07, f: (400 + r() * 500) * P, f2: (800 + r() * 800) * P, w: 'sine', v: 0.08 }); break;
      case 'goo': for (let i = 0; i < 4; i++) e.tone(out, { t: t + i * 0.1, d: 0.14, f: (180 + r() * 80) * P, f2: (90 + r() * 40) * P, w: 'sine', v: 0.14 }); e.noise(out, { t, d: L, f: 400 * P, type: 'lowpass', v: 0.08, a: 0.05, sus: 0.8 }); break;
      case 'zap': { const n = 5 + (V.mg[3] % 4); for (let i = 0; i < n; i++) e.tone(out, { t: t + i * (L / n), d: L / n, f: (300 + r() * 1400) * P, w: 'square', v: 0.07, lp: 4000 }); e.noise(out, { t, d: L, f: 5000, type: 'highpass', v: 0.06, sus: 0.8 }); break; }
      case 'thunder': e.noise(out, { t: t + 0.2, d: 0.06, f: 6000, type: 'highpass', v: 0.3 }); e.noise(out, { t: t + 0.22, d: 1.1, f: 300, f2: 90, type: 'lowpass', v: 0.3, a: 0.01 }); break;
      case 'ice': for (let i = 0; i < 5; i++) e.tone(out, { t: t + i * 0.06, d: 0.35, f: (1800 + r() * 1600) * P * B, w: 'sine', v: 0.05 }); e.noise(out, { t, d: L, f: 7000, type: 'highpass', v: 0.05, sus: 0.7 }); break;
      case 'wind': e.noise(out, { t, d: L + 0.3, f: 500 * P, f2: 1500 * P, q: 3, v: 0.14, a: 0.15, sus: 1 }); e.noise(out, { t: t + 0.1, d: L + 0.2, f: 1100 * P, f2: 600 * P, q: 4, v: 0.08, a: 0.1, sus: 1 }); break;
      case 'rustle': for (let i = 0; i < 7; i++) e.noise(out, { t: t + r() * L, d: 0.06, f: (2000 + r() * 2000), q: 2, v: 0.08 }); e.tone(out, { t, d: 0.2, f: 660 * P * B, w: 'triangle', v: 0.05 }); break;
      case 'rumble': e.noise(out, { t, d: L + 0.4, f: 220 * P, f2: 80, type: 'lowpass', v: 0.3, a: 0.05, sus: 0.9 }); e.tone(out, { t, d: L + 0.3, f: 70 * P, f2: 45, w: 'sine', v: 0.22 }); break;
      case 'psy': e.tone(out, { t, d: L + 0.2, f: 500 * P, w: 'sine', v: 0.1, vib: 7, vibd: 80, a: 0.08, sus: 0.8 }); e.tone(out, { t, d: L + 0.2, f: 507 * P * 1.5, w: 'sine', v: 0.06, vib: 5.5, vibd: 60, a: 0.08, sus: 0.8 }); break;
      case 'ghost': e.tone(out, { t, d: L + 0.3, f: 340 * P, f2: 170 * P, w: 'triangle', v: 0.12, vib: 4, vibd: 50, a: 0.12, sus: 0.8 }); e.tone(out, { t, d: L + 0.3, f: 345 * P, f2: 172 * P, w: 'sine', v: 0.08, det: 14, a: 0.12, sus: 0.8 }); break;
      case 'roar': e.tone(out, { t, d: L + 0.25, f: 120 * P, f2: 85 * P, w: 'sawtooth', v: 0.12, lp: 1100, vib: 18, vibd: 40, a: 0.05, sus: 0.9 }); e.noise(out, { t, d: L, f: 600, type: 'lowpass', v: 0.1, a: 0.05, sus: 0.8 }); break;
      case 'voice': e.tone(out, { t, d: L + 0.2, f: 300 * P, f2: 380 * P, w: 'sawtooth', v: 0.08, lp: 2400, vib: 6, vibd: 30, a: 0.03, sus: 0.85 }); e.tone(out, { t, d: L + 0.2, f: 450 * P, f2: 570 * P, w: 'square', v: 0.04, lp: 2000, a: 0.03, sus: 0.85 }); break;
      case 'sparkle': for (let i = 0; i < 6; i++) e.tone(out, { t: t + i * 0.07, d: 0.25, f: mtof(84 + [0, 4, 7, 12, 7, 16][i]) * Math.min(1.3, P), w: 'sine', v: 0.06 }); break;
      case 'beam': e.tone(out, { t, d: 0.3, f: 150 * P, f2: 600 * P, w: 'sawtooth', v: 0.06, lp: 1200, lp2: 4000 }); e.tone(out, { t: t + 0.28, d: L + 0.3, f: 600 * P, w: 'sawtooth', v: 0.08, lp: 3000, vib: 9, vibd: 25, sus: 0.9, a: 0.01 }); e.noise(out, { t: t + 0.28, d: L + 0.3, f: 2400, q: 0.6, v: 0.06, sus: 0.9 }); break;
      case 'pulse': e.tone(out, { t, d: 0.16, f: 220 * P, f2: 520 * P, w: 'triangle', v: 0.1 }); e.tone(out, { t: t + 0.14, d: L, f: 520 * P, f2: 300 * P, w: 'square', v: 0.05, lp: 2200 }); break;
      case 'charge': e.tone(out, { t, d: L + 0.3, f: 120 * P, f2: 900 * P, w: 'sawtooth', v: 0.07, lp: 900, lp2: 4000 }); break;
      case 'clang': e.tone(out, { t: t + 0.05, d: 0.5, f: 1300 * P, w: 'square', v: 0.05, lp: 3000 }); e.tone(out, { t: t + 0.05, d: 0.5, f: 1300 * P * 1.41, w: 'sine', v: 0.06 }); whoosh(t, 0.15, 500, 1800, 0.12); break;
      case 'drain': for (let i = 0; i < 5; i++) e.tone(out, { t: t + i * 0.07, d: 0.15, f: (900 - i * 120) * P, w: 'sine', v: 0.06 }); break;
      case 'boost': { const steps = 3 + (mg[2] % 3), iv = [3, 4, 5, 7][mg[3] % 4], w = ['triangle', 'sine', 'pulse25'][mg[1] % 3]; for (let i = 0; i < steps; i++) e.tone(out, { t: t + i * (0.05 + (mg[0] % 4) * 0.01), d: 0.18, f: mtof(64 + (mg[5] % 6) + i * iv) * Math.min(1.3, P), w, v: 0.08 }); break; }
      case 'status': e.tone(out, { t, d: 0.3 + (mg[2] / 255) * 0.25, f: (360 + mg[3]) * P, f2: (220 + mg[4] / 2) * P, w: mg[1] % 2 ? 'triangle' : 'sine', v: 0.09, vib: 4 + (mg[5] % 6), vibd: 30 + (mg[6] % 40) }); break;
      default: whoosh(t, L, 500 * P, 1500 * P, 0.14);
    }
    return kind;
  }
  // A hit landing: a thump sized by power, a crack on a critical hit, a ring when super effective, muffled when not.
  function hitSound(e, o, t0) {
    const md = o.moveData || {}, power = md.power || 40, eff = o.eff ?? 1, out = e.bus.sfx, t = t0 ?? e.ac.currentTime + 0.005;
    const weak = eff > 0 && eff < 1, size = Math.min(1.4, 0.6 + power / 140) * (o.crit ? 1.35 : 1) * (eff > 1 ? 1.12 : 1);
    e.tone(out, { t, d: 0.18 + size * 0.12, f: 170 - size * 30, f2: 42, slide: 0.7, w: 'sine', v: (weak ? 0.25 : 0.42) * size, a: 0.002 });
    e.noise(out, { t, d: 0.09 + size * 0.06, f: weak ? 700 : 1600, type: weak ? 'lowpass' : 'bandpass', q: 0.8, v: (weak ? 0.12 : 0.22) * size });
    if (o.crit) { e.noise(out, { t, d: 0.05, f: 6000, type: 'highpass', v: 0.28 }); e.tone(out, { t, d: 0.12, f: 1800, f2: 900, w: 'square', v: 0.06 }); }
    if (eff > 1) { for (const m of [88, 95]) e.tone(out, { t: t + 0.04, d: 0.45, f: mtof(m), w: 'sine', v: 0.07 }); }
    if (eff >= 4) e.tone(out, { t: t + 0.1, d: 0.5, f: mtof(100), w: 'sine', v: 0.05 });
    const ty = md.type;
    if (!weak && ty === 'fire') e.noise(out, { t: t + 0.02, d: 0.35, f: 3500, type: 'highpass', v: 0.07 });
    if (!weak && ty === 'water') e.noise(out, { t: t + 0.02, d: 0.3, f: 1200, f2: 500, v: 0.1 });
    if (!weak && ty === 'electric') e.tone(out, { t: t + 0.02, d: 0.2, f: 900, w: 'square', v: 0.04, vib: 40, vibd: 300, lp: 3500 });
  }
  // A kind's cry: two or three calls whose pitch, shape and roughness come from its size and its kind DNA; each
  // Pokémon's own DNA tilts it a little, so two of one kind are told apart.
  function cry(e, sp, kind, dna, t0) {
    const k = kind || {}, FX = root.WAFX;
    const kg = FX && FX.kindGenes ? FX.kindGenes(kind, sp).g : [128, 128, 128, 128, 128, 128, 128, 128];
    const g = FX && FX.genes ? FX.genes(dna, sp) : new Array(16).fill(128);
    const weight = k.weight || 300, body = Math.max(0.45, Math.min(1.8, 1.7 - Math.log10(weight + 10) * 0.38));
    const f0 = (180 + (kg[0] / 255) * 420) * body * Math.pow(2, ((g[2] / 255) - 0.5) * 0.2), out = e.bus.sfx, t = t0 ?? e.ac.currentTime + 0.02;
    const calls = 2 + (kg[1] % 2), w = ['sawtooth', 'square', 'triangle', 'pulse25'][kg[2] % 4], rough = kg[3] / 255;
    let tt = t;
    for (let i = 0; i < calls; i++) {
      const d = 0.12 + (kg[4 + (i % 3)] / 255) * 0.22, up = ((kg[5 + (i % 2)] / 255) - 0.4) * 1.2;
      const fa = f0 * (1 + i * 0.12 * (kg[7] % 2 ? 1 : -1)), fb = fa * Math.pow(2, up);
      e.tone(out, { t: tt, d, f: fa, f2: fb, w, v: 0.24, a: 0.02, sus: 0.8, rel: 0.05, lp: 1200 + body * 1600, vib: 8 + rough * 20, vibd: 20 + rough * 60 });
      e.noise(out, { t: tt, d: d * 0.8, f: fa * 3, q: 3, v: 0.06 + rough * 0.1, sus: 0.7 });
      tt += d * 0.85;
    }
    return tt - t;
  }
  // Menu and world sounds.
  function uiSound(e, name, t0) {
    const out = levelNode(e, e.bus.ui, UGAIN[name] || 5), t = t0 ?? e.ac.currentTime + 0.005;
    switch (name) {
      case 'tap': e.tone(out, { t, d: 0.05, f: 1320, w: 'sine', v: 0.09 }); break;
      case 'select': e.tone(out, { t, d: 0.06, f: 990, w: 'triangle', v: 0.1 }); e.tone(out, { t: t + 0.05, d: 0.08, f: 1480, w: 'triangle', v: 0.1 }); break;
      case 'back': e.tone(out, { t, d: 0.06, f: 1180, w: 'triangle', v: 0.09 }); e.tone(out, { t: t + 0.05, d: 0.08, f: 790, w: 'triangle', v: 0.09 }); break;
      case 'open': e.noise(out, { t, d: 0.16, f: 800, f2: 2600, q: 1.2, v: 0.1, a: 0.08, sus: 1 }); e.tone(out, { t: t + 0.08, d: 0.1, f: 1320, w: 'sine', v: 0.06 }); break;
      case 'close': e.noise(out, { t, d: 0.16, f: 2600, f2: 800, q: 1.2, v: 0.1, a: 0.08, sus: 1 }); break;
      case 'error': e.tone(out, { t, d: 0.18, f: 160, w: 'square', v: 0.06, lp: 900 }); e.tone(out, { t: t + 0.12, d: 0.18, f: 130, w: 'square', v: 0.06, lp: 900 }); break;
      case 'coins': e.tone(out, { t, d: 0.12, f: 1976, w: 'square', v: 0.05, lp: 5000 }); e.tone(out, { t: t + 0.07, d: 0.3, f: 2637, w: 'square', v: 0.05, lp: 5000 }); break;
      case 'throw': e.noise(out, { t, d: 0.45, f: 500, f2: 2500, q: 1.5, v: 0.14, a: 0.2, sus: 1 }); break;
      case 'shake': e.tone(out, { t, d: 0.06, f: 520, w: 'square', v: 0.06, lp: 1600 }); e.tone(out, { t: t + 0.12, d: 0.06, f: 470, w: 'square', v: 0.06, lp: 1600 }); e.noise(out, { t, d: 0.2, f: 900, v: 0.04 }); break;
      case 'pop': e.tone(out, { t, d: 0.12, f: 320, f2: 900, w: 'sine', v: 0.16 }); e.noise(out, { t, d: 0.1, f: 3000, type: 'highpass', v: 0.1 }); break;
      case 'door': e.noise(out, { t, d: 0.25, f: 1200, f2: 400, q: 1, v: 0.12, a: 0.02 }); break;
      case 'faint': for (let i = 0; i < 3; i++) e.tone(out, { t: t + i * 0.12, d: 0.16, f: mtof(67 - i * 4), w: 'triangle', v: 0.09 }); break;
      case 'stat-up': for (let i = 0; i < 4; i++) e.tone(out, { t: t + i * 0.06, d: 0.14, f: mtof(72 + i * 4), w: 'triangle', v: 0.07 }); break;
      case 'stat-down': for (let i = 0; i < 4; i++) e.tone(out, { t: t + i * 0.06, d: 0.14, f: mtof(84 - i * 4), w: 'triangle', v: 0.07 }); break;
      case 'brn': e.noise(out, { t, d: 0.5, f: 3000, type: 'highpass', v: 0.08, sus: 0.7 }); break;
      case 'psn': case 'tox': for (let i = 0; i < 4; i++) e.tone(out, { t: t + i * 0.08, d: 0.1, f: 300 + i * 60, f2: 200, w: 'sine', v: 0.08 }); break;
      case 'par': for (let i = 0; i < 6; i++) e.tone(out, { t: t + i * 0.04, d: 0.04, f: 600 + (i % 2) * 900, w: 'square', v: 0.05, lp: 3500 }); break;
      case 'slp': for (let i = 0; i < 3; i++) e.tone(out, { t: t + i * 0.18, d: 0.2, f: mtof(76 - i * 3), w: 'sine', v: 0.07 }); break;
      case 'frz': for (let i = 0; i < 4; i++) e.tone(out, { t: t + i * 0.05, d: 0.3, f: 2400 + i * 300, w: 'sine', v: 0.04 }); break;
      case 'conf': e.tone(out, { t, d: 0.45, f: 500, w: 'sine', v: 0.08, vib: 9, vibd: 120 }); break;
      case 'fizzle': e.tone(out, { t, d: 0.2, f: 240, f2: 120, w: 'triangle', v: 0.08 }); e.noise(out, { t, d: 0.18, f: 600, type: 'lowpass', v: 0.06 }); break;
      default: break;
    }
  }

  // ---------------------------------------------------------------- the public face
  const api = {
    settings, unlock,
    get playing() { return current ? current.name : ''; },
    // Where the player is (any time the area changes): its own tune, crossfaded; held back during a battle.
    place(p) {
      const style = placeStyle(p || {}), seed = hash(`${p.region || ''}:${p.area || p.map || ''}`), night = !!p.night && style !== 'indoor';
      areaWant = { style, seed, night };
      if (!inBattle) startSong(style, seed, { night });
    },
    // A battle starts: the build-up, then the battle tune on the beat after it.
    battle(kind = 'wild') {
      inBattle = true;
      const e = engine(); if (!e) return;
      const style = kind === 'trainer' ? 'trainer' : kind === 'legend' ? 'legend' : 'battle', seed = hash(`battle:${kind}`);
      if (!unlocked || !settings.on) { wantMusic = { style, seed, opts: {} }; return; }
      if (current) current.stop(0.25);
      const t = e.ac.currentTime + 0.05, len = stinger(e, t);
      current = makeSong(e, style, seed, { at: t + len });
      current.start(0.05);
    },
    // A battle is over: a jingle for how it ended, then the area's own tune again.
    endBattle(result) {
      inBattle = false;
      const name = result === 'caught' ? 'caught' : result === 'won' ? 'victory' : result === 'lost' ? 'lost' : '';
      const e = ready();
      if (current) current.stop(name ? 0.3 : 0.8);
      current = null;
      let wait = 0;
      if (e && name) wait = playJingle(e, name) + 0.3;
      setTimeout(resumeArea, wait * 1000);
    },
    jingle,
    move(o) { const e = ready(); if (e && o && o.moveData) moveSound(e, o); },
    hit(o) { const e = ready(); if (e && o) hitSound(e, o); },
    cry(mon, kind) { const e = ready(); if (e && mon) cry(e, mon.sp, kind, mon.dna); },
    ui(name) { const e = ready(); if (e) uiSound(e, name); },
    status(ail) { const e = ready(); if (e) uiSound(e, ail); },
    stat(up) { const e = ready(); if (e) uiSound(e, up ? 'stat-up' : 'stat-down'); },
    stop: stopMusic,
    // For the level test: renders a piece on a silent offline context with the same mix and the default sliders, and
    // says how loud it is (peak and average, in decibels below full scale).
    async measure(what, secs = 4) {
      const OAC = root.OfflineAudioContext || root.webkitOfflineAudioContext; if (!OAC) return null;
      const sr = 44100, ac = new OAC(2, Math.ceil(sr * secs), sr), e2 = makeEngine(ac);
      e2.bus.music.gain.value = LEVEL.music * curve(60); e2.bus.sfx.gain.value = LEVEL.sfx * curve(80); e2.bus.ui.gain.value = LEVEL.ui * curve(80);
      const [kind, name, extra] = what;
      if (kind === 'music') renderSong(e2, makeSong(e2, name, hash(`level:${name}`), { night: !!extra }), secs);
      else if (kind === 'stinger') stinger(e2, 0.05);
      else if (kind === 'jingle') playJingle(e2, name, 0.05);
      else if (kind === 'ui') uiSound(e2, name, 0.05);
      else if (kind === 'move') moveSound(e2, extra, 0.05);
      else if (kind === 'hit') hitSound(e2, extra, 0.05);
      else if (kind === 'cry') cry(e2, name, extra && extra.kind, extra && extra.dna, 0.05);
      const buf = await ac.startRendering();
      let peak = 0, sum = 0, n = 0, zc = 0, last = 0, loud = 0;
      { const a = buf.getChannelData(0), b = buf.numberOfChannels > 1 ? buf.getChannelData(1) : a, w = Math.round(sr * 0.05); for (let s = 0; s + w <= a.length; s += w) { let q = 0; for (let i = s; i < s + w; i++) { const m = (a[i] + b[i]) / 2; q += m * m; } loud = Math.max(loud, q / w); } }
      for (let c = 0; c < buf.numberOfChannels; c++) { const d = buf.getChannelData(c); for (let i = 0; i < d.length; i++) { const v = Math.abs(d[i]); if (v > peak) peak = v; if (v > 0.0005) { sum += v * v; n++; if (c === 0) last = i; } if (c === 0 && i && (d[i] >= 0) !== (d[i - 1] >= 0) && v > 0.0005) zc++; } }
      const db = (x) => (x > 0 ? 20 * Math.log10(x) : -120);
      // Peak and average loudness, how much of the time it is heard, how long it lasts and how bright it is.
      return { peak: db(peak), rms: db(Math.sqrt(sum / Math.max(1, n))), loud: db(Math.sqrt(loud)), heard: n / (buf.length * buf.numberOfChannels), secs: last / sr, bright: zc / Math.max(1, n / buf.numberOfChannels) };
    },
    kinds: () => Object.keys(KIND).map((k) => KIND[k]).filter((v, i, a) => a.indexOf(v) === i),
    kindOf: (md) => soundKind(md),
    styles: () => Object.keys(STYLES),
    jingles: () => Object.keys(JINGLES),
  };
  // For the level test: every note of a song from the start to `secs`, scheduled at once on an offline context.
  function renderSong(e, S, secs) {
    // An offline context's clock stands at 0 until it renders, so every note up to `secs` is put in at once.
    S.gain.gain.value = S.trim;
    const song = compose(S.name, S.seed), st = song.st, sd = S.sd, pat = DRUMS[st.drums] || {};
    const dest = S.gain;
    for (let s = 0; 0.05 + s * sd < secs; s++) {
      const t = 0.05 + s * sd, ss = s % song.steps;
      for (const part of ['lead', 'bass', 'arp', 'counter']) for (const n of song[part]) if (n.step === ss) playNote(e, dest, st, n, t, sd, part);
      const bs = ss % 16;
      for (const [kind, steps] of Object.entries(pat)) if (steps.includes(bs)) playDrum(e, dest, kind, t, kind === 'hat' && bs % 2 ? 0.6 : 1);
    }
  }
  root.WAAUDIO = api;
})(typeof window !== 'undefined' ? window : globalThis);
