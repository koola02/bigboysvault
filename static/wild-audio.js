// Wild Adventures: music and sound (release 15a; the owner, 22 Nov 2026: "very clean and nice music and sound effects
// for the entire game. music will be more intense when starting a fight ... each unique attack with a unique sound
// effect. make sure volume variety is perfect not too loud not too soft").
//
// Everything is made on the player's device with the Web Audio synthesiser: no recordings, nothing downloaded, nothing
// from any other game. Every tune is written here by rules (a mode, chords, a form, a motif) and a seed, so each area
// has a tune of its own that is the same every visit (release 16c: each region its own key, instruments and motif):
//   town (calm), route (bouncy), water (flowing, more room), cave (dark, sparse), fire (driving), indoor (soft, no
//   drums); at night every tune is a little slower and darker. Moving to a new place, its tune comes in on the beat
//   and the two cross over for four seconds, once the player has been there three seconds.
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
  const LEVEL = { master: 0.85, music: 0.32, sfx: 0.62, ui: 0.42 };
  // Each family of move sounds and each menu sound brought to the same loudness (measured by tests/browser/audio-levels.mjs:
  // moves at their loudest moment about -16 dB, menu sounds about -22 dB, taps softer, music under both).
  const KGAIN = {'drain': 6.53, 'goo': 2.99, 'rush': 6.46, 'wind': 12.74, 'boost': 5.75, 'slash': 7.24, 'charge': 6.76, 'water': 4.9, 'swish': 8.71, 'blow': 6.76, 'jab': 7.24, 'status': 4.84, 'pulse': 4.17, 'sparkle': 5.31, 'bite': 7.5, 'fire': 5.43, 'zap': 3.39, 'spin': 15.14, 'voice': 3.09, 'bubble': 6.84, 'rumble': 1.68, 'rustle': 10.84, 'beam': 3.43, 'psy': 2.04, 'ghost': 1.33, 'roar': 2.48, 'drill': 8.51, 'ice': 3.72, 'clang': 3.63, 'whip': 4.68, 'thunder': 3.2};
  const UGAIN = {'tap': 4.52, 'select': 3.85, 'back': 4.27, 'open': 4.17, 'close': 5.43, 'error': 4.57, 'coins': 5.01, 'throw': 5.62, 'shake': 5.96, 'pop': 2.88, 'faint': 3.94, 'stat-up': 5.82, 'stat-down': 5.82, 'brn': 2.24, 'psn': 4.37, 'tox': 4.37, 'par': 6.84, 'slp': 4.07, 'frz': 5.07, 'conf': 3.8, 'fizzle': 5.82, 'door': 12.45};
  const levelNode = (e, bus, g) => { const n = e.ac.createGain(); n.gain.value = g; n.connect(bus); return n; };
  // Release 18e: every move family about 5 dB louder than before, ahead of the drive.
  const PUNCH = 1.75;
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
    // Release 18e (the owner: attack sounds "more unique and tailored for the attack dna, also make them punchier"):
    // four drive stages in front of the sound-effects channel, from a warm push to a hard crunch, made once and shared;
    // each move's DNA picks one. Saturation thickens a sound and lifts its body without lifting its peaks.
    E.drive = [1.4, 2.6, 4.5, 8].map((k) => {
      const ws = ac.createWaveShaper(), c = new Float32Array(1025), norm = Math.tanh(k);
      for (let i = 0; i < c.length; i++) { const x = (i / 512) - 1; c[i] = Math.tanh(k * x) / norm; }
      ws.curve = c; ws.oversample = 'none';
      const mk = ac.createGain(); mk.gain.value = 0.9 / Math.sqrt(k / 1.4);
      ws.connect(mk); mk.connect(E.bus.sfx);
      return ws;
    });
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
    // A bell or a struck bar (release 16c: the steel drum and the marimba): one sine bending another, the bend dying
    // away faster than the note.
    E.fm = (dest, o) => {
      const t = Math.max(o.t ?? ac.currentTime, ac.currentTime), d = Math.max(0.05, o.d || 0.5), v = o.v ?? 0.1;
      const car = ac.createOscillator(), mod = ac.createOscillator(), mg = ac.createGain(), g = ac.createGain();
      car.frequency.value = o.f; mod.frequency.value = o.f * (o.ratio || 2);
      mg.gain.setValueAtTime(o.f * (o.index ?? 2), t); mg.gain.exponentialRampToValueAtTime(Math.max(1, o.f * (o.index2 ?? 0.1)), t + (o.idx || d * 0.5));
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      mod.connect(mg); mg.connect(car.frequency); car.connect(g); g.connect(dest);
      car.start(t); mod.start(t); car.stop(t + d + 0.05); mod.stop(t + d + 0.05);
      return t + d;
    };
    // A place left or right (-1 .. 1) of any output, made once and shared.
    E.panTo = (dest, p) => {
      if (!p || !ac.createStereoPanner) return dest;
      const k = Math.round(p * 20), m = dest.__pans || (dest.__pans = new Map());
      if (!m.has(k)) { const n = ac.createStereoPanner(); n.pan.value = k / 20; n.connect(dest); m.set(k, n); }
      return m.get(k);
    };
    // The room the music plays in (release 16c, made lighter the same day: the owner heard static on a device that
    // couldn't keep up with a two-second stereo convolution): four echoes that feed back through a soft filter, at
    // lengths that don't line up, two to each side. A small fraction of the work, the same sense of a room.
    const vin = ac.createGain(), vlp = ac.createBiquadFilter(), vout = ac.createGain();
    vlp.type = 'lowpass'; vlp.frequency.value = 3200; vout.gain.value = 0.32;
    vin.connect(vlp);
    [[0.0297, -0.6], [0.0371, 0.6], [0.0411, -0.3], [0.0437, 0.3]].forEach(([len, pan], i) => {
      const dl = ac.createDelay(0.1), fb = ac.createGain(), damp = ac.createBiquadFilter();
      dl.delayTime.value = len * 1.7; fb.gain.value = 0.78 - i * 0.02; damp.type = 'lowpass'; damp.frequency.value = 2600;
      vlp.connect(dl); dl.connect(damp); damp.connect(fb); fb.connect(dl);
      E.panTo(vout, pan); damp.connect(E.panTo(vout, pan));
    });
    vout.connect(E.bus.music);
    E.verb = vin;
    return E;
  }

  // ---------------------------------------------------------------- the live engine
  let E = null, unlocked = false, wantMusic = null, current = null, areaWant = null, ducked = 0, lastRegion = 'verdant';
  function engine() {
    if (E) return E;
    const AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return null;
    try { E = makeEngine(new AC({ latencyHint: 'balanced' })); } catch (_) { E = null; return null; }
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
    if (wantMusic) { const w = wantMusic; wantMusic = null; startSong(w.key, w.opts); }
  }
  if (root.addEventListener) {
    for (const ev of ['pointerdown', 'keydown', 'touchend']) root.addEventListener(ev, unlock, { capture: true, passive: true });
    if (root.document) root.document.addEventListener('visibilitychange', () => { if (!E || !unlocked) return; if (root.document.hidden) E.ac.suspend().catch(() => {}); else E.ac.resume().catch(() => {}); });
  }
  const ready = () => { const e = engine(); return e && unlocked && settings.on ? e : null; };

  // ---------------------------------------------------------------- music: writing a tune (release 16c)
  // The owner (22 Nov 2026): the music "is lacking depth, it is too idiotic and simplistic", and the changes between
  // places were "too abrupt". Every tune is still written here by rules and a seed (nothing recorded, nothing borrowed):
  //   - each region has its key, its instruments and a motif of its own, and every place in it shares them, so walking
  //     from one place to the next sounds like the same land (Verdant: flute, nylon guitar, strings; the Emberfall
  //     Highlands: shamisen, brass, taiko; the Azure Coast: steel drum, marimba, ukulele; battles: a synth lead, brass,
  //     a rock kit);
  //   - chords with sevenths, ninths and suspensions, voiced so each note moves as little as it can to the next;
  //   - a form: an intro, A, A again with a counter-melody, B (a new idea), a bridge where the melody rests and the
  //     counter-melody carries the tune, A at its fullest, an outro, and round again from A: about two minutes;
  //   - the melody grows from the motif in two-bar phrases: stated, answered (turned upside down), stated a step higher,
  //     then a cadence home;
  //   - parts come in and drop out section by section; a drum fill closes each section and a crash opens the next;
  //   - played with a little swing and a human hand (timing and loudness vary slightly), in a room (reverb), with the
  //     parts spread left and right.
  const MODES = { major: [0, 2, 4, 5, 7, 9, 11], dorian: [0, 2, 3, 5, 7, 9, 10], lydian: [0, 2, 4, 6, 7, 9, 11], mixolydian: [0, 2, 4, 5, 7, 9, 10], minor: [0, 2, 3, 5, 7, 8, 10], phrygian: [0, 1, 3, 5, 7, 8, 10], harmonic: [0, 2, 3, 5, 7, 8, 11] };
  const REGION_SOUND = {
    verdant: { root: 62, lead: 'flute', counter: 'nylon', pad: 'strings', arp: 'nylon', bass: 'round', kit: 'soft', swing: 0.08 },
    emberfall: { root: 57, lead: 'shamisen', counter: 'brass', pad: 'dark', arp: 'pluck', bass: 'deep', kit: 'taiko', swing: 0.03 },
    azure: { root: 60, lead: 'steel', counter: 'uke', pad: 'airy', arp: 'marimba', bass: 'round', kit: 'island', swing: 0.14 },
    solstice: { root: 58, lead: 'flute', counter: 'pluck', pad: 'dark', arp: 'pluck', bass: 'deep', kit: 'taiko', swing: 0.05 },
    celestial: { root: 64, lead: 'flute', counter: 'steel', pad: 'airy', arp: 'marimba', bass: 'round', kit: 'soft', swing: 0.06 },
    battle: { root: 57, lead: 'synth', counter: 'brass', pad: 'dark', arp: 'stab', bass: 'drive', kit: 'rock', swing: 0 },
  };
  // Moods: tempo, mode, the chords of A and of B ([degree, colour]: '' a triad, '7' a seventh, '9' a ninth, 'sus' a
  // suspension), how fast the arpeggio runs and how much room (reverb).
  const MOODS = {
    town: { bpm: 92, mode: 'major', A: [[0, '7'], [5, '7'], [3, '7'], [4, 'sus'], [0, '9'], [5, '7'], [1, '7'], [4, '7']], B: [[3, '7'], [4, '7'], [2, '7'], [5, '7'], [1, '7'], [4, 'sus'], [3, '9'], [4, '7']], verb: 0.22, arp: 8 },
    route: { bpm: 116, mode: 'major', A: [[0, ''], [4, ''], [5, '7'], [3, '9'], [0, ''], [4, 'sus'], [3, '7'], [4, '7']], B: [[5, '7'], [3, ''], [0, ''], [4, ''], [5, '7'], [2, '7'], [3, '9'], [4, 'sus']], verb: 0.2, arp: 8 },
    water: { bpm: 98, mode: 'lydian', A: [[0, '9'], [1, '7'], [3, '7'], [0, '9'], [5, '7'], [1, '9'], [3, '7'], [4, 'sus']], B: [[3, '9'], [2, '7'], [1, '7'], [0, '9'], [5, '9'], [3, '7'], [1, '7'], [4, 'sus']], verb: 0.38, arp: 8 },
    cave: { bpm: 80, mode: 'phrygian', A: [[0, '7'], [5, ''], [6, ''], [0, 'sus'], [3, '7'], [5, ''], [1, ''], [0, '7']], B: [[5, '7'], [6, ''], [3, '7'], [0, 'sus'], [1, ''], [6, ''], [5, ''], [0, '7']], verb: 0.45, arp: 8 },
    fire: { bpm: 112, mode: 'dorian', A: [[0, '7'], [6, ''], [5, ''], [6, 'sus'], [0, '7'], [3, '7'], [6, ''], [4, '7']], B: [[3, '7'], [4, ''], [6, ''], [0, '7'], [5, ''], [3, '9'], [6, ''], [4, 'sus']], verb: 0.24, arp: 8 },
    indoor: { bpm: 86, mode: 'major', A: [[0, '9'], [3, '7'], [2, '7'], [5, '7'], [1, '7'], [4, 'sus'], [0, '9'], [4, '7']], B: [[5, '7'], [1, '7'], [4, '7'], [0, '9'], [3, '9'], [2, '7'], [1, '7'], [4, 'sus']], verb: 0.3, arp: 8, nodrums: 1 },
    battle: { bpm: 148, mode: 'minor', A: [[0, ''], [5, ''], [2, ''], [6, ''], [0, ''], [3, ''], [4, '7'], [4, '7']], B: [[3, ''], [6, ''], [0, ''], [4, '7'], [5, ''], [2, ''], [6, ''], [4, '7']], verb: 0.16, arp: 8, battle: 1 },
    trainer: { bpm: 160, mode: 'harmonic', A: [[0, ''], [3, ''], [4, '7'], [0, ''], [5, ''], [3, ''], [6, ''], [4, '7']], B: [[5, ''], [3, ''], [6, ''], [4, '7'], [0, ''], [5, ''], [3, ''], [4, '7']], verb: 0.14, arp: 8, battle: 1 },
    legend: { bpm: 128, mode: 'harmonic', A: [[0, ''], [5, ''], [3, ''], [4, '7'], [1, ''], [4, ''], [0, ''], [4, '7']], B: [[5, ''], [6, ''], [0, ''], [4, '7'], [3, ''], [1, ''], [6, ''], [4, '7']], verb: 0.3, arp: 8, battle: 1 },
  };
  // The sections and who plays in each (a battle has no intro or outro: it starts at full tilt).
  const FORM = [['intro', 4, 'pad arp'], ['A', 8, 'pad arp bass lead drums'], ['A2', 8, 'pad arp bass lead counter drums'], ['B', 8, 'pad arp bass lead drums'], ['C', 8, 'pad bass counter drums'], ['A3', 8, 'pad arp bass lead counter drums'], ['outro', 4, 'pad arp bass lead']];
  const BATTLE_FORM = [['A', 8, 'pad arp bass lead drums'], ['A2', 8, 'pad arp bass lead counter drums'], ['B', 8, 'pad arp bass lead counter drums'], ['A3', 8, 'pad arp bass lead counter drums']];
  // A motif: a one-bar rhythm and the steps between its notes.
  const motifOf = (seed) => {
    const r = rng(seed);
    const rhythms = [[0, 4, 6, 8, 12], [0, 2, 4, 8, 14], [0, 3, 6, 8, 10, 12], [0, 4, 8, 10, 12], [0, 6, 8, 12, 14], [0, 2, 6, 8, 12]];
    const on = rhythms[Math.floor(r() * rhythms.length)];
    return { on, steps: on.map(() => [-2, -1, 1, 2, 1, -1, 3, -3][Math.floor(r() * 8)]) };
  };
  function compose(regionKey, moodKey, seed) {
    const R0 = REGION_SOUND[regionKey] || REGION_SOUND.verdant, M = MOODS[moodKey] || MOODS.route, S = MODES[M.mode], root = R0.root;
    const deg = (d, oct = 0) => { const n = S.length, o = Math.floor(d / n); return root + 12 * (oct + o) + S[((d % n) + n) % n]; };
    const chordDeg = ([d, colour]) => [d, colour === 'sus' ? d + 3 : d + 2, d + 4, ...(colour === '7' || colour === '9' ? [d + 6] : []), ...(colour === '9' ? [d + 8] : [])];
    // The chord tone (in any octave, within lo..hi) nearest to a scale degree.
    const nearest = (d, tones, lo, hi) => { let best = Math.max(lo, Math.min(hi, d)), bd = 99; for (const t of tones) for (const o of [-14, -7, 0, 7, 14]) { const c = t + o; if (c < lo || c > hi) continue; if (Math.abs(c - d) < bd) { bd = Math.abs(c - d); best = c; } } return best; };
    const motif = motifOf(hash(`motif:${regionKey}`)), motifB = motifOf(hash(`motifB:${regionKey}:${moodKey}:${seed}`));
    const form = M.battle ? BATTLE_FORM : FORM;
    const ev = [];
    let bar0 = 0, voicing = null, mel = 7, ctr = 3, loopStep = 0;
    for (const [name, bars, parts] of form) {
      if (name === 'A') loopStep = bar0 * 16;
      const has = (p) => parts.split(' ').includes(p) && !(p === 'drums' && M.nodrums);
      const prog = name === 'B' ? M.B : name === 'C' ? [M.B[0], M.B[0], M.A[3], M.A[3], M.B[2], M.B[2], M.A[7], M.A[7]] : M.A;
      const mo = name === 'B' ? motifB : motif;
      for (let b = 0; b < bars; b++) {
        const step0 = (bar0 + b) * 16, ch = prog[b % prog.length], next = prog[(b + 1) % prog.length], tones = chordDeg(ch);
        const put = (s, part, midi, len, vel) => ev.push({ step: step0 + s, part, midi, len, vel });
        // The pad: the chord, each note as near as it can be to the last chord's notes.
        const voiced = tones.slice(0, 4).map((d) => { const n = deg(d, 0); let best = n, bd = 99; for (const o of [-12, 0, 12]) { const c = n + o; if (c < 50 || c > 74) continue; const dd = voicing ? Math.min(...voicing.map((v) => Math.abs(v - c))) : Math.abs(c - 62); if (dd < bd) { bd = dd; best = c; } } return best; });
        voicing = voiced;
        if (has('pad')) for (const n of new Set(voiced)) put(0, 'pad', n, 16, name === 'intro' || name === 'outro' ? 0.75 : 0.9);
        // The bass: the root, the fifth, and a note leading into the next chord (a battle drives eighths).
        if (has('bass')) {
          const R = deg(ch[0], -2), F = deg(ch[0] + 4, -2), L = deg(next[0] - 1, -2);
          if (R0.bass === 'drive') for (let s = 0; s < 16; s += 2) put(s, 'bass', s % 8 === 6 ? R + 12 : s === 14 ? F : R, 2, s % 4 ? 0.75 : 1);
          else { put(0, 'bass', R, 7, 1); put(8, 'bass', F, 5, 0.85); put(14, 'bass', L, 2, 0.7); }
        }
        // The arpeggio: up and down the chord; only on the beats in the intro.
        if (has('arp')) {
          const at = tones.map((d) => deg(d, 0)), order = [0, 1, 2, 3, 2, 1];
          for (let s = 0, k = 0; s < 16; s += 16 / M.arp, k++) if (!(name === 'intro' && s % 4)) put(s, 'arp', at[order[k % order.length] % at.length], 16 / M.arp, s % 4 ? 0.6 : 0.85);
        }
        // The melody, in two-bar phrases: the motif, then its tail; the second phrase answers (upside down), the third
        // goes a step higher, the fourth comes home to the key note.
        if (has('lead')) {
          const ph = Math.floor(b / 2), kind = ph % 4, half = b % 2, home = kind === 3 || (name === 'outro' && ph === bars / 2 - 1);
          const on = half === 0 ? mo.on : home ? [0, 4] : mo.on.filter((s) => s < 10);
          on.forEach((s, i) => {
            let mv = mo.steps[i % mo.steps.length];
            if (kind === 1) mv = -mv;
            if (half === 1) mv = Math.sign(mv || 1) * (kind % 2 ? 1 : -1);
            let d = mel + (i === 0 && half === 0 ? (kind === 2 ? 2 : 0) : mv);
            const lastNote = i === on.length - 1;
            if (s === 0 || s === 8 || lastNote) d = nearest(d, tones, 4, 14);
            if (home && half === 1 && lastNote) d = nearest(d, [0], 4, 14);
            d = Math.max(4, Math.min(14, d)); mel = d;
            const nxt = i + 1 < on.length ? on[i + 1] : 16, len = half === 1 && lastNote ? Math.min(14, 16 - s) : Math.min(6, nxt - s);
            put(s, 'lead', deg(d, 0), Math.max(1, len), (s === 0 ? 1 : 0.82) + (kind === 2 ? 0.08 : 0));
            // At the peak of the last A the counter-melody doubles the tune an octave below.
            if (name === 'A3' && ph === bars / 2 - 2) put(s, 'counter', deg(d, -1), Math.max(1, len), 0.6);
          });
        }
        // The counter-melody: the chord's third and then its seventh (or fifth), each as near as it can be to the last;
        // in the bridge it carries the tune instead, slower.
        if (has('counter')) {
          if (name === 'C') {
            [0, 6, 8, 12].forEach((s, i) => { ctr = nearest(ctr + (i ? mo.steps[i % mo.steps.length] : 0), s === 0 || s === 8 ? tones : [ctr + 1, ctr - 1, ctr], -2, 8); put(s, 'counter', deg(ctr, 0), s === 12 ? 4 : 6, s === 0 ? 0.95 : 0.8); });
          } else if (!(name === 'A3' && Math.floor(b / 2) === bars / 2 - 2)) {
            const c1 = nearest(ctr, [tones[1]], -2, 8), c2 = nearest(c1, [tones[tones.length - 1]], -2, 8); ctr = c2;
            put(0, 'counter', deg(c1, 0), 7, 0.7); put(8, 'counter', deg(c2, 0), 7, 0.62);
          }
        }
        if (has('drums')) ev.push(...kitBar(R0.kit, step0, b === bars - 1, b === 0 && name !== 'A', name === 'C'));
      }
      bar0 += bars;
    }
    ev.sort((a, b) => a.step - b.step);
    return { ev, steps: bar0 * 16, loopStep, bpm: M.bpm, R0, M };
  }
  // A bar of drums for a kit: its pattern (sparse in the bridge), a fill to close a section, a crash to open one.
  function kitBar(kit, s0, fill, crash, sparse) {
    const ev = [], d = (k, s, v = 1) => ev.push({ step: s0 + s, part: 'drum', kind: k, vel: v });
    if (crash && kit === 'rock') d('crash', 0, 0.7);
    const body = fill ? 12 : 16;
    switch (kit) {
      case 'soft': d('kick', 0, 0.7); if (!sparse) d('kick', 8, 0.55); d('rim', 4, 0.6); if (!fill) d('rim', 12, 0.6); for (let s = 2; s < body; s += 4) d('shaker', s, 0.55); break;
      case 'taiko': d('taiko', 0, 1); if (!sparse) { d('taiko', 6, 0.7); d('taiko', 10, 0.85); } d('smalltaiko', 4, 0.7); if (!fill) d('smalltaiko', 12, 0.75); for (let s = 2; s < body; s += 4) d('shaker', s, 0.45); break;
      case 'island': for (const [s, v] of [[0, 0.9], [3, 0.6], [6, 0.7], [10, 0.65], [12, 0.8]]) if (s < body) d('conga', s, v); if (!sparse) for (let s = 2; s < body; s += 4) d('shaker', s, 0.5); d('rim', 4, 0.5); break;
      default: d('kick', 0); d('kick', 7, 0.8); d('kick', 8, 0.9); if (!fill) { d('kick', 11, 0.7); d('snare', 12); } d('snare', 4); for (let s = 0; s < body; s += sparse ? 4 : 2) d('hat', s, s % 4 ? 0.5 : 0.7); if (!sparse && !fill) d('hat', 15, 0.4);
    }
    if (fill) for (const [s, v] of [[12, 0.7], [13, 0.75], [14, 0.85], [15, 0.95]]) d(kit === 'taiko' ? 'smalltaiko' : kit === 'island' ? 'conga' : kit === 'soft' ? 'rim' : 'tom', s, v);
    return ev;
  }

  // ---------------------------------------------------------------- music: the instruments
  function instrument(e, dest, kind, t, dur, midi, v, pan) {
    const f = mtof(midi), out = e.panTo(dest, pan);
    switch (kind) {
      case 'flute': e.tone(out, { t, d: dur, f, w: 'triangle', v: 0.17 * v, a: 0.05, sus: 0.8, rel: 0.12, vib: dur > 0.35 ? 5 : 0, vibd: 9 }); break;
      case 'nylon': e.tone(out, { t, d: dur + 0.4, f, w: 'triangle', v: 0.1 * v, a: 0.003 }); break;
      case 'shamisen': e.tone(out, { t, d: Math.min(dur, 0.45) + 0.2, f: f * 1.012, f2: f, slide: 0.08, w: 'square', v: 0.17 * v, a: 0.002, lp: 3600, lp2: 800 }); break;
      case 'pluck': e.tone(out, { t, d: 0.35, f, w: 'triangle', v: 0.09 * v, a: 0.002 }); break;
      case 'uke': e.tone(out, { t, d: Math.min(dur, 0.35) + 0.25, f, w: 'sawtooth', v: 0.065 * v, a: 0.002, lp: 3400, lp2: 900 }); break;
      case 'brass': e.tone(out, { t, d: dur, f, w: 'sawtooth', v: 0.075 * v, a: 0.07, sus: 0.85, rel: 0.1, lp: 1400 }); break;
      case 'synth': e.tone(out, { t, d: dur, f, w: 'sawtooth', v: 0.09 * v, a: 0.01, sus: 0.75, rel: 0.06, lp: 2800 }); break;
      case 'steel': e.fm(out, { t, d: Math.min(dur, 0.6) + 0.5, f, ratio: 2.3, index: 2.6, index2: 0.3, v: 0.22 * v }); break;
      case 'marimba': e.fm(out, { t, d: 0.55, f, ratio: 4, index: 1.8, index2: 0.05, idx: 0.06, v: 0.09 * v }); break;
      case 'stab': e.tone(out, { t, d: 0.11, f, w: 'square', v: 0.035 * v, a: 0.003, lp: 2600 }); break;
      case 'strings': case 'dark': case 'airy': {
        // One soft voice a note (the room gives the chord its width).
        if (kind === 'airy') e.tone(out, { t, d: dur, f, w: 'triangle', v: 0.042 * v, a: 0.45, sus: 0.9, rel: 0.5 });
        else e.tone(out, { t, d: dur, f, w: 'sawtooth', v: 0.034 * v, a: 0.45, sus: 0.9, rel: 0.5, lp: kind === 'dark' ? 950 : 1400 });
        break;
      }
      case 'round': e.tone(out, { t, d: dur, f, w: 'triangle', v: 0.24 * v, a: 0.008, sus: 0.8, rel: 0.06 }); break;
      case 'deep': e.tone(out, { t, d: dur, f, w: 'sawtooth', v: 0.16 * v, a: 0.01, sus: 0.85, rel: 0.08, lp: 420 }); break;
      case 'drive': e.tone(out, { t, d: dur * 0.9, f, w: 'sawtooth', v: 0.15 * v, a: 0.004, sus: 0.7, lp: 800 }); break;
      default: e.tone(out, { t, d: dur, f, w: 'triangle', v: 0.1 * v });
    }
  }
  function playDrum(e, dest, kind, t, v = 1) {
    const L = (p) => e.panTo(dest, p);
    switch (kind) {
      case 'kick': e.tone(L(0), { t, d: 0.18, f: 140, f2: 42, slide: 0.55, w: 'sine', v: 0.5 * v, a: 0.002 }); e.noise(L(0), { t, d: 0.02, f: 2500, type: 'highpass', v: 0.05 * v }); break;
      case 'snare': e.noise(L(0.05), { t, d: 0.14, f: 1900, q: 0.7, v: 0.2 * v }); e.tone(L(0.05), { t, d: 0.08, f: 210, f2: 160, w: 'triangle', v: 0.09 * v }); break;
      case 'hat': e.noise(L(0.3), { t, d: 0.03, f: 7500, type: 'highpass', v: 0.045 * v }); break;
      case 'rim': e.tone(L(0.15), { t, d: 0.04, f: 1700, w: 'square', v: 0.03 * v, lp: 3000 }); e.noise(L(0.15), { t, d: 0.02, f: 3000, v: 0.05 * v }); break;
      case 'shaker': e.noise(L(-0.3), { t, d: 0.05, f: 5200, q: 1.4, v: 0.022 * v, a: 0.012 }); break;
      case 'tom': e.tone(L(-0.15), { t, d: 0.28, f: 130, f2: 80, w: 'sine', v: 0.3 * v, a: 0.003 }); break;
      case 'taiko': e.tone(L(0), { t, d: 0.5, f: 75, f2: 48, slide: 0.6, w: 'sine', v: 0.55 * v, a: 0.003 }); e.noise(L(0), { t, d: 0.09, f: 400, type: 'lowpass', v: 0.12 * v }); break;
      case 'smalltaiko': e.tone(L(-0.2), { t, d: 0.22, f: 180, f2: 120, w: 'sine', v: 0.3 * v, a: 0.002 }); e.noise(L(-0.2), { t, d: 0.03, f: 1500, v: 0.06 * v }); break;
      case 'conga': e.tone(L(-0.25), { t, d: 0.2, f: 230, f2: 190, w: 'sine', v: 0.24 * v, a: 0.002 }); e.noise(L(-0.25), { t, d: 0.02, f: 2400, v: 0.04 * v }); break;
      case 'crash': e.noise(L(0.2), { t, d: 0.8, f: 5000, q: 0.6, v: 0.08 * v, a: 0.002 }); break;
      default: break;
    }
  }
  // Where each part sits (left -1 .. right 1) and how loud it is against the melody.
  const PARTS = { lead: [0, 1], counter: [-0.35, 0.85], arp: [0.35, 0.8], pad: [0, 1], bass: [0, 1] };
  // Each mood and each region brought to the same loudness (checked by tests/browser/audio-levels.mjs; battles a
  // little louder).
  const TRIM = { town: 1, route: 1, water: 1, cave: 1, fire: 1, indoor: 1.1, battle: 2.6, trainer: 2.5, legend: 2.8 };
  const REGION_TRIM = { verdant: 1, emberfall: 1.22, azure: 1, battle: 1 };

  // ---------------------------------------------------------------- music: playing it
  // A tune on an engine, read a little ahead of time, looping from A for as long as the player stays. It fades in and
  // out along equal-power curves (one tune falls along a cosine while the next rises along a sine), so a crossfade
  // neither dips nor bumps in the middle.
  function makeSong(e, key, opts = {}) {
    const [regionKey, moodKey] = key.split(':');
    const song = compose(regionKey, moodKey, opts.seed || 1), R0 = song.R0, night = !!opts.night;
    const sd = 60 / (song.bpm * (night ? 0.94 : 1)) / 4;
    const trim = (TRIM[moodKey] || 1) * (REGION_TRIM[regionKey] || 1);
    const g = e.ac.createGain(); g.gain.value = 0.0001;     // the song's own level and its fade in (instruments)
    const gd = e.ac.createGain(); gd.gain.value = 0.0001;   // the same for the drums, which stay out of the room
    const fo = e.ac.createGain(); fo.gain.value = 1;          // its fade out
    g.connect(fo); gd.connect(fo);
    if (night) { const lp = e.ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600; fo.connect(lp); lp.connect(e.bus.music); } else fo.connect(e.bus.music);
    const send = e.ac.createGain(); send.gain.value = song.M.verb; g.connect(send);
    const sendFo = e.ac.createGain(); sendFo.gain.value = 1; send.connect(sendFo); sendFo.connect(e.verb);
    const hr = rng((opts.seed || 1) ^ 0x51);
    const S = { key, gain: g, drums: gd, fo, sendFo, trim, t0: opts.at ?? e.ac.currentTime + 0.05, step: 0, idx: 0, timer: 0, stopped: false, end: Infinity, sd, song };
    S.swing = (s) => (s % 4 === 2 ? R0.swing * sd : 0);
    // One note, played by a human hand: a few milliseconds early or late, a little louder or softer.
    S.play = (n, t) => {
      const vel = n.vel * (0.9 + hr() * 0.2), tt = Math.max(e.ac.currentTime, t + (hr() - 0.5) * 0.012);
      if (n.part === 'drum') return playDrum(e, gd, n.kind, tt, vel);
      const [pan, lvl] = PARTS[n.part] || [0, 1];
      instrument(e, g, R0[n.part] || 'flute', tt, n.len * sd * (n.part === 'lead' ? 0.92 : 1), n.midi, vel * lvl, pan);
    };
    S.tick = () => {
      const ahead = Math.min(e.ac.currentTime + 0.2, S.end);
      for (;;) {
        const t = S.t0 + S.step * sd + S.swing(S.step % 16);
        if (t > ahead) break;
        while (S.idx < song.ev.length && song.ev[S.idx].step === S.step) S.play(song.ev[S.idx++], t);
        S.step++;
        if (S.step >= song.steps) { // round again from A, on the same clock
          S.t0 += (song.steps - song.loopStep) * sd; S.step = song.loopStep;
          S.idx = song.ev.findIndex((x) => x.step >= song.loopStep);
        }
      }
    };
    const shape = (up, level, n = 64) => { const c = new Float32Array(n); for (let i = 0; i < n; i++) { const k = i / (n - 1); c[i] = Math.max(0.0001, level * (up ? Math.sin(k * Math.PI / 2) : Math.cos(k * Math.PI / 2))); } return c; };
    S.start = (at, fade = 4) => { const t = Math.max(e.ac.currentTime, at); g.gain.setValueCurveAtTime(shape(true, trim), t, Math.max(0.05, fade)); gd.gain.setValueCurveAtTime(shape(true, trim), t, Math.max(0.05, fade)); S.tick(); S.timer = setInterval(S.tick, 40); };
    S.stop = (at, fade = 4) => {
      if (S.stopped) return;
      S.stopped = true;
      const t = Math.max(e.ac.currentTime, at ?? e.ac.currentTime); fade = Math.max(0.05, fade); S.end = t + fade;
      fo.gain.setValueCurveAtTime(shape(false, 1), t, fade); sendFo.gain.setValueCurveAtTime(shape(false, 1), t, fade);
      setTimeout(() => { clearInterval(S.timer); try { fo.disconnect(); sendFo.disconnect(); } catch (_) {} }, (S.end - e.ac.currentTime + 0.8) * 1000);
    };
    // When this tune's next bar starts (the next tune comes in on the beat).
    S.nextBar = () => { const now = e.ac.currentTime, bar = 16 * sd; return S.t0 + Math.ceil((now - S.t0) / bar + 0.001) * bar; };
    return S;
  }
  // Start a tune: a new one comes in on the current one's next bar (at most 2.5 s away) and the two cross over.
  function startSong(key, opts = {}) {
    const e = engine(); if (!e) return;
    if (!unlocked || !settings.on) { wantMusic = { key, opts }; return; }
    if (current && current.key === key && !current.stopped) return;
    const fade = opts.fade ?? 4, now = e.ac.currentTime + 0.05;
    const at = current && !current.stopped ? Math.max(now, Math.min(current.nextBar(), now + 2.5)) : now;
    if (current) current.stop(at, fade);
    current = makeSong(e, key, { ...opts, at });
    current.start(at, fade);
  }
  function stopMusic(fade = 1) { clearTimeout(pending); if (current) { current.stop(undefined, fade); current = null; } wantMusic = null; }

  // ---------------------------------------------------------------- where the player is: which tune
  const TOWNS = /village|cinderpeak|azureport|town|center|mart|house/;
  function placeMood(p) {
    if (p.indoor) return 'indoor';
    const a = `${p.area || ''} ${p.map || ''}`;
    if (/cave|depths|obsidian|tunnel/.test(a) || p.dark) return 'cave';
    if (TOWNS.test(p.area || '')) return 'town';
    if (/lake|shore|bay|reef|seabreeze|moonlit|azure|beach|sea/.test(a)) return 'water';
    if (/ember|cinder|solstice|magma|lava|ash/.test(a)) return 'fire';
    return 'route';
  }
  function placeRegion(p) { const m = p.map || ''; return /emberfall|obsidian/.test(m) ? 'emberfall' : /azure/.test(m) ? 'azure' : /solstice/.test(m) ? 'solstice' : /celestial/.test(m) ? 'celestial' : 'verdant'; }
  let inBattle = false, pending = 0;
  function resumeArea(fade = 4) { clearTimeout(pending); if (areaWant && !inBattle) startSong(areaWant.key, { seed: areaWant.seed, night: areaWant.night, fade }); }

  // ---------------------------------------------------------------- jingles
  const JINGLES = {
    victory: { bpm: 150, w: 'square', notes: [[0, 2, 72], [2, 2, 76], [4, 2, 79], [6, 4, 84], [10, 2, 79], [12, 8, 84]], chord: [72, 76, 79], v: 0.12 },
    caught: { bpm: 170, w: 'pulse25', notes: [[0, 1, 76], [1, 1, 79], [2, 2, 84], [4, 1, 79], [5, 1, 84], [6, 6, 88]], chord: [76, 79, 84], v: 0.12 },
    level: { bpm: 180, w: 'pulse25', notes: [[0, 1, 72], [1, 1, 76], [2, 1, 79], [3, 4, 84], [7, 4, 88]], chord: [72, 76, 79], v: 0.12 },
    heal: { bpm: 120, w: 'sine', notes: [[0, 2, 72], [2, 2, 76], [4, 2, 79], [6, 2, 84], [8, 8, 88]], chord: [72, 79, 84], v: 0.18 },
    evolve: { bpm: 140, w: 'triangle', notes: [[0, 1, 67], [1, 1, 69], [2, 1, 71], [3, 1, 72], [4, 1, 74], [5, 1, 76], [6, 1, 78], [7, 8, 79]], chord: [67, 71, 74, 79], v: 0.16 },
    lost: { bpm: 90, w: 'triangle', notes: [[0, 3, 67], [3, 3, 63], [6, 8, 60]], chord: [60, 63, 67], v: 0.16 },
    item: { bpm: 200, w: 'sine', notes: [[0, 1, 84], [1, 4, 91]], v: 0.14 },
    // Release 29d: a rare one's fanfares (Epic, Celestial, Divine, Special).
    epic: { bpm: 150, w: 'pulse25', notes: [[0, 1, 67], [1, 1, 71], [2, 1, 74], [3, 2, 79], [6, 1, 78], [7, 1, 79], [8, 8, 86]], chord: [67, 71, 74, 79], v: 0.13 },
    celestial: { bpm: 132, w: 'triangle', notes: [[0, 1, 76], [1, 1, 79], [2, 1, 83], [3, 1, 88], [4, 1, 91], [5, 2, 88], [7, 10, 95]], chord: [76, 79, 83, 88], v: 0.15 },
    divine: { bpm: 104, w: 'sine', notes: [[0, 2, 72], [2, 2, 79], [4, 2, 84], [6, 2, 88], [8, 2, 91], [10, 12, 96]], chord: [72, 76, 79, 84, 88], v: 0.17 },
    special: { bpm: 170, w: 'square', notes: [[0, 1, 79], [1, 1, 84], [2, 1, 79], [3, 1, 88], [4, 1, 84], [5, 1, 91], [6, 6, 96]], chord: [72, 79, 84], v: 0.1 },
  };
  function playJingle(e, name, t0) {
    const J = JINGLES[name]; if (!J) return 0;
    const sd = 60 / J.bpm / 4, t = t0 ?? e.ac.currentTime + 0.03;
    let end = t;
    for (const [s, len, m] of J.notes) end = Math.max(end, e.tone(e.bus.ui, { t: t + s * sd, d: len * sd * 0.95 + 0.05, f: mtof(m), w: J.w, v: J.v, a: 0.005, sus: 0.6, lp: 4200 }));
    if (J.chord) { const last = J.notes[J.notes.length - 1], tt = t + last[0] * sd; for (const m of J.chord) e.tone(e.bus.ui, { t: tt, d: last[1] * sd + 0.4, f: mtof(m - 12), w: 'triangle', v: 0.06, a: 0.01, sus: 0.7, rel: 0.3 }); }
    for (let i = 0; i < (name === 'divine' || name === 'celestial' ? 6 : 3) && (name === 'heal' || name === 'evolve' || name === 'caught' || name === 'celestial' || name === 'divine' || name === 'special'); i++) e.tone(e.bus.ui, { t: end - 0.3 + i * 0.08, d: 0.4, f: mtof(96 + i * 4), w: 'sine', v: 0.04 });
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
  // Which side of the stereo field a Pokémon is on (the trainer's to the left, the other to the right).
  const sidePan = (side) => (side === 'me' ? -0.28 : side === 'foe' ? 0.28 : 0);
  function moveSound(e, o, t0) {
    const V0 = voiceOf(o), kind0 = soundKind(V0.md);
    const drv = e.drive ? e.drive[V0.mg[5] % 4] : e.bus.sfx;
    const out0 = levelNode(e, e.panTo(drv, sidePan(o.side)), (KGAIN[kind0] || 5) * PUNCH);
    punch(e, V0, kind0, out0, t0 ?? e.ac.currentTime + 0.01);
    return moveBody(e, o, t0, V0, kind0, out0);
  }
  // The punch every move gets (release 18e), all from its DNA: a transient to start it (a click, a snap or a crack,
  // at the move's own pitch), a sub-bass thump as big as its power for moves that hit, and a tail of its own (an echo
  // of the start, a shimmer, a gritty buzz, a swell, or none).
  function punch(e, V, kind, out, t) {
    const mg = V.mg, P = Math.min(1.5, V.pitch), pw = Math.min(1.6, 0.5 + V.power / 110), hits = V.md.cls !== 'status';
    const snap = 1800 + mg[0] * 22;
    e.noise(out, { t, d: 0.012 + (mg[1] % 4) * 0.005, f: snap, type: mg[2] % 2 ? 'highpass' : 'bandpass', q: 1.2, v: 0.32 * (hits ? 1 : 0.6), a: 0.001 });
    e.tone(out, { t, d: 0.05 + (mg[3] % 3) * 0.02, f: (900 + mg[4] * 6) * P, f2: (180 + mg[6]) * P, w: ['square', 'triangle', 'sawtooth', 'pulse12'][mg[7] % 4], v: 0.08, a: 0.001, lp: 5000 });
    if (hits && V.power >= 40) e.tone(out, { t: t + 0.01, d: 0.16 + pw * 0.14, f: (95 + mg[2] % 40) * Math.min(1.2, V.pitch), f2: 36, slide: 0.6, w: 'sine', v: 0.34 * pw, a: 0.002 });
    const echoAt = 0.06 + (mg[4] / 255) * 0.1;
    switch (mg[3] % 5) {
      case 0: e.noise(out, { t: t + echoAt, d: 0.03, f: snap * 0.8, q: 1.5, v: 0.14 }); e.noise(out, { t: t + echoAt * 2, d: 0.03, f: snap * 0.65, q: 1.5, v: 0.07 }); break;
      case 1: for (const m of [1, 1.5 + (mg[5] % 3) * 0.25]) e.tone(out, { t: t + 0.03, d: 0.3 + V.len * 0.4, f: (1400 + mg[6] * 8) * P * m, w: 'sine', v: 0.035, vib: 6 + mg[1] % 6, vibd: 20 }); break;
      case 2: for (let i = 0; i < 4 + mg[2] % 4; i++) e.tone(out, { t: t + 0.02 + i * (0.025 + (mg[0] % 3) * 0.01), d: 0.02, f: (120 + mg[5]) * P * (1 + (i % 2) * 0.5), w: 'square', v: 0.07, lp: 2600 }); break;
      case 3: e.noise(out, { t, d: 0.12 + V.len * 0.3, f: 300 * P, f2: 2600 * P, q: 2, v: 0.1, a: 0.1, sus: 1 }); break;
      default: break;
    }
    return kind;
  }
  function moveBody(e, o, t0, V, kind, out) {
    t0 = t0 ?? e.ac.currentTime + 0.01;
    const t = t0, P = V.pitch, L = V.len, B = V.bright, r = V.r;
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
    const md = o.moveData || {}, power = md.power || 40, eff = o.eff ?? 1, t = t0 ?? e.ac.currentTime + 0.005;
    const weak = eff > 0 && eff < 1, size = Math.min(1.4, 0.6 + power / 140) * (o.crit ? 1.35 : 1) * (eff > 1 ? 1.12 : 1);
    // Release 18e: through a drive stage (harder for a critical hit), on the side of the one hit, louder; the kick
    // drops from higher for a heavier thud, a cracked transient on top, and the move's own crack pitch and tail.
    const FX = root.WAFX, mg = FX && FX.moveGenes && md.slug ? FX.moveGenes(md) : [128, 128, 128, 128, 128, 128, 128, 128];
    const drv = e.drive ? e.drive[weak ? 0 : 1] : e.bus.sfx;
    const out = levelNode(e, e.panTo(drv, sidePan(o.side)), weak ? 1.6 : o.crit ? 3.4 : 1.9);
    e.tone(out, { t, d: 0.2 + size * 0.14, f: 240 - size * 40, f2: 38, slide: 0.55, w: 'sine', v: (weak ? 0.25 : 0.45) * size, a: 0.001 });
    e.tone(out, { t, d: 0.1 + size * 0.05, f: 130, f2: 60, w: 'triangle', v: (weak ? 0.1 : 0.2) * size, a: 0.001 });
    e.noise(out, { t, d: 0.015, f: 2400 + mg[0] * 14, type: 'highpass', v: (weak ? 0.1 : 0.3) * size, a: 0.0005 });
    e.noise(out, { t, d: 0.09 + size * 0.06, f: weak ? 700 : 1300 + mg[1] * 6, type: weak ? 'lowpass' : 'bandpass', q: 0.8, v: (weak ? 0.12 : 0.24) * size });
    if (!weak && mg[3] % 3 === 0) e.noise(out, { t: t + 0.07 + (mg[4] / 255) * 0.06, d: 0.04, f: 1000 + mg[6] * 8, q: 1.2, v: 0.08 * size });
    if (o.crit) { e.noise(out, { t, d: 0.06, f: 6000, type: 'highpass', v: 0.34 }); e.tone(out, { t, d: 0.14, f: 1800, f2: 700, w: 'square', v: 0.08 }); e.tone(out, { t: t + 0.02, d: 0.35, f: 70, f2: 32, w: 'sine', v: 0.3 }); }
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
    get playing() { return current ? current.key : ''; },
    // Where the player is (any time the area changes): its own tune, held back during a battle. A new place's tune waits
    // until the player has been there three seconds (walking along a border doesn't flip it back and forth), then
    // comes in on the beat and crosses over for four seconds; going in or out of a door crosses over at once, in two.
    place(p) {
      p = p || {};
      if (!p.indoor) lastRegion = placeRegion(p);
      const mood = placeMood(p), seed = hash(`${p.region || ''}:${p.area || p.map || ''}`), night = !!p.night && mood !== 'indoor';
      const key = `${lastRegion}:${mood}:${seed}${night ? ':night' : ''}`;
      if (areaWant && areaWant.key === key) return;
      const door = !!p.indoor !== !!(areaWant && areaWant.indoor);
      areaWant = { key, seed, night, indoor: !!p.indoor };
      clearTimeout(pending);
      if (inBattle) return;
      if (!current || current.stopped || door) resumeArea(door ? 2 : 4); else pending = setTimeout(() => resumeArea(4), 3000);
    },
    // A battle starts: the build-up, then the battle tune on the beat after it.
    battle(kind = 'wild') {
      inBattle = true;
      const e = engine(); if (!e) return;
      clearTimeout(pending);
      const mood = kind === 'trainer' ? 'trainer' : kind === 'legend' ? 'legend' : 'battle', key = `battle:${mood}`, seed = hash(`battle:${kind}`);
      if (!unlocked || !settings.on) { wantMusic = { key, opts: { seed, fade: 0.05 } }; return; }
      if (current) current.stop(undefined, 0.25);
      const t = e.ac.currentTime + 0.05, len = stinger(e, t);
      current = makeSong(e, key, { seed, at: t + len });
      current.start(t + len, 0.05);
    },
    // A battle is over: a jingle for how it ended, then the area's own tune again.
    endBattle(result) {
      inBattle = false;
      const name = result === 'caught' ? 'caught' : result === 'won' ? 'victory' : result === 'lost' ? 'lost' : '';
      const e = ready();
      if (current) current.stop(undefined, name ? 0.3 : 1.5);
      current = null;
      let wait = 0;
      if (e && name) wait = playJingle(e, name) + 0.3;
      // The area's tune comes back slowly, over three seconds.
      pending = setTimeout(() => resumeArea(3), wait * 1000);
    },
    jingle,
    // One note of a song (release 16h: the lighthouse keeper's song puzzle), on the menu-sound channel.
    note(midi) { const e = ready(); if (e) e.tone(e.bus.ui, { f: mtof(midi), d: 0.5, w: 'triangle', v: 0.16, a: 0.01, sus: 0.7, rel: 0.2 }); },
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
      const [kind, name, extra, region, only] = what;
      if (kind === 'music') renderSong(e2, makeSong(e2, `${region || (MOODS[name] && MOODS[name].battle ? 'battle' : 'verdant')}:${name}`, { seed: hash(`level:${name}`), night: !!extra, at: 0.05 }), secs, only);
      // One tune handing over to another (`name` to `extra`, as keys 'region:mood'): the second comes in at 3 s and they
      // cross over for 4 s, as when the player walks from one place to the next.
      else if (kind === 'crossfade') {
        const A = makeSong(e2, name, { seed: hash(`level:${name}`) }), B = makeSong(e2, extra, { seed: hash(`level:${extra}`) }), x = 3, fade = 4;
        const shape = (up) => { const c = new Float32Array(64); for (let i = 0; i < 64; i++) { const k = i / 63; c[i] = Math.max(0.0001, up ? Math.sin(k * Math.PI / 2) : Math.cos(k * Math.PI / 2)); } return c; };
        renderSong(e2, A, secs); A.fo.gain.setValueCurveAtTime(shape(false), x, fade); A.sendFo.gain.setValueCurveAtTime(shape(false), x, fade);
        renderSong(e2, B, secs, null, x); B.fo.gain.value = 0.0001; B.fo.gain.setValueCurveAtTime(shape(true), x, fade); B.sendFo.gain.value = 0.0001; B.sendFo.gain.setValueCurveAtTime(shape(true), x, fade);
      }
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
      // And the loudness of each second (for the crossfade check).
      const each = []; { const a = buf.getChannelData(0), b = buf.numberOfChannels > 1 ? buf.getChannelData(1) : a; for (let s = 0; s + sr <= a.length; s += sr / 2) { let q = 0; for (let i = s; i < s + sr; i++) { const m = (a[i] + b[i]) / 2; q += m * m; } each.push(db(Math.sqrt(q / sr))); } }
      return { peak: db(peak), rms: db(Math.sqrt(sum / Math.max(1, n))), loud: db(Math.sqrt(loud)), heard: n / (buf.length * buf.numberOfChannels), secs: last / sr, bright: zc / Math.max(1, n / buf.numberOfChannels), each };
    },
    kinds: () => Object.keys(KIND).map((k) => KIND[k]).filter((v, i, a) => a.indexOf(v) === i),
    kindOf: (md) => soundKind(md),
    styles: () => Object.keys(MOODS),
    regions: () => ['verdant', 'emberfall', 'azure'],
    // For checks: the notes of a tune (which parts play, in which sections, how long it runs).
    score: (region, mood, seed = 1) => compose(region, mood, seed),
    jingles: () => Object.keys(JINGLES),
  };
  // For the level test: a tune from its A section to `secs`, every note put in at once on an offline context (its clock
  // stands at 0 until it renders); `only` plays one part alone ('lead', 'pad', 'drum' ...).
  function renderSong(e, S, secs, only, from = 0.05) {
    S.gain.gain.value = S.trim; S.drums.gain.value = S.trim;
    const song = S.song;
    let step = song.loopStep, idx = song.ev.findIndex((x) => x.step >= step);
    for (let k = 0; ; k++) {
      const t = from + k * S.sd + S.swing(step % 16);
      if (t >= secs) break;
      while (idx < song.ev.length && song.ev[idx].step === step) { const n = song.ev[idx++]; if (!only || n.part === only) S.play(n, t); }
      if (++step >= song.steps) { step = song.loopStep; idx = song.ev.findIndex((x) => x.step >= step); }
    }
  }
  root.WAAUDIO = api;
})(typeof window !== 'undefined' ? window : globalThis);
