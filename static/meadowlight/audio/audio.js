// MEADOWLIGHT — audio and environmental feedback (Tutorial Part 14). Everything you hear is made here, in the browser,
// with the Web Audio API: no sound files are downloaded.
//
//   * Music: an original generative score per mood (village, home, meadow, forest, mountain, lake, beach, night). A
//     small composer writes each bar just before it is heard: a chord progression, a comping pattern, a bass line, a
//     pad and a melody made of motifs that repeat, answer and rest, so it never loops audibly. Instruments are short
//     sample buffers synthesised once in JavaScript (felt piano, marimba, kalimba, celesta bell, harp and ukulele by
//     Karplus-Strong, flute, warm pad, soft bass, shaker, wood tick). Moods cross-fade over 4 s.
//   * Ambience: continuous layers built from looped, filtered noise (wind, lake lapping, river, sea waves, waterfall,
//     fountain, rain, crickets, village murmur) plus scheduled events (birds by area, gulls, hawk, owl, frogs, a
//     woodpecker, distant wordless chatter), mixed from the scene (area, indoors, hour, weather, nearby water).
//   * Effects: 45 named effects written as small Web Audio recipes, rendered once into buffers in an
//     OfflineAudioContext ("baked") and loudness-matched; footsteps for every ground type; wordless character
//     reactions with a per-character pitch. Positional effects use equal-power PannerNodes; voices are pooled.
//
// API: createAudio(opts) -> { unlock, setMaster, setVolumes, setListener, setScene, play, stop, step, update, mute,
// dispose, prepare, prepareVoice, forceMood, soloAmbience, state, context, output }. nearWaterAt(x, z, terrain) finds the
// water to hear. showcase(scene, ctx) builds an audition panel; audio/test.html measures everything.
import { AREAS, LAKE, POND, WATERFALL, FOUNTAIN } from '../world/layout.js';
import { UI } from '../core/palette.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const midiHz = (m) => 440 * Math.pow(2, (m - 69) / 12);
const mod = (a, n) => ((a % n) + n) % n;
export function rng(seed) {
  let a = (seed >>> 0) || 1;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const newBuf = (ch, len, sr) => new AudioBuffer({ numberOfChannels: ch, length: Math.max(1, Math.round(len)), sampleRate: sr });

// ===================================================================================== shared sample stores
// Buffers do not belong to a context, so one set serves the live game and every offline render (a buffer of another
// rate is resampled on playback). Noise and rain drops are made once at 44.1 kHz; the reverb impulse per context rate
// (a ConvolverNode needs the context's rate); baked effects per bake rate (32 kHz at medium quality).
const STORES = new Map();
let NOISE = null, DROPS = null;
const noiseBufs = () => NOISE || (NOISE = makeNoise(44100));
const dropsBuf = () => DROPS || (DROPS = makeDrops(44100));
function storeFor(sr) {
  let s = STORES.get(sr);
  if (!s) STORES.set(sr, (s = { sr, ir: {}, bakes: new Map(), stats: new Map(), voices: new Map(), voicing: new Map(), baking: null }));
  return s;
}
export const bakeRate = (quality = 'medium', ctxRate = 48000) => (quality === 'low' ? 24000 : quality === 'high' ? ctxRate : 32000);
function loopify(d, xf) {            // equal-power cross-fade of the tail into the head: the first d.length-xf samples loop seamlessly
  const n = d.length - xf;
  for (let i = 0; i < xf; i++) { const w = (i + 0.5) / xf; d[i] = d[i] * Math.sqrt(w) + d[n + i] * Math.sqrt(1 - w); }
  return n;
}
function makeNoise(sr) {
  const R = rng(777), L = Math.round(sr * 5), xf = Math.round(sr * 0.1), N = L + xf;
  const w = new Float32Array(N), p = new Float32Array(N), b = new Float32Array(N);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, br = 0;
  for (let i = 0; i < N; i++) {
    const x = R() * 2 - 1; w[i] = x;
    b0 = 0.99886 * b0 + x * 0.0555179; b1 = 0.99332 * b1 + x * 0.0750759; b2 = 0.969 * b2 + x * 0.153852;
    b3 = 0.8665 * b3 + x * 0.3104856; b4 = 0.55 * b4 + x * 0.5329522; b5 = -0.7616 * b5 - x * 0.016898;
    p[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + x * 0.5362; b6 = x * 0.115926;
    br = (br + 0.02 * x) / 1.02; b[i] = br;
  }
  const out = {};
  for (const [k, d] of [['white', w], ['pink', p], ['brown', b]]) {
    let m = 0; for (let i = 0; i < N; i++) m += d[i]; m /= N;
    let e = 0; for (let i = 0; i < N; i++) { d[i] -= m; e += d[i] * d[i]; }
    const g = 0.25 / Math.sqrt(e / N); for (let i = 0; i < N; i++) d[i] *= g;     // every noise colour at RMS 0.25
    const n = loopify(d, xf), buf = newBuf(1, n, sr); buf.copyToChannel(d.subarray(0, n), 0); out[k] = buf;
  }
  return out;
}
function makeIR(sr, secs) {          // a soft room/hall: pre-delay, a few early reflections, darkening exponential tail
  const R = rng(99), len = Math.round(sr * secs), buf = newBuf(2, len, sr), pre = Math.round(sr * 0.014);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch); let y = 0;
    for (let i = pre; i < len; i++) {
      const t = (i - pre) / sr, a = 0.75 * Math.exp(-t * 2.4) + 0.06;
      y += a * ((R() * 2 - 1) - y);
      d[i] = y * Math.exp(-6.9 * t / secs) * Math.min(1, (i - pre) / (sr * 0.004));
    }
    for (let k = 0; k < 6; k++) { const i = pre + Math.round(sr * (0.004 + R() * 0.05)); d[i] += (0.25 + R() * 0.35) * (R() < 0.5 ? -1 : 1); }
    for (let i = 0; i < 64; i++) d[len - 1 - i] *= i / 64;
  }
  return buf;
}
function makeDrops(sr) {             // 4 s of stereo rain drops, looped under the rain hiss
  const R = rng(4242), L = Math.round(sr * 4), xf = Math.round(sr * 0.05), buf = newBuf(2, L, sr), tmp = [new Float32Array(L + xf), new Float32Array(L + xf)];
  for (let k = 0; k < 260; k++) {
    const t0 = Math.floor(R() * (L + xf - sr * 0.03)), pan = R(), amp = 0.15 + R() * R() * 0.6, f = 1800 + R() * 4200, dec = 0.004 + R() * 0.01;
    const n = Math.round(sr * dec * 6), w = TAU * f / sr;
    for (let i = 0; i < n; i++) { const v = Math.sin(w * i) * Math.exp(-i / (sr * dec)) * amp * Math.min(1, i / 8); tmp[0][t0 + i] += v * (1 - pan); tmp[1][t0 + i] += v * pan; }
  }
  for (let ch = 0; ch < 2; ch++) { const n = loopify(tmp[ch], xf); buf.copyToChannel(tmp[ch].subarray(0, n), ch); }
  return buf;
}

// ===================================================================================== instrument samples (JS synthesis)
// Each instrument is sampled at a few roots (octaves); a note plays the nearest root with playbackRate (<= 6 semitones).
export const INST = {
  piano: { sr: 32000, roots: [36, 48, 60, 72, 84], desc: 'felt piano: 12 stretched partials, two detuned strings, two-stage decay, hammer noise' },
  marimba: { sr: 32000, roots: [48, 60, 72, 84], desc: 'marimba: bar modes 1 : 3.93 : 9.2, mallet tick' },
  kalimba: { sr: 32000, roots: [60, 72, 84], desc: 'kalimba: tine modes 1 : 5.4 : 11.1, short bright decay' },
  bell: { sr: 32000, roots: [72, 84, 96], desc: 'celesta / glockenspiel bell: modes 1, 2, 2.76, 5.4, 8.93' },
  pluck: { sr: 32000, roots: [48, 60, 72], desc: 'harp / nylon guitar: Karplus-Strong string, soft excitation' },
  uke: { sr: 32000, roots: [60, 72], desc: 'ukulele: brighter, shorter Karplus-Strong string' },
  flute: { sr: 24000, roots: [60, 72, 84], desc: 'flute: 4 harmonics, breath noise, chiff, delayed vibrato' },
  pad: { sr: 22050, roots: [48, 60, 72], desc: 'warm pad: 3 detuned band-limited saws, slow attack' },
  bass: { sr: 22050, roots: [28, 40, 52], desc: 'soft bass: 4 harmonics, round pluck' },
  shaker: { sr: 32000, roots: [60], desc: 'shaker: high-passed noise grain' },
  tick: { sr: 32000, roots: [60], desc: 'wood tick: two damped modes + click' },
};
const BANK = {};
function addPartial(d, sr, f, amp, tau1, tau2, w2, att, ph = 0) {
  if (f <= 0 || f >= sr * 0.45) return;
  const w = TAU * f / sr, cw = Math.cos(w), sw = Math.sin(w), k1 = Math.exp(-1 / (tau1 * sr)), k2 = Math.exp(-1 / (tau2 * sr));
  let c = Math.cos(ph), s = Math.sin(ph), e1 = amp * (1 - w2), e2 = amp * w2;
  const na = Math.max(1, Math.round(att * sr)), stop = amp * 1e-4;
  for (let i = 0, n = d.length; i < n; i++) {
    d[i] += s * (e1 + e2) * (i < na ? i / na : 1);
    const nc = c * cw - s * sw; s = s * cw + c * sw; c = nc;
    if ((i & 1023) === 0) { const m = 1 / Math.sqrt(c * c + s * s); c *= m; s *= m; }
    e1 *= k1; e2 *= k2;
    if (i > na && e1 + e2 < stop) break;
  }
}
function finishBuf(d, sr, peak = 0.8, fin = 0.001, fout = 0.04) {
  let m = 0; for (let i = 0; i < d.length; i++) m += d[i]; m /= d.length;
  if (Math.abs(m) > 1e-6) for (let i = 0; i < d.length; i++) d[i] -= m;
  const ni = Math.max(1, Math.round(fin * sr)), no = Math.max(1, Math.round(fout * sr)), n = d.length;
  for (let i = 0; i < ni && i < n; i++) d[i] *= i / ni;
  for (let i = 0; i < no && i < n; i++) d[n - 1 - i] *= i / no;
  let p = 0; for (let i = 0; i < n; i++) p = Math.max(p, Math.abs(d[i]));
  if (p > 0) { const g = peak / p; for (let i = 0; i < n; i++) d[i] *= g; }
}
function onePole(fc, sr) { return 1 - Math.exp(-TAU * fc / sr); }
function ksString(d, sr, f, t60, bright, R) {          // Karplus-Strong; returns the true pitch (period N + 0.5)
  const N = Math.max(2, Math.round(sr / f - 0.5)), hz = sr / (N + 0.5), ring = new Float32Array(N);
  const a = onePole(Math.min(sr * 0.4, f * bright), sr); let y = 0, m = 0;
  for (let i = 0; i < N; i++) { y += a * ((R() * 2 - 1) - y); ring[i] = y; m += y; }
  m /= N; for (let i = 0; i < N; i++) ring[i] -= m;
  const rho = Math.pow(0.001, 1 / (t60 * hz)), lp = onePole(6500, sr); let idx = 0, o = 0;
  for (let i = 0; i < d.length; i++) {
    const cur = ring[idx], nx = (idx + 1) % N;
    ring[idx] = rho * 0.5 * (cur + ring[nx]); idx = nx;
    o += lp * (cur - o); d[i] = o;
  }
  return hz;
}
function renderInst(name, root) {
  const sr = INST[name].sr, f = midiHz(root), R = rng(root * 131 + name.charCodeAt(0) * 7 + name.length);
  let buf, d, hz = f;
  const mk = (secs) => { buf = newBuf(1, secs * sr, sr); d = buf.getChannelData(0); };
  const noiseBurst = (secs, fc, amp) => { const a = onePole(fc, sr), n = Math.round(secs * sr); let y = 0; for (let i = 0; i < n && i < d.length; i++) { y += a * ((R() * 2 - 1) - y); d[i] += y * amp * (1 - i / n) * (1 - i / n); } };
  switch (name) {
    case 'piano': {
      const T = clamp(3.4 * Math.pow(220 / f, 0.55), 0.8, 6); mk(Math.min(4.5, T * 1.2 + 0.3));
      for (let n = 1; n <= 12; n++) {
        const fn = f * n * Math.sqrt(1 + 0.00032 * n * n), amp = Math.pow(n, -1.5) * Math.exp(-fn / 4800), tau = T / (1 + 0.5 * (n - 1));
        addPartial(d, sr, fn, amp * 0.5, tau * 0.15, tau, 0.6, 0.003);
        addPartial(d, sr, fn * 1.0004, amp * 0.5, tau * 0.15, tau, 0.6, 0.003);
      }
      noiseBurst(0.014, Math.min(4000, f * 4), 0.05); finishBuf(d, sr, 0.8, 0.001, 0.08); break;
    }
    case 'marimba': {
      const T = clamp(0.9 * Math.pow(330 / f, 0.5), 0.3, 1.6); mk(T * 1.6 + 0.1);
      for (const [r, a, tm] of [[1, 1, 1], [3.93, 0.3, 0.3], [9.2, 0.1, 0.12]]) addPartial(d, sr, f * r, a, T * tm * 0.3, T * tm, 0.75, 0.0015);
      noiseBurst(0.004, 3000, 0.05); finishBuf(d, sr, 0.8, 0.0008, 0.05); break;
    }
    case 'kalimba': {
      const T = clamp(1.4 * Math.pow(440 / f, 0.4), 0.5, 2); mk(T * 1.4 + 0.1);
      for (const [r, a, tm] of [[1, 1, 1], [5.4, 0.25, 0.12], [11.1, 0.06, 0.05]]) addPartial(d, sr, f * r, a, T * tm * 0.25, T * tm, 0.8, 0.001);
      noiseBurst(0.003, 5000, 0.04); finishBuf(d, sr, 0.8, 0.0008, 0.05); break;
    }
    case 'bell': {
      const T = 1.8 * Math.pow(1046 / f, 0.3); mk(T * 1.3 + 0.1);
      for (const [r, a, tm] of [[1, 1, 1], [2.0, 0.18, 0.6], [2.76, 0.3, 0.4], [5.4, 0.12, 0.2], [8.93, 0.05, 0.1]]) addPartial(d, sr, f * r, a, T * tm * 0.2, T * tm, 0.85, 0.001);
      finishBuf(d, sr, 0.8, 0.0008, 0.06); break;
    }
    case 'pluck': {
      const t60 = clamp(3.2 * Math.pow(130 / f, 0.5), 1, 3.5); mk(Math.min(t60, 3.2));
      hz = ksString(d, sr, f, t60, 7, R); finishBuf(d, sr, 0.8, 0.002, 0.08); break;
    }
    case 'uke': {
      const t60 = 1.4 * Math.pow(261 / f, 0.4); mk(Math.min(t60, 1.8));
      hz = ksString(d, sr, f, t60, 11, R); finishBuf(d, sr, 0.8, 0.0015, 0.06); break;
    }
    case 'flute': {
      const dur = 2.8; mk(dur); let ph = 0, y = 0, y2 = 0; const a1 = onePole(f * 3, sr), a2 = onePole(f * 0.8, sr);
      for (let i = 0; i < d.length; i++) {
        const t = i / sr, vib = 1 + 0.005 * clamp((t - 0.25) / 0.4, 0, 1) * Math.sin(TAU * 5.2 * t);
        ph += TAU * f * vib / sr;
        const s = Math.sin(ph) + 0.22 * Math.sin(2 * ph) + 0.08 * Math.sin(3 * ph) + 0.03 * Math.sin(4 * ph);
        const env = t < 0.09 ? (t / 0.09) * (t / 0.09) : 1 - 0.12 * Math.min(1, (t - 0.09) / 0.4);
        const x = R() * 2 - 1; y += a1 * (x - y); y2 += a2 * (y - y2);
        d[i] = s * env * 0.6 + (y - y2) * env * (0.05 + 0.18 * Math.exp(-t / 0.05));
      }
      finishBuf(d, sr, 0.75, 0.002, 0.3); break;
    }
    case 'pad': {
      const dur = 9; mk(dur);
      for (const det of [-0.004, 0, 0.0035]) for (let n = 1; n <= 10; n++) addPartial(d, sr, f * n * (1 + det), Math.pow(n, -1.8), 1e6, 1e6, 1, 0.001, R() * TAU);
      const na = sr * 1.0, nr = sr * 1.8;
      for (let i = 0; i < d.length; i++) { const a = i < na ? 0.5 - 0.5 * Math.cos(Math.PI * i / na) : 1, r = d.length - i < nr ? 0.5 - 0.5 * Math.cos(Math.PI * (d.length - i) / nr) : 1; d[i] *= a * r; }
      finishBuf(d, sr, 0.6, 0.001, 0.01); break;
    }
    case 'bass': {
      const T = 1.5; mk(T * 1.6 + 0.2);
      for (const [n, a] of [[1, 1], [2, 0.45], [3, 0.18], [4, 0.07]]) addPartial(d, sr, f * n, a, T / Math.pow(n, 0.7) * 0.25, T / Math.pow(n, 0.7), 0.7, 0.008);
      finishBuf(d, sr, 0.8, 0.001, 0.06); break;
    }
    case 'shaker': {
      mk(0.16); const a = onePole(5000, sr); let lp1 = 0, lp2 = 0;
      for (let i = 0; i < d.length; i++) { const t = i / sr, x = R() * 2 - 1; lp1 += a * (x - lp1); const h = x - lp1; lp2 += a * (h - lp2); const env = t < 0.008 ? (t / 0.008) ** 2 : Math.exp(-(t - 0.008) / 0.035); d[i] = (h - lp2) * env; }
      finishBuf(d, sr, 0.7, 0.0005, 0.02); break;
    }
    case 'tick': {
      mk(0.12); addPartial(d, sr, 900, 1, 0.03, 0.03, 0, 0.0005); addPartial(d, sr, 1530, 0.5, 0.018, 0.018, 0, 0.0005); noiseBurst(0.003, 6000, 0.25);
      finishBuf(d, sr, 0.7, 0.0005, 0.02); hz = midiHz(60); break;
    }
  }
  return { buf, hz };
}
function nearestRoot(name, midi) { let best = INST[name].roots[0]; for (const r of INST[name].roots) if (Math.abs(r - midi) < Math.abs(best - midi)) best = r; return best; }
function bankGet(name, midi) {
  const key = name + nearestRoot(name, midi);
  return BANK[key] || (BANK[key] = renderInst(name, nearestRoot(name, midi)));
}
function bankKeys(names) { const out = []; for (const n of names) for (const r of INST[n].roots) out.push([n, r]); return out; }

// ===================================================================================== footsteps (JS synthesis)
export const SURFACES = ['grass', 'soil', 'sand', 'stone', 'wood', 'road', 'water', 'indoor', 'snow'];
const SURFACE_ALIAS = { rock: 'stone', cobble: 'stone', granite: 'stone', brick: 'stone', tile: 'stone', pebbles: 'road', gravel: 'road', asphalt: 'road', dirt: 'soil', moss: 'soil', meadow: 'grass', forest: 'soil', floor: 'indoor', carpet: 'indoor', planks: 'wood', deck: 'wood', splash: 'water' };
const STEP_SR = 32000, STEP_VARS = 4, STEPS = {};
function biq(type, f, q, sr) {          // RBJ biquad for the JS sample synthesis
  const w = TAU * f / sr, cs = Math.cos(w), al = Math.sin(w) / (2 * q); let b0, b1, b2;
  if (type === 'lp') { b0 = (1 - cs) / 2; b1 = 1 - cs; b2 = b0; } else if (type === 'hp') { b0 = (1 + cs) / 2; b1 = -(1 + cs); b2 = b0; } else { b0 = al; b1 = 0; b2 = -al; }
  const a0 = 1 + al, a1 = -2 * cs / a0, a2 = (1 - al) / a0; b0 /= a0; b1 /= a0; b2 /= a0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  return (x) => { const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; };
}
function stepRender(kind, v) {
  const sr = STEP_SR, R = rng(1000 + SURFACES.indexOf(kind) * 37 + v * 7), buf = newBuf(1, sr * 0.34, sr), d = buf.getChannelData(0);
  const j = (k = 0.12) => 1 + (R() - 0.5) * 2 * k;
  const nz = (o) => {                     // filtered noise grain: {t, att, dec, type, f, q, g, crackle}
    const flt = biq(o.type, o.f * j(), o.q || 0.8, sr), i0 = Math.round((o.t || 0) * sr * j(0.2)), n = Math.round((o.att + o.dec * 6) * sr), g = o.g * j(0.15);
    for (let i = 0; i < n && i0 + i < d.length; i++) {
      const t = i / sr, env = t < o.att ? t / o.att : Math.exp(-(t - o.att) / o.dec);
      let x = R() * 2 - 1; if (o.crackle) x = R() < o.crackle ? x * 3 : x * 0.25;
      d[i0 + i] += flt(x) * env * g;
    }
  };
  const tn = (o) => {                     // decaying sine with an exponential glide: {t, f0, f1, dec, g}
    const i0 = Math.round((o.t || 0) * sr), n = Math.round(o.dec * 7 * sr), f0 = o.f0 * j(0.08), f1 = (o.f1 || o.f0) * j(0.08); let ph = 0;
    for (let i = 0; i < n && i0 + i < d.length; i++) { const t = i / sr, f = f0 * Math.pow(f1 / f0, Math.min(1, t / (o.dec * 2))); ph += TAU * f / sr; d[i0 + i] += Math.sin(ph) * Math.exp(-t / o.dec) * Math.min(1, t / 0.002) * o.g; }
  };
  switch (kind) {
    case 'grass': nz({ att: 0.012, dec: 0.03, type: 'hp', f: 2000, g: 0.5, crackle: 0.25 }); nz({ t: 0.03, att: 0.005, dec: 0.02, type: 'bp', f: 3500, g: 0.3, crackle: 0.15 }); tn({ f0: 90, f1: 60, dec: 0.015, g: 0.25 }); nz({ att: 0.003, dec: 0.014, type: 'lp', f: 300, g: 0.3 }); break;
    case 'soil': tn({ f0: 110, f1: 65, dec: 0.02, g: 0.5 }); nz({ att: 0.003, dec: 0.017, type: 'lp', f: 500, g: 0.6 }); nz({ att: 0.002, dec: 0.013, type: 'bp', f: 1800, q: 1, g: 0.15, crackle: 0.3 }); break;
    case 'sand': nz({ att: 0.025, dec: 0.04, type: 'bp', f: 2200, q: 0.6, g: 0.35 }); nz({ att: 0.01, dec: 0.02, type: 'lp', f: 400, g: 0.3 }); tn({ f0: 90, f1: 60, dec: 0.017, g: 0.15 }); break;
    case 'stone': nz({ att: 0.001, dec: 0.008, type: 'bp', f: 2600, q: 1.5, g: 0.6 }); tn({ f0: 160, f1: 100, dec: 0.01, g: 0.4 }); tn({ f0: 1100, dec: 0.007, g: 0.08 }); nz({ t: 0.045, att: 0.001, dec: 0.005, type: 'bp', f: 3000, q: 2, g: 0.3 }); break;
    case 'wood': tn({ f0: 190, f1: 170, dec: 0.025, g: 0.45 }); tn({ f0: 420, f1: 400, dec: 0.017, g: 0.2 }); nz({ att: 0.001, dec: 0.007, type: 'bp', f: 1400, q: 1.5, g: 0.45 }); nz({ t: 0.05, att: 0.001, dec: 0.005, type: 'bp', f: 1800, q: 1.5, g: 0.2 }); break;
    case 'road': nz({ att: 0.002, dec: 0.017, type: 'bp', f: 2400, q: 0.8, g: 0.5, crackle: 0.4 }); tn({ f0: 120, f1: 80, dec: 0.013, g: 0.35 }); nz({ att: 0.002, dec: 0.01, type: 'lp', f: 600, g: 0.3 }); break;
    case 'water': nz({ att: 0.01, dec: 0.05, type: 'bp', f: 1000, q: 0.6, g: 0.6 }); nz({ att: 0.005, dec: 0.035, type: 'hp', f: 3000, g: 0.2, crackle: 0.2 }); tn({ t: 0.03, f0: 500, f1: 900, dec: 0.01, g: 0.12 }); tn({ t: 0.08, f0: 650, f1: 1100, dec: 0.01, g: 0.1 }); break;
    case 'indoor': tn({ f0: 120, f1: 80, dec: 0.017, g: 0.45 }); nz({ att: 0.002, dec: 0.013, type: 'lp', f: 700, g: 0.45 }); nz({ att: 0.001, dec: 0.005, type: 'bp', f: 1600, q: 1.2, g: 0.12 }); break;
    case 'snow': nz({ att: 0.02, dec: 0.04, type: 'lp', f: 3500, g: 0.5, crackle: 0.5 }); tn({ f0: 90, f1: 60, dec: 0.017, g: 0.15 }); break;
  }
  finishBuf(d, sr, 0.9, 0.0008, 0.03); normaliseLoudness(d, sr, -24, 0.89);
  return buf;
}
function stepsGet(kind) { return STEPS[kind] || (STEPS[kind] = Array.from({ length: STEP_VARS }, (_, v) => stepRender(kind, v))); }

// ===================================================================================== measuring (used by the bake and the tests)
export function analyse(d, sr, from = 0, to = d.length) {
  let peak = 0, sum = 0, mean = 0, jump = 0;
  const win = Math.max(1, Math.round(0.1 * sr)); let ws = 0, wmax = 0;
  for (let i = from; i < to; i++) {
    const x = d[i], a = Math.abs(x); if (a > peak) peak = a; sum += x * x; mean += x;
    if (i > from) jump = Math.max(jump, Math.abs(x - d[i - 1]));
    ws += x * x; if (i - from >= win) { const y = d[i - win]; ws -= y * y; } if (ws > wmax) wmax = ws;
  }
  const n = Math.max(1, to - from), rms = Math.sqrt(sum / n), mom = Math.sqrt(wmax / Math.min(win, n));
  let end = 0; for (let i = Math.max(from, to - 32); i < to; i++) end = Math.max(end, Math.abs(d[i]));
  const db = (x) => (x > 1e-9 ? 20 * Math.log10(x) : -180);
  return { peak, rms, rmsDb: db(rms), momDb: db(mom), dc: mean / n, start: Math.abs(d[from] || 0), end, jump };
}
function normaliseLoudness(d, sr, targetDb, peakCap) {   // set the loudest 100 ms to targetDb, never above peakCap
  const a = analyse(d, sr); if (a.peak <= 0) return 1;
  const g = Math.min(Math.pow(10, (targetDb - a.momDb) / 20), peakCap / a.peak);
  for (let i = 0; i < d.length; i++) d[i] *= g;
  return g;
}

// ===================================================================================== Web Audio recipe helpers
// Every helper starts its envelope at zero and ends it at (almost) zero before the node stops: no clicks.
let RND = Math.random;                       // the recipe's seeded random (set before each recipe runs)
function envG(c, dest, t, att, hold, rel, peak) {
  const g = c.createGain(), p = g.gain;
  p.setValueAtTime(0, t); p.linearRampToValueAtTime(peak, t + att);
  if (hold > 0) p.setValueAtTime(peak, t + att + hold);
  p.setTargetAtTime(0, t + att + hold, rel / 5);
  g.connect(dest); return g;
}
const endOf = (o) => (o.t || 0) + (o.att ?? 0.004) + (o.hold || 0) + (o.rel ?? 0.2) * 1.6 + 0.02;
function tone(c, dest, o) {                 // {type, f, f1, glide, t, att, hold, rel, peak, filt:[type,f,q], vib:[rate, depth]}
  const t = o.t || 0, att = o.att ?? 0.004, hold = o.hold || 0, rel = o.rel ?? 0.2, end = endOf(o);
  const osc = c.createOscillator(); osc.type = o.type || 'sine'; osc.frequency.setValueAtTime(o.f, t);
  if (o.f1) osc.frequency.exponentialRampToValueAtTime(o.f1, t + (o.glide ?? att + hold + rel * 0.6));
  if (o.vib) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = o.vib[0]; lg.gain.value = o.vib[1] * o.f; l.connect(lg).connect(osc.frequency); l.start(t); l.stop(end); }
  const g = envG(c, dest, t, att, hold, rel, o.peak ?? 0.5); let head = g;
  if (o.filt) { const bq = c.createBiquadFilter(); bq.type = o.filt[0]; bq.frequency.value = o.filt[1]; bq.Q.value = o.filt[2] ?? 1; bq.connect(g); head = bq; }
  osc.connect(head); osc.start(t); osc.stop(end);
}
function noise(c, dest, o) {                // {kind, filt, f, f1, glide, q, t, att, hold, rel, peak}
  const t = o.t || 0, att = o.att ?? 0.004, hold = o.hold || 0, rel = o.rel ?? 0.2;
  const s = c.createBufferSource(); s.buffer = noiseBufs()[o.kind || 'white']; s.loop = true;
  const bq = c.createBiquadFilter(); bq.type = o.filt || 'bandpass'; bq.frequency.setValueAtTime(o.f || 1000, t); bq.Q.value = o.q ?? 1;
  if (o.f1) bq.frequency.exponentialRampToValueAtTime(o.f1, t + (o.glide ?? att + hold + rel * 0.6));
  s.connect(bq).connect(envG(c, dest, t, att, hold, rel, o.peak ?? 0.5)); s.start(t, RND() * 4); s.stop(endOf(o));
}
function bell(c, dest, o) {                 // {f, t, peak, dec, parts:[[ratio, amp, decayMul]]}
  for (const [r, a, dm] of (o.parts || [[1, 1, 1], [2.76, 0.32, 0.4], [5.4, 0.12, 0.22], [8.93, 0.05, 0.12]])) tone(c, dest, { f: o.f * r, t: o.t, att: 0.002, rel: o.dec * dm, peak: o.peak * a });
}
function inst(c, dest, name, midi, t, vel = 0.6, dur = 0, rel = 0.15) {
  const e = bankGet(name, midi), s = c.createBufferSource(), rate = midiHz(midi) / e.hz; s.buffer = e.buf; s.playbackRate.value = rate;
  const g = c.createGain(); g.gain.setValueAtTime(vel, t); let end = t + e.buf.duration / rate;
  if (dur > 0 && t + dur < end) { g.gain.setTargetAtTime(0, t + dur, rel); end = Math.min(end, t + dur + rel * 7); }
  s.connect(g).connect(dest); s.start(t); s.stop(end + 0.01);
}
const VOWELS = { a: [820, 1250, 2800], e: [480, 1950, 2700], i: [330, 2350, 3050], o: [520, 880, 2600], u: [360, 760, 2450], m: [270, 1500, 2600] };
function voice(c, dest, o) {                // wordless formant voice: {t, pitch, base, breath, syl:[{v, to, s, d, p0, p1, p2, a}]}
  const t = o.t || 0, pitch = o.pitch || 1, f0 = (o.base || 250) * pitch, fs = Math.pow(pitch, 0.4) * 1.12;
  let last = 0; for (const s of o.syl) last = Math.max(last, s.s + s.d); const end = t + last + 0.25;
  const src = c.createOscillator(); src.type = 'sawtooth'; src.frequency.setValueAtTime(f0 * o.syl[0].p0, t);
  const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 5.6; lg.gain.value = f0 * 0.018; lfo.connect(lg).connect(src.frequency);
  const pre = c.createBiquadFilter(); pre.type = 'lowpass'; pre.frequency.value = 3200 * fs; pre.Q.value = 0.5; src.connect(pre);
  const nz = c.createBufferSource(); nz.buffer = noiseBufs().white; nz.loop = true;
  const ng = c.createGain(); ng.gain.value = o.breath ?? 0.08; nz.connect(ng);
  const env = c.createGain(); env.gain.setValueAtTime(0, t); env.connect(dest);
  const body = c.createBiquadFilter(); body.type = 'lowpass'; body.frequency.value = 500 * fs; const bg = c.createGain(); bg.gain.value = 0.12; pre.connect(body).connect(bg).connect(env);
  const fq = [], Q = [8, 11, 12], A = [1, 0.6, 0.28];
  for (let k = 0; k < 3; k++) {
    const bq = c.createBiquadFilter(); bq.type = 'bandpass'; bq.Q.value = Q[k]; bq.frequency.setValueAtTime(VOWELS[o.syl[0].v][k] * fs, t);
    const g = c.createGain(); g.gain.value = A[k] * 3; pre.connect(bq); ng.connect(bq); bq.connect(g).connect(env); fq.push(bq);
  }
  for (const s of o.syl) {
    const ts = t + s.s, V = VOWELS[s.v], p2 = s.p2 ?? s.p1;
    for (let k = 0; k < 3; k++) { fq[k].frequency.setTargetAtTime(V[k] * fs, ts, 0.012); if (s.to) fq[k].frequency.setTargetAtTime(VOWELS[s.to][k] * fs, ts + s.d * 0.35, s.d * 0.3); }
    src.frequency.setValueAtTime(f0 * s.p0, ts); src.frequency.linearRampToValueAtTime(f0 * s.p1, ts + s.d * (s.p2 ? 0.6 : 1));
    if (s.p2) src.frequency.linearRampToValueAtTime(f0 * p2, ts + s.d);
    env.gain.setTargetAtTime(s.a ?? 1, ts, 0.012); env.gain.setTargetAtTime(0, ts + s.d - 0.04, 0.025);
  }
  for (const n of [src, lfo, nz]) { n.start(t); n.stop(end); }
}

// ===================================================================================== the 45 effects
// cat: sfx | ui | voice ; db: loudness target of the loudest 100 ms (dBFS) after baking ; dur: seconds ; vars: baked
// variations ; loop: baked as a seamless loop (play with {loop:true}) ; live: re-synthesised when a pitch is given
// (character voices keep their vowel formants while the pitch changes).
const splashBody = (c, o, t, R, k = 1) => {
  noise(c, o, { kind: 'white', filt: 'lowpass', f: 4000, f1: 800, t, att: 0.005, rel: 0.35, peak: 0.6 * k });
  noise(c, o, { kind: 'pink', f: 900, q: 0.8, t, att: 0.01, rel: 0.25, peak: 0.4 * k });
  for (let i = 0; i < 6; i++) { const f = 400 + R() * 600; tone(c, o, { f, f1: f * 1.8, glide: 0.05, t: t + 0.05 + R() * 0.35, att: 0.003, rel: 0.05, peak: 0.12 * k }); }
  for (let i = 0; i < 5; i++) { const f = 1800 + R() * 1400; tone(c, o, { f, f1: f * 1.3, glide: 0.03, t: t + 0.15 + R() * 0.45, att: 0.002, rel: 0.03, peak: 0.07 * k }); }
};
const SFX = {
  door_open: { cat: 'sfx', db: -17, dur: 0.95, fn(c, o, t) {
    noise(c, o, { f: 2500, q: 2, t, att: 0.001, rel: 0.03, peak: 0.6 });
    tone(c, o, { type: 'sawtooth', f: 140, f1: 190, t: t + 0.06, att: 0.08, hold: 0.25, rel: 0.2, peak: 0.07, filt: ['bandpass', 900, 3], vib: [7, 0.04] });
    noise(c, o, { kind: 'pink', f: 400, f1: 900, q: 0.8, t: t + 0.05, att: 0.2, hold: 0.1, rel: 0.3, peak: 0.25 });
    tone(c, o, { f: 110, f1: 80, t: t + 0.55, att: 0.003, rel: 0.15, peak: 0.25 });
    noise(c, o, { filt: 'lowpass', f: 600, t: t + 0.55, att: 0.002, rel: 0.08, peak: 0.2 });
  } },
  door_close: { cat: 'sfx', db: -16, dur: 0.75, fn(c, o, t) {
    noise(c, o, { kind: 'pink', f: 900, f1: 400, q: 0.8, t, att: 0.12, rel: 0.15, peak: 0.25 });
    tone(c, o, { f: 95, f1: 60, t: t + 0.2, att: 0.002, rel: 0.22, peak: 0.6 });
    noise(c, o, { filt: 'lowpass', f: 500, t: t + 0.2, att: 0.002, rel: 0.1, peak: 0.35 });
    noise(c, o, { f: 3000, q: 2, t: t + 0.24, att: 0.001, rel: 0.02, peak: 0.5 });
    tone(c, o, { f: 1800, t: t + 0.24, att: 0.001, rel: 0.03, peak: 0.1 });
  } },
  pickup: { cat: 'sfx', db: -18, dur: 0.35, vars: 3, fn(c, o, t, R) {
    const v = 0.95 + R() * 0.1;
    tone(c, o, { f: 520 * v, f1: 1100 * v, glide: 0.07, t, att: 0.003, rel: 0.12, peak: 0.5 });
    tone(c, o, { type: 'triangle', f: 1560 * v, f1: 2200 * v, glide: 0.06, t: t + 0.05, att: 0.003, rel: 0.1, peak: 0.12 });
  } },
  place: { cat: 'sfx', db: -18, dur: 0.35, vars: 3, fn(c, o, t, R) {
    const v = 0.93 + R() * 0.14;
    tone(c, o, { f: 220 * v, f1: 140 * v, t, att: 0.002, rel: 0.12, peak: 0.55 });
    noise(c, o, { filt: 'lowpass', f: 900 * v, t, att: 0.001, rel: 0.06, peak: 0.3 });
    tone(c, o, { f: 700 * v, t, att: 0.001, rel: 0.04, peak: 0.08 });
  } },
  rotate: { cat: 'sfx', db: -22, dur: 0.3, fn(c, o, t) {
    for (let k = 0; k < 2; k++) { noise(c, o, { f: 3200, q: 3, t: t + k * 0.09, att: 0.001, rel: 0.015, peak: 0.45 }); tone(c, o, { f: 1200 + k * 200, t: t + k * 0.09, att: 0.001, rel: 0.04, peak: 0.12 }); }
  } },
  ui_click: { cat: 'ui', db: -24, dur: 0.09, fn(c, o, t) {
    tone(c, o, { f: 1900, f1: 1500, glide: 0.03, t, att: 0.001, rel: 0.035, peak: 0.5 });
    noise(c, o, { f: 4000, q: 1, t, att: 0.001, rel: 0.006, peak: 0.15 });
  } },
  ui_open: { cat: 'ui', db: -22, dur: 0.6, fn(c, o, t) { inst(c, o, 'marimba', 79, t, 0.7); inst(c, o, 'marimba', 84, t + 0.07, 0.8); } },
  ui_close: { cat: 'ui', db: -23, dur: 0.6, fn(c, o, t) { inst(c, o, 'marimba', 84, t, 0.7); inst(c, o, 'marimba', 79, t + 0.07, 0.75); } },
  coin: { cat: 'ui', db: -17, dur: 0.7, fn(c, o, t) {
    const P = [[1, 1, 1], [2.4, 0.3, 0.5], [4.1, 0.12, 0.3]];
    bell(c, o, { f: 987.8, t, peak: 0.4, dec: 0.08, parts: P }); bell(c, o, { f: 1318.5, t: t + 0.07, peak: 0.5, dec: 0.45, parts: P });
  } },
  ui_buy: { cat: 'ui', db: -16, dur: 1.4, fn(c, o, t) {
    const P = [[1, 1, 1], [2.4, 0.3, 0.5], [4.1, 0.12, 0.3]];
    bell(c, o, { f: 987.8, t, peak: 0.35, dec: 0.08, parts: P }); bell(c, o, { f: 1318.5, t: t + 0.07, peak: 0.45, dec: 0.35, parts: P });
    noise(c, o, { kind: 'pink', f: 2500, q: 0.7, t: t + 0.02, att: 0.04, rel: 0.12, peak: 0.08 });
    inst(c, o, 'bell', 88, t + 0.14, 0.4); inst(c, o, 'bell', 91, t + 0.22, 0.45); inst(c, o, 'marimba', 79, t + 0.22, 0.3);
  } },
  levelup: { cat: 'ui', db: -14, dur: 2.4, fn(c, o, t) {
    [72, 76, 79, 84].forEach((m, i) => { inst(c, o, 'marimba', m, t + i * 0.09, 0.55); inst(c, o, 'bell', m + 12, t + i * 0.09, 0.25); });
    for (const m of [84, 88, 91]) inst(c, o, 'bell', m, t + 0.38, 0.35);
    inst(c, o, 'piano', 60, t + 0.38, 0.35); inst(c, o, 'piano', 67, t + 0.38, 0.3);
    noise(c, o, { kind: 'pink', f: 500, f1: 3000, q: 0.8, t, att: 0.3, rel: 0.2, peak: 0.12 });
    for (let i = 0; i < 6; i++) inst(c, o, 'bell', [96, 100, 103, 108][i % 4], t + 0.45 + i * 0.07 + RND() * 0.03, 0.12 - i * 0.012);
  } },
  achievement: { cat: 'ui', db: -14, dur: 2.5, fn(c, o, t) {
    const stab = (ms, tt, v, d) => { for (const m of ms) { inst(c, o, 'piano', m, tt, v, d, 0.2); inst(c, o, 'marimba', m + 12, tt, v * 0.6); } };
    stab([60, 64, 67], t, 0.42, 0.14); stab([65, 69, 72], t + 0.16, 0.42, 0.14); stab([67, 71, 74], t + 0.32, 0.45, 0.14); stab([72, 76, 79, 84], t + 0.5, 0.5, 1.2);
    for (const m of [84, 88, 91, 96]) inst(c, o, 'bell', m, t + 0.5, 0.22);
    for (let i = 0; i < 8; i++) inst(c, o, 'bell', [96, 100, 103, 108][i % 4], t + 0.6 + i * 0.06 + RND() * 0.03, 0.1 - i * 0.008);
  } },
  notification: { cat: 'ui', db: -18, dur: 1.3, fn(c, o, t) { inst(c, o, 'bell', 81, t, 0.6); inst(c, o, 'marimba', 81, t, 0.3); inst(c, o, 'bell', 88, t + 0.14, 0.7); inst(c, o, 'marimba', 88, t + 0.14, 0.3); } },
  camera_mode: { cat: 'ui', db: -20, dur: 0.5, fn(c, o, t) {
    noise(c, o, { f: 3000, q: 1, t, att: 0.001, rel: 0.02, peak: 0.5 }); noise(c, o, { f: 1200, q: 3, t: t + 0.06, att: 0.001, rel: 0.03, peak: 0.3 });
    tone(c, o, { f: 1400, t, att: 0.001, rel: 0.02, peak: 0.1 }); noise(c, o, { f: 2500, q: 2, t: t + 0.12, att: 0.001, rel: 0.015, peak: 0.35 });
    tone(c, o, { type: 'triangle', f: 400, f1: 600, t: t + 0.14, att: 0.02, rel: 0.1, peak: 0.03 });
  } },
  page_turn: { cat: 'ui', db: -24, dur: 0.6, vars: 2, fn(c, o, t, R) {
    noise(c, o, { f: 2500, f1: 4500, q: 0.7, t, att: 0.1, hold: 0.1, rel: 0.2, peak: 0.3 });
    for (let k = 0; k < 6; k++) noise(c, o, { f: 4000, q: 1.5, t: t + 0.05 + k * 0.05 + R() * 0.02, att: 0.002, rel: 0.02, peak: 0.1 });
    noise(c, o, { kind: 'pink', filt: 'lowpass', f: 1500, t: t + 0.35, att: 0.004, rel: 0.06, peak: 0.2 });
  } },
  typing: { cat: 'ui', db: -26, dur: 0.15, vars: 4, fn(c, o, t, R) {
    noise(c, o, { f: 2500 + R() * 1000, q: 2.5, t, att: 0.001, rel: 0.012, peak: 0.5 });
    tone(c, o, { f: 600 + R() * 300, t, att: 0.001, rel: 0.02, peak: 0.15 }); noise(c, o, { filt: 'lowpass', f: 600, t, att: 0.001, rel: 0.02, peak: 0.25 });
  } },
  water_plant: { cat: 'sfx', db: -19, dur: 1.4, vars: 2, fn(c, o, t, R) {
    noise(c, o, { f: 1800, q: 1.2, t, att: 0.08, hold: 0.9, rel: 0.25, peak: 0.2 });
    for (let i = 0; i < 16; i++) noise(c, o, { f: 900 + R() * 1700, q: 6, t: t + R() * 1.1, att: 0.005, rel: 0.05, peak: 0.16 });
    for (let i = 0; i < 8; i++) { const f = 600 + R() * 800; tone(c, o, { f, f1: f * 1.5, glide: 0.03, t: t + R() * 1.1, att: 0.003, rel: 0.03, peak: 0.05 }); }
    noise(c, o, { kind: 'pink', filt: 'lowpass', f: 700, t: t + 0.05, att: 0.05, hold: 0.9, rel: 0.3, peak: 0.12 });
  } },
  dig: { cat: 'sfx', db: -17, dur: 0.5, vars: 3, fn(c, o, t, R) {
    noise(c, o, { f: 1500, f1: 900, q: 0.9, t, att: 0.01, hold: 0.05, rel: 0.12, peak: 0.35 });
    noise(c, o, { kind: 'brown', filt: 'lowpass', f: 400, t: t + 0.08, att: 0.003, rel: 0.15, peak: 0.7 });
    tone(c, o, { f: 120, f1: 70, t: t + 0.08, att: 0.003, rel: 0.12, peak: 0.3 });
    for (let i = 0; i < 6; i++) noise(c, o, { f: 3000, q: 2, t: t + 0.08 + R() * 0.17, att: 0.001, rel: 0.01, peak: 0.1 });
  } },
  plant_seed: { cat: 'sfx', db: -19, dur: 0.6, fn(c, o, t) {
    for (const s of [0, 0.16]) { noise(c, o, { kind: 'pink', filt: 'lowpass', f: 500, t: t + s, att: 0.003, rel: 0.06, peak: 0.4 }); tone(c, o, { f: 150, f1: 90, t: t + s, att: 0.002, rel: 0.08, peak: 0.25 }); }
    tone(c, o, { f: 700, f1: 1300, glide: 0.05, t: t + 0.34, att: 0.003, rel: 0.08, peak: 0.25 });
  } },
  harvest: { cat: 'sfx', db: -18, dur: 1.1, vars: 2, fn(c, o, t, R) {
    noise(c, o, { f: 2500, f1: 4000, q: 0.8, t, att: 0.06, hold: 0.05, rel: 0.12, peak: 0.3 });
    const v = 0.95 + R() * 0.1; tone(c, o, { f: 400 * v, f1: 900 * v, glide: 0.06, t: t + 0.14, att: 0.003, rel: 0.1, peak: 0.45 });
    noise(c, o, { f: 3500, q: 0.6, t: t + 0.18, att: 0.02, rel: 0.25, peak: 0.12 }); inst(c, o, 'bell', 84, t + 0.2, 0.25);
  } },
  cast: { cat: 'sfx', db: -18, dur: 0.95, fn(c, o, t) {
    noise(c, o, { kind: 'pink', f: 600, f1: 2400, q: 1.2, t, att: 0.18, rel: 0.2, peak: 0.5 });
    tone(c, o, { type: 'sawtooth', f: 2200, f1: 900, t: t + 0.1, att: 0.02, hold: 0.25, rel: 0.2, peak: 0.05, filt: ['bandpass', 3000, 2] });
    tone(c, o, { f: 900, f1: 1500, glide: 0.04, t: t + 0.72, att: 0.002, rel: 0.05, peak: 0.12 }); noise(c, o, { f: 1500, t: t + 0.72, att: 0.002, rel: 0.05, peak: 0.1 });
  } },
  bite: { cat: 'sfx', db: -16, dur: 0.5, fn(c, o, t) {
    tone(c, o, { f: 300, f1: 1000, glide: 0.04, t, att: 0.002, rel: 0.1, peak: 0.5 }); noise(c, o, { f: 1200, q: 1, t, att: 0.002, rel: 0.08, peak: 0.25 });
    tone(c, o, { f: 350, f1: 900, glide: 0.04, t: t + 0.18, att: 0.002, rel: 0.08, peak: 0.3 }); noise(c, o, { f: 2500, t: t + 0.18, att: 0.002, rel: 0.06, peak: 0.12 });
  } },
  reel: { cat: 'sfx', db: -20, dur: 1.125, loop: true, fn(c, o, t) {
    for (let i = 0; i < 24; i++) noise(c, o, { f: 3400, q: 4, t: t + i / 16, att: 0.001, rel: 0.012, peak: 0.45 });
    noise(c, o, { f: 700, q: 2, t, att: 0.05, hold: 1.5, rel: 0.1, peak: 0.06 });
  } },
  catch: { cat: 'sfx', db: -15, dur: 1.7, fn(c, o, t, R) {
    splashBody(c, o, t, R, 0.8);
    [72, 76, 79, 84].forEach((m, i) => inst(c, o, 'marimba', m, t + 0.25 + i * 0.07, 0.5)); inst(c, o, 'bell', 91, t + 0.55, 0.35);
  } },
  splash: { cat: 'sfx', db: -14, dur: 0.95, vars: 3, fn(c, o, t, R) { splashBody(c, o, t, R, 1); } },
  fish_escape: { cat: 'sfx', db: -17, dur: 1.3, fn(c, o, t, R) {
    splashBody(c, o, t, R, 0.5); tone(c, o, { f: 700, f1: 250, glide: 0.25, t: t + 0.1, att: 0.005, rel: 0.25, peak: 0.3 });
    inst(c, o, 'marimba', 76, t + 0.35, 0.35); inst(c, o, 'marimba', 72, t + 0.5, 0.32);
  } },
  cook_sizzle: { cat: 'sfx', db: -22, dur: 2.0, loop: true, fn(c, o, t, R) {
    noise(c, o, { f: 5000, q: 0.5, t, att: 0.1, hold: 2.3, rel: 0.1, peak: 0.25 });
    for (let i = 0; i < 70; i++) noise(c, o, { f: 2500 + R() * 4500, q: 3, t: t + R() * 2.25, att: 0.001, rel: 0.008, peak: 0.1 + R() * 0.25 });
  } },
  cook_bubble: { cat: 'sfx', db: -22, dur: 2.0, loop: true, fn(c, o, t, R) {
    for (let i = 0; i < 26; i++) { const f = 250 + R() * 350; tone(c, o, { f, f1: f * 2.2, glide: 0.04, t: t + R() * 2.2, att: 0.002, rel: 0.06, peak: 0.1 + R() * 0.2 }); }
    noise(c, o, { kind: 'brown', filt: 'lowpass', f: 400, t, att: 0.1, hold: 2.3, rel: 0.1, peak: 0.15 });
  } },
  cook_done: { cat: 'sfx', db: -16, dur: 1.7, fn(c, o, t) {
    bell(c, o, { f: 1568, t, peak: 0.45, dec: 0.9 }); bell(c, o, { f: 1568, t: t + 0.25, peak: 0.4, dec: 0.9 });
    inst(c, o, 'marimba', 79, t + 0.5, 0.45); inst(c, o, 'marimba', 84, t + 0.6, 0.5);
  } },
  eat: { cat: 'sfx', db: -18, dur: 0.8, vars: 2, fn(c, o, t, R) {
    for (const s of [0, 0.22, 0.44]) {
      const tt = t + s + R() * 0.03; noise(c, o, { f: 1800, q: 0.7, t: tt, att: 0.005, rel: 0.07, peak: 0.4 }); noise(c, o, { filt: 'lowpass', f: 300, t: tt, att: 0.003, rel: 0.05, peak: 0.25 });
      for (let k = 0; k < 4; k++) noise(c, o, { f: 3500, q: 2, t: tt + R() * 0.06, att: 0.001, rel: 0.01, peak: 0.12 });
    }
  } },
  drink: { cat: 'sfx', db: -19, dur: 0.85, fn(c, o, t) {
    for (const s of [0, 0.32]) { tone(c, o, { f: 240, f1: 160, glide: 0.12, t: t + s, att: 0.01, rel: 0.1, peak: 0.45, filt: ['lowpass', 800, 0.7] }); noise(c, o, { kind: 'pink', f: 500, q: 3, t: t + s, att: 0.005, rel: 0.08, peak: 0.2 }); }
    noise(c, o, { kind: 'pink', f: 1200, q: 0.7, t: t + 0.62, att: 0.05, rel: 0.15, peak: 0.08 });
  } },
  sit: { cat: 'sfx', db: -20, dur: 0.6, fn(c, o, t) {
    noise(c, o, { kind: 'pink', filt: 'lowpass', f: 400, t, att: 0.02, rel: 0.2, peak: 0.45 }); tone(c, o, { f: 110, f1: 70, t, att: 0.01, rel: 0.15, peak: 0.35 });
    tone(c, o, { type: 'sawtooth', f: 250, f1: 300, t: t + 0.1, att: 0.05, rel: 0.1, peak: 0.03, filt: ['bandpass', 1200, 4] });
  } },
  stand: { cat: 'sfx', db: -24, dur: 0.5, fn(c, o, t) { noise(c, o, { f: 2000, q: 0.6, t, att: 0.08, hold: 0.05, rel: 0.15, peak: 0.2 }); noise(c, o, { kind: 'pink', f: 800, q: 0.6, t, att: 0.1, rel: 0.15, peak: 0.15 }); } },
  jump: { cat: 'sfx', db: -20, dur: 0.4, fn(c, o, t) { noise(c, o, { kind: 'pink', f: 700, f1: 1800, q: 1, t, att: 0.05, rel: 0.12, peak: 0.3 }); tone(c, o, { f: 280, f1: 560, glide: 0.12, t, att: 0.005, rel: 0.12, peak: 0.25 }); } },
  land: { cat: 'sfx', db: -18, dur: 0.4, fn(c, o, t) {
    tone(c, o, { f: 130, f1: 55, t, att: 0.002, rel: 0.14, peak: 0.6 }); noise(c, o, { kind: 'pink', filt: 'lowpass', f: 700, t, att: 0.002, rel: 0.1, peak: 0.45 }); noise(c, o, { f: 2500, t, att: 0.002, rel: 0.04, peak: 0.12 });
  } },
  swim_stroke: { cat: 'sfx', db: -18, dur: 0.85, vars: 2, fn(c, o, t, R) {
    noise(c, o, { f: 700, f1: 1600, q: 0.8, t, att: 0.12, hold: 0.1, rel: 0.25, peak: 0.4 });
    for (let i = 0; i < 4; i++) { const f = 400 + R() * 500; tone(c, o, { f, f1: f * 1.6, glide: 0.04, t: t + 0.1 + R() * 0.3, att: 0.003, rel: 0.04, peak: 0.08 }); }
    for (let i = 0; i < 2; i++) tone(c, o, { f: 2200, f1: 2800, glide: 0.03, t: t + 0.5 + R() * 0.2, att: 0.002, rel: 0.03, peak: 0.05 });
  } },
  hug: { cat: 'voice', db: -19, dur: 0.9, live: true, fn(c, o, t, R, p) {
    voice(c, o, { t, pitch: p.pitch, breath: 0.06, syl: [{ v: 'm', to: 'u', s: 0, d: 0.5, p0: 1.0, p1: 1.12, p2: 0.95, a: 0.9 }] });
    noise(c, o, { f: 1500, q: 0.6, t: t + 0.05, att: 0.1, rel: 0.2, peak: 0.1 });
  } },
  greet: { cat: 'voice', db: -16, dur: 0.65, live: true, fn(c, o, t, R, p) {
    voice(c, o, { t, pitch: p.pitch, syl: [{ v: 'i', s: 0, d: 0.13, p0: 1.15, p1: 1.3, a: 0.9 }, { v: 'a', s: 0.15, d: 0.24, p0: 1.35, p1: 1.55, p2: 1.4, a: 1 }] });
  } },
  laugh_reaction: { cat: 'voice', db: -16, dur: 0.85, live: true, fn(c, o, t, R, p) {
    voice(c, o, { t, pitch: p.pitch, breath: 0.22, syl: [0, 1, 2, 3].map((k) => ({ v: 'a', s: k * 0.14, d: 0.1, p0: 1.4 - k * 0.06, p1: 1.3 - k * 0.06, a: 1 - k * 0.12 })) });
  } },
  surprise_reaction: { cat: 'voice', db: -15, dur: 0.55, live: true, fn(c, o, t, R, p) {
    voice(c, o, { t, pitch: p.pitch, breath: 0.1, syl: [{ v: 'o', s: 0, d: 0.3, p0: 1.05, p1: 1.75, a: 1 }] });
  } },
  sad_reaction: { cat: 'voice', db: -18, dur: 1.0, live: true, fn(c, o, t, R, p) {
    voice(c, o, { t, pitch: p.pitch, breath: 0.1, syl: [{ v: 'a', to: 'o', s: 0, d: 0.7, p0: 1.15, p1: 0.95, p2: 0.78, a: 0.9 }] });
  } },
  paint_brush: { cat: 'sfx', db: -22, dur: 0.75, vars: 2, fn(c, o, t, R) {
    noise(c, o, { f: 3000, f1: 2000, q: 0.5, t, att: 0.12, hold: 0.2, rel: 0.2, peak: 0.25 });
    for (let i = 0; i < 8; i++) noise(c, o, { f: 5000, q: 1, t: t + 0.05 + R() * 0.4, att: 0.002, rel: 0.015, peak: 0.06 });
  } },
  build_place: { cat: 'sfx', db: -17, dur: 1.3, fn(c, o, t) {
    tone(c, o, { f: 420, f1: 380, t, att: 0.001, rel: 0.08, peak: 0.45 }); tone(c, o, { f: 920, t, att: 0.001, rel: 0.04, peak: 0.15 }); noise(c, o, { f: 1500, q: 2, t, att: 0.001, rel: 0.03, peak: 0.3 });
    [96, 91, 100].forEach((m, i) => inst(c, o, 'bell', m, t + 0.1 + i * 0.06, 0.15));
  } },
  guitar_strum: { cat: 'sfx', db: -16, dur: 2.0, fn(c, o, t) { [43, 47, 50, 55, 59, 67].forEach((m, k) => inst(c, o, 'pluck', m, t + k * 0.018, 0.45 - k * 0.02)); } },
  sparkle: { cat: 'sfx', db: -19, dur: 1.8, vars: 2, fn(c, o, t, R) {
    const P = [84, 86, 88, 91, 93, 96, 98, 100];
    for (let i = 0; i < 9; i++) inst(c, o, 'bell', P[Math.floor(R() * P.length)], t + i * 0.07 + R() * 0.03, 0.3 - i * 0.022);
    tone(c, o, { f: 3000 + R() * 2000, t, att: 0.05, rel: 0.4, peak: 0.03 });
  } },
};
export const SFX_NAMES = Object.keys(SFX);
export const SFX_INFO = SFX;

async function bakeOne(name, R0, sr, seed, pitch = 1) {
  const L = R0.dur + (R0.loop ? 0.3 : 0.02), oc = new OfflineAudioContext(1, Math.ceil(L * sr), sr);
  RND = rng(seed); const t0 = performance.now();
  R0.fn(oc, oc.destination, 0, RND, { pitch });
  const buf = await oc.startRendering(), ms = performance.now() - t0, d = buf.getChannelData(0);
  const raw = analyse(d, sr);
  { const k = 1 - TAU * 18 / sr; let x1 = 0, y1 = 0; for (let i = 0; i < d.length; i++) { const x = d[i], y = x - x1 + k * y1; x1 = x; y1 = y; d[i] = y; } }   // DC blocker (18 Hz)
  let out = buf;
  if (R0.loop) { const n = loopify(d, Math.round(0.3 * sr)); out = newBuf(1, n, sr); out.copyToChannel(d.subarray(0, n), 0); }
  const od = out.getChannelData(0);
  if (!R0.loop) { const nf = Math.round(0.01 * sr); for (let i = 0; i < nf; i++) od[od.length - 1 - i] *= i / nf; }
  const g = normaliseLoudness(od, sr, R0.db, 0.89);
  return { buf: out, ms, raw, gain: g, fin: analyse(od, sr) };
}
async function bakeAll(sr, onEach) {
  const st = storeFor(sr);
  if (st.baking) return st.baking;
  st.baking = (async () => {
    for (const name of SFX_NAMES) {
      if (st.bakes.has(name)) continue;
      const R0 = SFX[name], list = [];
      for (let v = 0; v < (R0.vars || 1); v++) {
        const r = await bakeOne(name, R0, sr, 101 + v * 7919 + name.length * 13);
        list.push(r.buf); if (v === 0) { st.stats.set(name, { ...r.fin, rawPeak: r.raw.peak, rawMomDb: r.raw.momDb, renderMs: r.ms, dur: r.buf.duration, gain: r.gain }); R0.norm = r.gain; }
      }
      st.bakes.set(name, list); if (onEach) onEach(name);
    }
  })();
  return st.baking;
}

export function renderSamples() {          // renders every instrument root and footstep variation now; returns cost and memory
  const t0 = performance.now();
  for (const n of Object.keys(INST)) for (const r of INST[n].roots) bankGet(n, r);
  for (const s of SURFACES) stepsGet(s);
  let buffers = 0, bytes = 0;
  for (const k in BANK) { buffers++; bytes += BANK[k].buf.length * 4; }
  for (const k in STEPS) for (const b of STEPS[k]) { buffers++; bytes += b.length * 4; }
  return { ms: performance.now() - t0, buffers, bytes };
}
export const bakeStats = (sr) => storeFor(sr).stats;
export const bakedBuffers = (sr) => storeFor(sr).bakes;

// ===================================================================================== music: moods and the composer
const SCALE = [0, 2, 4, 5, 7, 9, 11];
const degMidi = (key, idx) => { const o = Math.floor(idx / 7); return key + 12 * o + SCALE[idx - o * 7]; };
const R4 = [[[0, 1], [1, 1], [2, 1.5], [3.5, 0.5]], [[0, 1.5], [1.5, 0.5], [2, 2]], [[0, 0.5], [0.5, 0.5], [1, 1], [2, 0.5], [2.5, 0.5], [3, 1]], [[0, 2], [2, 1], [3, 1]], [[0.5, 0.5], [1, 1], [2, 1], [3, 0.5], [3.5, 0.5]], [[0, 1], [1.5, 0.5], [2, 1], [3, 1]]];
const SLOW4 = [[[0, 2], [2, 2]], [[0, 1.5], [1.5, 0.5], [2, 2]], [[0, 3], [3, 1]], [[0, 1], [1, 1], [2, 2]], [[1, 1], [2, 2]], [[0, 2.5], [2.5, 0.5], [3, 1]]];
const R3 = [[[0, 2], [2, 1]], [[0, 1], [1, 1], [2, 1]], [[0, 1.5], [1.5, 0.5], [2, 1]], [[0, 0.5], [0.5, 0.5], [1, 2]], [[1, 1], [2, 1]]];
const CAD4 = [[[0, 1], [1, 3]], [[0, 4]], [[0, 0.5], [0.5, 0.5], [1, 3]], [[0, 2], [2, 2]]];
const CAD3 = [[[0, 3]], [[0, 1], [1, 2]]];
const RHY = { r4: R4, slow4: SLOW4, r3: R3 };
// comping: [beat, tone (index into the voicing, -1 all, 'D'/'U' strum), velocity, length in beats]
const COMP = {
  arp8: [[0, 0, 1, 1], [0.5, 1, 0.7, 0.8], [1, 2, 0.8, 0.8], [1.5, 3, 0.65, 0.6], [2, 0, 0.9, 1], [2.5, 2, 0.7, 0.8], [3, 1, 0.75, 0.8], [3.5, 2, 0.6, 0.6]],
  alberti: [[0, 0, 1, 0.5], [0.5, 2, 0.6, 0.5], [1, 1, 0.75, 0.5], [1.5, 2, 0.6, 0.5], [2, 0, 0.9, 0.5], [2.5, 2, 0.6, 0.5], [3, 1, 0.75, 0.5], [3.5, 2, 0.6, 0.5]],
  block2: [[0, -1, 1, 1.9], [2, -1, 0.8, 1.9]],
  offbeat: [[0.5, -1, 0.8, 0.35], [1.5, -1, 0.65, 0.35], [2.5, -1, 0.8, 0.35], [3.5, -1, 0.65, 0.35]],
  broken: [[0, 0, 1, 1.5], [1, 1, 0.7, 1], [1.5, 2, 0.7, 1], [2, 3, 0.8, 1.5], [3, 1, 0.65, 1]],
  sparse: [[0, -1, 0.9, 3.8]],
  rolled: [[0, 0, 1, 3.5], [0.25, 1, 0.8, 3.2], [0.5, 2, 0.8, 3], [0.75, 3, 0.7, 2.8]],
  strum: [[0, 'D', 1, 0.9], [1.5, 'U', 0.6, 0.5], [2.5, 'U', 0.65, 0.5], [3, 'D', 0.85, 0.9], [3.5, 'U', 0.5, 0.4]],
  waltz: [[1, -1, 0.7, 0.8], [2, -1, 0.6, 0.8]],
  arp3: [[0, 0, 1, 1], [0.5, 1, 0.7, 0.8], [1, 2, 0.8, 0.8], [1.5, 3, 0.7, 0.8], [2, 2, 0.75, 0.8], [2.5, 1, 0.6, 0.6]],
};
// bass: [beat, 'R' root | '5' fifth | 'A' approach to the next root, velocity, length in beats]
const BASS = {
  root: [[0, 'R', 1, 3.6]], root5: [[0, 'R', 1, 1.8], [2, '5', 0.8, 1.8]], walk: [[0, 'R', 1, 1.4], [1.5, 'R', 0.6, 0.5], [2, '5', 0.85, 1.4], [3.5, 'A', 0.6, 0.5]], waltzB: [[0, 'R', 1, 0.9]],
};
const PERC = { shaker8: [[0, 1], [0.5, 0.5], [1, 0.75], [1.5, 0.5], [2, 0.9], [2.5, 0.5], [3, 0.75], [3.5, 0.55]], tick: [[1, 0.6], [2.5, 0.4], [3, 0.6]] };
// chord tokens: scale degree + '' triad | '7' seventh | '9' add nine (all diatonic to the major key)
export const MOODS = {
  village: { name: 'Village', desc: 'F major, 96 bpm, light swing: piano / marimba melody, marimba comping, walking bass, shaker', key: 65, bpm: 96, beats: 4, swing: 0.56, bpc: 1, level: 0.74,
    progs: [['1', '5', '6', '4'], ['1', '3', '4', '5'], ['4', '5', '3', '6'], ['6', '4', '1', '5'], ['2', '5', '1', '1'], ['1', '4', '2', '5']],
    mel: { inst: ['piano', 'marimba'], lo: 69, hi: 88, vel: 0.62, rest: 0.18, rh: 'r4' }, comp: { inst: 'marimba', pats: ['arp8', 'offbeat', 'alberti'], vel: 0.36, lo: 57 },
    bass: { inst: 'bass', pats: ['root5', 'walk'], vel: 0.6, lo: 41 }, pad: { vel: 0.14, lo: 57 }, perc: { pats: ['shaker8'], vel: 0.16 }, spark: null, verb: 0.22 },
  home: { name: 'Home', desc: 'C major sevenths, 72 bpm: felt piano solo with a warm pad and celesta', key: 60, bpm: 72, beats: 4, swing: 0.5, bpc: 1, level: 1.05,
    progs: [['17', '47', '37', '67'], ['47', '5', '37', '6'], ['27', '5', '17', '17'], ['1', '6', '2', '5'], ['49', '5', '6', '17']],
    mel: { inst: ['piano'], lo: 67, hi: 84, vel: 0.55, rest: 0.25, rh: 'slow4' }, comp: { inst: 'piano', pats: ['broken', 'rolled', 'arp8'], vel: 0.27, lo: 53 },
    bass: { inst: 'piano', pats: ['root'], vel: 0.38, lo: 36 }, pad: { vel: 0.12, lo: 55 }, perc: null, spark: { p: 0.25, vel: 0.18 }, verb: 0.3 },
  meadow: { name: 'Meadow', desc: 'G major waltz, 108 bpm: flute melody over harp arpeggios', key: 67, bpm: 108, beats: 3, swing: 0.5, bpc: 1, level: 0.8,
    progs: [['1', '4', '1', '5'], ['1', '6', '4', '5'], ['4', '1', '5', '1'], ['6', '4', '5', '1'], ['1', '3', '4', '5']],
    mel: { inst: ['flute'], lo: 71, hi: 88, vel: 0.5, rest: 0.2, rh: 'r3' }, comp: { inst: 'pluck', pats: ['arp3', 'waltz'], vel: 0.42, lo: 55 },
    bass: { inst: 'bass', pats: ['waltzB'], vel: 0.55, lo: 43 }, pad: { vel: 0.13, lo: 59 }, perc: null, spark: { p: 0.2, vel: 0.15 }, verb: 0.28 },
  forest: { name: 'Forest', desc: 'D major add9 colours, 76 bpm: kalimba and flute, soft marimba, bell glints', key: 62, bpm: 76, beats: 4, swing: 0.5, bpc: 1, level: 1.23,
    progs: [['19', '47', '67', '4'], ['1', '5', '67', '49'], ['49', '19', '49', '5'], ['67', '49', '19', '5']],
    mel: { inst: ['kalimba', 'flute'], lo: 69, hi: 86, vel: 0.5, rest: 0.3, rh: 'slow4' }, comp: { inst: 'marimba', pats: ['broken', 'arp8', 'sparse'], vel: 0.28, lo: 57 },
    bass: { inst: 'bass', pats: ['root'], vel: 0.45, lo: 38 }, pad: { vel: 0.15, lo: 57 }, perc: null, spark: { p: 0.35, vel: 0.14 }, verb: 0.38 },
  mountain: { name: 'Mountain', desc: 'B-flat major, 66 bpm, two bars per chord: open flute over harp and a wide pad', key: 58, bpm: 66, beats: 4, swing: 0.5, bpc: 2, level: 1.12,
    progs: [['1', '4', '1', '5'], ['1', '6', '4', '1'], ['4', '1', '5', '1'], ['19', '49', '6', '5']],
    mel: { inst: ['flute'], lo: 70, hi: 89, vel: 0.48, rest: 0.3, rh: 'slow4' }, comp: { inst: 'pluck', pats: ['arp8', 'rolled'], vel: 0.3, lo: 58 },
    bass: { inst: 'bass', pats: ['root'], vel: 0.45, lo: 34 }, pad: { vel: 0.2, lo: 58 }, perc: null, spark: { p: 0.3, vel: 0.16 }, verb: 0.45 },
  lake: { name: 'Lake', desc: 'E-flat major sevenths, 64 bpm: flowing piano arpeggios, pad and glass bells', key: 63, bpm: 64, beats: 4, swing: 0.5, bpc: 1, level: 1.26,
    progs: [['17', '67', '47', '5'], ['1', '3', '6', '4'], ['4', '5', '1', '6'], ['27', '5', '17', '47']],
    mel: { inst: ['piano'], lo: 70, hi: 87, vel: 0.5, rest: 0.25, rh: 'slow4' }, comp: { inst: 'piano', pats: ['arp8', 'rolled'], vel: 0.26, lo: 55 },
    bass: { inst: 'bass', pats: ['root'], vel: 0.42, lo: 39 }, pad: { vel: 0.16, lo: 58 }, perc: null, spark: { p: 0.35, vel: 0.16 }, verb: 0.42 },
  beach: { name: 'Beach', desc: 'A major, 104 bpm, swing: marimba / kalimba melody, ukulele strums, walking bass, shaker', key: 57, bpm: 104, beats: 4, swing: 0.58, bpc: 1, level: 0.92,
    progs: [['1', '4', '5', '4'], ['1', '6', '4', '5'], ['4', '1', '5', '1'], ['1', '5', '6', '4']],
    mel: { inst: ['marimba', 'kalimba'], lo: 69, hi: 86, vel: 0.6, rest: 0.2, rh: 'r4' }, comp: { inst: 'uke', pats: ['strum'], vel: 0.36, lo: 57 },
    bass: { inst: 'bass', pats: ['walk', 'root5'], vel: 0.6, lo: 40 }, pad: { vel: 0.08, lo: 57 }, perc: { pats: ['shaker8', 'tick'], vel: 0.18 }, spark: null, verb: 0.2 },
  night: { name: 'Night', desc: 'D-flat major, 58 bpm, two bars per chord: sparse piano, pad, soft celesta', key: 61, bpm: 58, beats: 4, swing: 0.5, bpc: 2, level: 1.2,
    progs: [['17', '47', '67', '5'], ['47', '37', '67', '27'], ['17', '67', '47', '49']],
    mel: { inst: ['piano'], lo: 68, hi: 84, vel: 0.42, rest: 0.4, rh: 'slow4' }, comp: { inst: 'piano', pats: ['rolled', 'sparse'], vel: 0.22, lo: 53 },
    bass: { inst: 'piano', pats: ['root'], vel: 0.3, lo: 37 }, pad: { vel: 0.17, lo: 56 }, perc: null, spark: { p: 0.3, vel: 0.12 }, verb: 0.45 },
};
export const MOOD_NAMES = Object.keys(MOODS);
function moodInstruments(D) { const s = new Set([...D.mel.inst, D.comp.inst, D.bass.inst]); if (D.pad) s.add('pad'); if (D.perc) { s.add('shaker'); s.add('tick'); } if (D.spark) s.add('bell'); return [...s]; }
function chordOf(D, tok) {
  D.chords = D.chords || {};
  let c = D.chords[tok]; if (c) return c;
  const deg = +tok[0] - 1, ext = tok.slice(1), degs = [deg, deg + 2, deg + 4];
  if (ext === '7') degs.push(deg + 6); if (ext === '9') degs.push(deg + 8);
  c = D.chords[tok] = { deg, degs: degs.map((x) => mod(x, 7)), pcs: degs.map((x) => mod(degMidi(D.key, x), 12)) };
  return c;
}
function voiceChord(pcs, lo, prev) {
  let best = null, bc = 1e9; const n = pcs.length;
  for (let r = 0; r < n; r++) {
    const v = [lo + mod(pcs[r] - lo, 12)];
    for (let k = 1; k < n; k++) { let x = v[k - 1] + mod(pcs[(r + k) % n] - v[k - 1], 12); if (x === v[k - 1]) x += 12; v.push(x); }
    let cost = 0;
    if (prev && prev.length === n) for (let k = 0; k < n; k++) cost += Math.abs(v[k] - prev[k]); else cost = Math.abs((v[0] + v[n - 1]) / 2 - (lo + 7)) * 3;
    cost += Math.max(0, v[n - 1] - (lo + 16)) * 2;
    if (cost < bc) { bc = cost; best = v; }
  }
  return best;
}
function nearestIn(idx, degs, bias = 1) {
  for (let k = 0; k < 7; k++) for (const sg of bias >= 0 ? [1, -1] : [-1, 1]) { const j = idx + sg * k; if (degs.includes(mod(j, 7))) return j; }
  return idx;
}
const pickOf = (list, R) => list[Math.floor(R() * list.length) % list.length];

// ===================================================================================== ambience tables
const AMB = {           // per music area: layer levels (0..1) and event rates (per minute)
  village: { wind: 0.14, murmur: 0.9, crick: 0.5, birds: 10, chatter: 10, set: 'town' },
  home: { wind: 0.16, murmur: 0.3, crick: 0.9, birds: 12, chatter: 3, set: 'town' },
  meadow: { wind: 0.32, murmur: 0, crick: 1, birds: 18, set: 'meadow', frog: 0.6 },
  forest: { wind: 0.24, murmur: 0, crick: 0.8, birds: 22, set: 'forest', owl: 2, wood: 1.2 },
  mountain: { wind: 0.85, murmur: 0, crick: 0.3, birds: 6, set: 'mountain', hawk: 1.2 },
  lake: { wind: 0.3, murmur: 0, crick: 0.9, birds: 12, set: 'lake', frog: 1.2 },
  beach: { wind: 0.55, murmur: 0.15, crick: 0.25, birds: 3, set: 'town', gull: 6 },
};
const BIRDSETS = { town: { chirp: 4, whistle2: 2, warble: 1 }, meadow: { chirp: 3, warble: 2, whistle2: 2, trill: 3 }, forest: { chirp: 3, warble: 3, whistle2: 2, trill: 2, coo: 2 }, lake: { chirp: 2, warble: 2, whistle2: 1, trill: 1 }, mountain: { whistle2: 2, chirp: 1, trill: 1 } };
// base: layer level next to it; ref/range: distance falloff (m); loud: the layer's measured RMS at level 1 (test.html solo table)
const WATER = { lake: { base: 1.2, ref: 6, range: 45, loud: 0.043 }, river: { base: 1.0, ref: 7, range: 45, loud: 0.067 }, sea: { base: 0.9, ref: 14, range: 120, loud: 0.094 }, falls: { base: 0.7, ref: 18, range: 170, loud: 0.172 }, fountain: { base: 1.4, ref: 4, range: 32, loud: 0.056 } };
const WATER_ALIAS = { pond: 'lake', stream: 'river', waterfall: 'falls', ocean: 'sea' };
export const AMBIENCE_LAYERS = ['wind', 'murmur', 'crickets', 'rain', 'lake', 'river', 'sea', 'falls', 'fountain'];
export const AMBIENCE_EVENTS = ['bird (chirp, warble, whistle2, trill, coo)', 'gull', 'hawk', 'owl', 'frog', 'woodpecker', 'chatter', 'lake lap', 'sea wave', 'river gurgle'];
const waterAtt = (kind, d) => { const W = WATER[kind]; return W.base * W.ref / (W.ref + d) * Math.sqrt(clamp(1 - d / W.range, 0, 1)); };
// The water the player hears loudest from (x, z): pass the terrain module's { curves, coastZ } (world/terrain.js) so this
// file does not import three.js. Returns one shared object { kind, distance } (no allocation) or null. Call it a few
// times a second, not every frame, and hand the result to setScene({ nearWater }).
const NW = { kind: 'lake', distance: 0 };
export function nearWaterAt(x, z, terrain = {}) {
  let best = null, ba = 0, bd = 0;
  const take = (kind, d) => { d = Math.max(0, d); const a = waterAtt(kind, d) * WATER[kind].loud; if (a > ba) { ba = a; best = kind; bd = d; } };   // compare what you would hear
  const ex = (x - LAKE.x) / LAKE.rx, ez = (z - LAKE.z) / LAKE.rz; take('lake', (Math.hypot(ex, ez) - 1) * Math.min(LAKE.rx, LAKE.rz));
  take('lake', Math.hypot(x - POND.x, z - POND.z) - POND.r);
  take('fountain', Math.hypot(x - FOUNTAIN.x, z - FOUNTAIN.z) - FOUNTAIN.r);
  take('falls', Math.hypot(x - WATERFALL.x, z - WATERFALL.z) - WATERFALL.width / 2);
  if (terrain.coastZ) take('sea', terrain.coastZ(x) - z);
  if (terrain.curves) for (const n of terrain.curves.near(x, z, 45)) if (n.data && (n.data.kind === 'river' || n.data.kind === 'stream')) take('river', n.d - (n.w || 0) / 2);
  if (!best) return null;
  NW.kind = best; NW.distance = bd; return NW;
}
const AREA_MOOD = Object.fromEntries(AREAS.map((a) => [a.id, a.music]));
const smooth01 = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
function nightness(h) { return h >= 20.5 || h < 4.5 ? 1 : h >= 19.5 ? smooth01(h - 19.5) : h < 5.5 ? 1 - smooth01(h - 4.5) : 0; }
function birdTime(h) { if (h < 4.5 || h >= 20.5) return 0; if (h < 6) return 1.8 * smooth01((h - 4.5) / 1.5); if (h < 7.5) return 1.8; if (h < 9) return 1.8 - 0.8 * smooth01((h - 7.5) / 1.5); if (h < 17.5) return 1; if (h < 19.5) return 1 - 0.4 * smooth01((h - 17.5) / 2); return 0.6 * (1 - smooth01(h - 19.5)); }
function townTime(h) { if (h < 6.5 || h >= 23) return 0.06; if (h < 8) return 0.06 + 0.94 * smooth01((h - 6.5) / 1.5); if (h < 20) return 1; return 1 - 0.94 * smooth01((h - 20) / 3); }

// ===================================================================================== createAudio
export function createAudio(opt = {}) {
  const AC = typeof window !== 'undefined' ? (window.AudioContext || window.webkitAudioContext) : null;
  const ctx = opt.context || new AC({ latencyHint: 'interactive' });
  const offline = typeof OfflineAudioContext !== 'undefined' && ctx instanceof OfflineAudioContext;
  const sr = ctx.sampleRate, store = storeFor(sr), LOOK = opt.lookahead ?? 0.5, quality = opt.quality || 'medium';
  const R = rng(opt.seed ?? ((Math.random() * 1e9) | 0)), bsr = bakeRate(quality, sr), bstore = storeFor(bsr);
  let started = false, muted = false, hidden = false, disposed = false, idc = 0;

  // ---------------------------------------------------------------- the mixing graph
  const master = ctx.createGain(); master.gain.value = 0.9;
  const dcCut = ctx.createBiquadFilter(); dcCut.type = 'highpass'; dcCut.frequency.value = 24; dcCut.Q.value = 0.6;
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -10; comp.knee.value = 8; comp.ratio.value = 6; comp.attack.value = 0.004; comp.release.value = 0.22;
  master.connect(dcCut).connect(comp).connect(ctx.destination);
  const irSecs = quality === 'low' ? 1.0 : 1.8;
  const verb = ctx.createConvolver(); verb.normalize = true; verb.buffer = store.ir[irSecs] || (store.ir[irSecs] = makeIR(sr, irSecs));
  const verbRet = ctx.createGain(); verbRet.gain.value = 0.6; verb.connect(verbRet).connect(master);
  const mkBus = (send) => { const g = ctx.createGain(), s = ctx.createGain(); s.gain.value = send; g.connect(master); g.connect(s).connect(verb); return { g, s }; };
  const musicB = mkBus(0.25), sfxB = mkBus(0.1), uiB = mkBus(0.06);
  const ambIn = ctx.createGain(), ambLP = ctx.createBiquadFilter(); ambLP.type = 'lowpass'; ambLP.frequency.value = 18000; ambLP.Q.value = 0.5;
  try { ambLP.frequency.automationRate = 'k-rate'; } catch (e) { /* a-rate */ }
  const ambB = { g: ctx.createGain(), s: ctx.createGain() }; ambIn.connect(ambLP).connect(ambB.g).connect(master); ambB.g.connect(ambB.s).connect(verb); ambB.s.gain.value = 0.12;
  const BASE = { music: 0.36, ambience: 0.75, sfx: 1, ui: 0.85 };   // music sits about 3 dB under the ambience beds' peaks and well under effects
  const vol = { music: 0.7, ambience: 0.8, sfx: 0.9, ui: 0.8 };
  let masterVol = 0.9, musicScene = 1, ambScene = 1;
  function applyLevels(tau = 0.15) {
    const now = ctx.currentTime;
    musicB.g.gain.setTargetAtTime(vol.music * BASE.music * musicScene, now, tau);
    ambB.g.gain.setTargetAtTime(vol.ambience * BASE.ambience * ambScene, now, tau);
    sfxB.g.gain.setTargetAtTime(vol.sfx * BASE.sfx, now, tau); uiB.g.gain.setTargetAtTime(vol.ui * BASE.ui, now, tau);
    master.gain.setTargetAtTime(muted ? 0 : masterVol, now, tau);
  }
  musicB.g.gain.value = vol.music * BASE.music; ambB.g.gain.value = vol.ambience * BASE.ambience; sfxB.g.gain.value = vol.sfx; uiB.g.gain.value = vol.ui * BASE.ui;

  // ---------------------------------------------------------------- voice pools (no per-frame allocation)
  function makePool(n, dest, kind, ref = 3, roll = 1.1) {
    const out = [];
    for (let i = 0; i < n; i++) {
      const g = ctx.createGain(); g.gain.value = 0; let p = null;
      if (kind === '3d') { p = ctx.createPanner(); p.panningModel = 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = ref; p.maxDistance = 150; p.rolloffFactor = roll; g.connect(p).connect(dest); }
      else if (kind === '2d') { p = ctx.createStereoPanner(); g.connect(p).connect(dest); }
      else g.connect(dest);
      out.push({ g, p, src: null, sub: null, start: 0, end: 0, id: 0 });
    }
    return out;
  }
  const P3 = makePool(quality === 'low' ? 8 : 12, sfxB.g, '3d'), P2 = makePool(8, sfxB.g, '2d'), PUI = makePool(6, uiB.g, '2d'), PSTEP = makePool(4, sfxB.g, '2d'), PAMB = makePool(quality === 'low' ? 6 : 10, ambIn, '3d', 12, 1);   // ambience: distant sources, gentle falloff
  let stolen = false;
  function grab(pool, t) {
    stolen = false; let old = null;
    for (const v of pool) { if (v.end <= t) return v; if (!old || v.start < old.start) old = v; }
    stolen = true; release(old, t); return old;
  }
  function release(v, t) {
    v.g.gain.cancelScheduledValues(t); v.g.gain.setTargetAtTime(0, t, 0.004);
    if (v.src) { try { v.src.stop(t + 0.03); } catch (e) { /* already stopped */ } v.src = null; }
    v.sub = null; v.end = t + 0.03;
  }
  function placeVoice(v, t, pos) {
    if (!v.p) return;
    if (v.p.positionX) { v.p.positionX.setValueAtTime(pos.x, t); v.p.positionY.setValueAtTime(pos.y ?? 1, t); v.p.positionZ.setValueAtTime(pos.z, t); }
    else v.p.setPosition(pos.x, pos.y ?? 1, pos.z);
  }

  // ---------------------------------------------------------------- listener
  const L = { x: 0, y: 1.6, z: 0 };
  function setListener(pos, facing = 0) {
    if (!pos) return;
    L.x = pos.x; L.y = pos.y ?? 1.6; L.z = pos.z;
    let fx, fz; if (typeof facing === 'number') { fx = -Math.sin(facing); fz = -Math.cos(facing); } else { fx = facing.x; fz = facing.z; }
    const l = ctx.listener;
    if (l.positionX) { l.positionX.value = L.x; l.positionY.value = L.y; l.positionZ.value = L.z; l.forwardX.value = fx; l.forwardY.value = 0; l.forwardZ.value = fz; l.upX.value = 0; l.upY.value = 1; l.upZ.value = 0; }
    else { l.setPosition(L.x, L.y, L.z); l.setOrientation(fx, 0, fz, 0, 1, 0); }
  }

  // ---------------------------------------------------------------- effects
  let lastVar = {};
  function voiceBake(name, pk) {             // one character pitch of one reaction, baked once (about 5 ms, off the main thread)
    const key = name + '@' + pk; let p = bstore.voicing.get(key);
    if (!p) { p = bakeOne(name, SFX[name], bsr, 101 + name.length * 13, pk).then((r) => { bstore.voices.set(key, r.buf); }); bstore.voicing.set(key, p); }
    return p;
  }
  function play(name, o = {}) {
    if (disposed || (!started && !offline)) return 0;
    const R0 = SFX[name]; if (!R0) { console.warn('meadowlight audio: no effect', name); return 0; }
    const pitch = o.pitch ?? 1, ownPitch = R0.live && Math.abs(pitch - 1) > 0.02, pk = Math.round(pitch * 20) / 20;
    let baked = bstore.bakes.get(name);
    if (ownPitch && baked) {                   // a character voice at its own pitch: its formants stay put; baked once per pitch
      const vb = bstore.voices.get(name + '@' + pk);
      if (!vb) { voiceBake(name, pk).then(() => play(name, o)).catch(() => {}); return 0; }   // plays a few ms later
      baked = [vb];
    }
    let t = ctx.currentTime + (o.delay || 0) + (offline ? 0 : 0.005);
    const pool = o.pos ? P3 : R0.cat === 'ui' ? PUI : P2, v = grab(pool, t); if (stolen) t += 0.015;
    const g = v.g.gain; g.cancelScheduledValues(t); g.setValueAtTime(o.volume ?? 1, t);
    if (o.pos) placeVoice(v, t, o.pos); else if (v.p) v.p.pan.setValueAtTime(o.pan || 0, t);
    let dur;
    if (baked) {
      let k = 0; if (baked.length > 1) { k = Math.floor(R() * baked.length); if (k === lastVar[name]) k = (k + 1) % baked.length; lastVar[name] = k; }
      const rate = ownPitch ? pitch / pk : pitch * (R0.cat === 'ui' || R0.live ? 1 : 0.97 + R() * 0.06);
      const b = baked[k], src = ctx.createBufferSource();
      src.buffer = b; src.playbackRate.value = rate; src.loop = !!(o.loop && R0.loop); src.connect(v.g); src.start(t);
      dur = src.loop ? 1e9 : b.duration / rate; if (!src.loop) src.stop(t + dur + 0.01);
      v.src = src; v.sub = null;
    } else {                     // live synthesis: only before the first bake has finished (the first second after unlock)
      const sub = ctx.createGain(); sub.gain.value = (R0.norm ?? 0.3) * (pitch > 1 ? Math.pow(pitch, -3) : 1); sub.connect(v.g);
      RND = R; R0.fn(ctx, sub, t, R, { pitch }); dur = R0.dur; v.src = null; v.sub = sub;
    }
    v.start = t; v.end = t + dur + 0.03; v.id = ++idc; return v.id;
  }
  function stop(id) {
    if (!id) return;
    const now = ctx.currentTime;
    for (const pool of [P3, P2, PUI]) for (const v of pool) if (v.id === id && v.end > now) { release(v, now); if (v.sub) v.sub = null; }
  }
  let stepSide = 1, lastStep = {};
  function step(surface, running = false) {
    if (disposed || (!started && !offline)) return;
    const kind = SURFACES.includes(surface) ? surface : SURFACE_ALIAS[surface] || 'grass';
    const vars = STEPS[kind]; if (!vars) { if (offline) stepsGet(kind); return; }
    const t = ctx.currentTime + (offline ? 0 : 0.003), v = grab(PSTEP, t);
    let k = Math.floor(R() * vars.length); if (k === lastStep[kind]) k = (k + 1) % vars.length; lastStep[kind] = k;
    const src = ctx.createBufferSource(), rate = (running ? 1.07 : 1) * (0.95 + R() * 0.1); src.buffer = vars[k]; src.playbackRate.value = rate;
    stepSide = -stepSide; v.p.pan.setValueAtTime(0.08 * stepSide, t);
    v.g.gain.cancelScheduledValues(t); v.g.gain.setValueAtTime(0.6 * (running ? 1.35 : 1) * (scene.indoor && kind !== 'indoor' && kind !== 'wood' ? 0.8 : 1), t);
    src.connect(v.g); src.start(t); src.stop(t + vars[k].duration / rate + 0.01); v.src = src; v.start = t; v.end = t + vars[k].duration / rate + 0.02;
  }

  // ---------------------------------------------------------------- music decks and the composer
  const decks = [];
  function makeDeck() {
    const out = ctx.createGain(); out.gain.value = 0; out.connect(musicB.g);
    const roles = {};
    for (const [role, n, pan] of [['mel', 6, 0.08], ['comp', 16, -0.18], ['bass', 4, 0], ['pad', 9, 0], ['perc', 6, 0.25], ['spark', 4, 0.3]]) {
      const g = ctx.createGain(), p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p).connect(out);
      roles[role] = { g, pool: makePool(n, g, 'plain').map((v) => ({ g: v.g, src: null, start: 0, end: 0 })) };
    }
    const dk = { out, roles, live: false, mood: null, def: null, st: null, stopAt: 0, R: Math.random, lastEnd: 0 };
    decks.push(dk); return dk;
  }
  function note(dk, role, name, midi, t, dur, vel, rel = 0.2) {
    const e = bankGet(name, midi), pool = dk.roles[role].pool; let v = null;
    for (const x of pool) if (x.end <= t) { v = x; break; }
    if (!v) return;                                   // polyphony cap per role: the note is dropped, never stolen mid-sound
    const rate = midiHz(midi) / e.hz, src = ctx.createBufferSource(); src.buffer = e.buf; src.playbackRate.value = rate; src.connect(v.g);
    const gp = v.g.gain; gp.setValueAtTime(vel, t);
    let end = t + e.buf.duration / rate; const off = t + dur;
    if (off < end) { gp.setTargetAtTime(0, off, rel); end = Math.min(end, off + rel * 6); }
    src.start(t); src.stop(end + 0.01); v.src = src; v.start = t; v.end = end + 0.02; if (v.end > dk.lastEnd) dk.lastEnd = v.end;
  }
  function startDeck(dk, mood, t, fade) {
    const D = MOODS[mood], Rd = rng((R() * 1e9) | 0);
    for (const r of Object.values(dk.roles)) for (const v of r.pool) { if (v.src && v.end > t) { try { v.src.stop(t); } catch (e) { /* stopped */ } } v.end = 0; v.src = null; v.g.gain.cancelScheduledValues(t); v.g.gain.setValueAtTime(0, t); }
    dk.mood = mood; dk.def = D; dk.R = Rd; dk.live = true; dk.stopAt = 0;
    const loIdx = Math.round((D.mel.lo - D.key) / 12 * 7), hiIdx = Math.round((D.mel.hi - D.key) / 12 * 7);
    dk.st = { next: t + 0.08, bar: 0, prog: pickOf(D.progs, Rd), progBar: 0, cycles: 0, pBar: 0, phrase: 'intro', phraseN: 0, compPat: D.comp.pats[0], bassPat: D.bass.pats[0], percPat: D.perc ? D.perc.pats : null,
      voicing: null, padV: null, lo: loIdx, hi: hiIdx, cur: Math.round((loIdx + hiIdx) / 2), dir: 1, motif: null, intensity: 0.95, melInst: D.mel.inst[0] };
    const lv = D.level ?? 1;
    dk.roles.mel.g.gain.value = lv; dk.roles.comp.g.gain.value = lv; dk.roles.bass.g.gain.value = lv; dk.roles.pad.g.gain.value = lv; dk.roles.perc.g.gain.value = lv; dk.roles.spark.g.gain.value = lv;
    const g = dk.out.gain; g.cancelScheduledValues(t); g.setValueAtTime(0, t); g.linearRampToValueAtTime(1, t + fade);
    musicB.s.gain.setTargetAtTime(D.verb, t, 1.2);
  }
  function nextPhrase(S, D, Rd) {
    const p = S.phrase;
    if (p === 'intro' || p === 'rest') return 'A';
    if (p === 'A') return Rd() < 0.65 ? 'A2' : 'B';
    if (p === 'A2') return Rd() < D.mel.rest ? 'rest' : Rd() < 0.5 ? 'B' : 'A';
    return Rd() < 0.55 ? 'A2' : Rd() < D.mel.rest * 1.5 ? 'rest' : 'A';
  }
  function freeNotes(S, D, Rd, ch, rh, cadence) {
    const out = [];
    for (let i = 0; i < rh.length; i++) {
      const [b, d] = rh[i], strong = b % (D.beats === 3 ? 3 : 2) === 0; let x;
      if (cadence && i === rh.length - 1) x = nearestIn(S.cur, [ch.degs[0], ch.degs[1]], -S.dir);
      else if (strong) x = nearestIn(S.cur + S.dir * (Rd() < 0.5 ? 1 : 2), ch.degs, S.dir);
      else x = S.cur + S.dir * (Rd() < 0.72 ? 1 : 2);
      if (x > S.hi) { x = S.cur - 1; S.dir = -1; } else if (x < S.lo) { x = S.cur + 1; S.dir = 1; }
      if (Rd() < 0.25) S.dir = -S.dir;
      S.cur = x; out.push([b, d, x]);
    }
    return out;
  }
  function motifNotes(S, ch) {
    const m = S.motif; let st = nearestIn(S.cur, ch.degs, 0);
    let mx = -99, mn = 99; for (const s of m.steps) { mx = Math.max(mx, s); mn = Math.min(mn, s); }
    if (st + mx > S.hi) st -= 7; if (st + mn < S.lo) st += 7;
    const out = m.rh.map((r, i) => [r[0], r[1], st + m.steps[i]]); S.cur = out[out.length - 1][2]; return out;
  }
  function scheduleBar(dk) {
    const S = dk.st, D = dk.def, Rd = dk.R, beat = 60 / D.bpm, barSec = beat * D.beats, t0 = S.next;
    const at = (b) => t0 + (Math.floor(b) + (b % 1 === 0.5 ? D.swing : b % 1)) * beat + (Rd() - 0.5) * 0.012;
    const progBars = S.prog.length * D.bpc;
    if (S.progBar >= progBars) {
      S.progBar = 0; S.cycles++;
      if (S.cycles >= 2 || Rd() < 0.3) { let p = pickOf(D.progs, Rd); if (p === S.prog) p = pickOf(D.progs, Rd); S.prog = p; S.cycles = 0; }
    }
    if (S.pBar >= 4) {
      S.pBar = 0; S.phraseN++; S.phrase = nextPhrase(S, D, Rd);
      S.compPat = pickOf(D.comp.pats, Rd); S.bassPat = pickOf(D.bass.pats, Rd);
      S.intensity = clamp(S.intensity + (Rd() - 0.5) * 0.16, 0.82, 1.06) * (S.phrase === 'rest' ? 0.97 : 1);
      if (S.phraseN % 6 === 0 && D.mel.inst.length > 1) S.melInst = D.mel.inst[(D.mel.inst.indexOf(S.melInst) + 1) % D.mel.inst.length];
    }
    const ci = Math.floor(S.progBar / D.bpc), ch = chordOf(D, S.prog[ci]), newChord = S.progBar % D.bpc === 0;
    const nx = chordOf(D, S.prog[(ci + 1) % S.prog.length]);
    if (newChord) S.voicing = voiceChord(ch.pcs, D.comp.lo, S.voicing);
    const I = S.intensity, V = S.voicing;
    // comping
    const crel = D.comp.inst === 'piano' ? 0.22 : 0.3;
    for (const [b, sel, vel, len] of COMP[S.compPat]) {
      if (b >= D.beats) continue;
      const tt = at(b), vv = vel * D.comp.vel * I, ds = len * beat;
      if (sel === -1) V.forEach((m, k) => note(dk, 'comp', D.comp.inst, m, tt + k * 0.006, ds, vv * 0.75, crel));
      else if (sel === 'D' || sel === 'U') { const n = V.length; for (let k = 0; k < n; k++) note(dk, 'comp', D.comp.inst, V[sel === 'D' ? k : n - 1 - k], tt + k * 0.014, ds, vv * (sel === 'D' ? 0.8 : 0.6), crel); }
      else note(dk, 'comp', D.comp.inst, V[sel % V.length], tt, ds, vv, crel);
    }
    // bass (from the second bar on)
    if (S.bar > 0) {
      const root = D.bass.lo + mod(ch.pcs[0] - D.bass.lo, 12), nroot = D.bass.lo + mod(nx.pcs[0] - D.bass.lo, 12);
      for (const [b, w, vel, len] of BASS[D.beats === 3 ? 'waltzB' : S.bassPat]) {
        if (!newChord && b === 0 && D.bpc > 1 && w === 'R' && len > 3) { note(dk, 'bass', D.bass.inst, root, at(b), len * beat, vel * D.bass.vel * I * 0.8, 0.25); continue; }
        const m = w === 'R' ? root : w === '5' ? root + 7 : nroot + (Rd() < 0.5 ? -1 : 2);
        note(dk, 'bass', D.bass.inst, m, at(b), len * beat, vel * D.bass.vel * I, 0.2);
      }
    }
    // pad
    if (D.pad && newChord) { S.padV = voiceChord(ch.pcs.slice(0, 3), D.pad.lo, S.padV); for (const m of S.padV) note(dk, 'pad', 'pad', m, t0 + 0.01, Math.min(D.bpc * barSec, 8.2), D.pad.vel * I, 0.45); }
    // percussion
    if (D.perc && S.phraseN > 0) for (const pn of S.percPat) for (const [b, vel] of PERC[pn]) if (b < D.beats) note(dk, 'perc', pn === 'tick' ? 'tick' : 'shaker', 60, at(b), 0.2, vel * D.perc.vel * I * (0.85 + Rd() * 0.3), 0.05);
    // melody
    if (S.phrase !== 'intro' && S.phrase !== 'rest') {
      const rhs = RHY[D.mel.rh], cads = D.beats === 3 ? CAD3 : CAD4, pb = S.pBar; let notes;
      if (pb === 3) notes = freeNotes(S, D, Rd, ch, pickOf(cads, Rd), true);
      else if (S.phrase === 'A' && pb === 0) { notes = freeNotes(S, D, Rd, ch, pickOf(rhs, Rd), false); S.motif = { rh: notes.map((n) => [n[0], n[1]]), steps: notes.map((n) => n[2] - notes[0][2]) }; }
      else if (S.motif && ((S.phrase === 'A2' && pb === 0) || (S.phrase === 'A' && pb === 2 && Rd() < 0.55))) notes = motifNotes(S, ch);
      else notes = freeNotes(S, D, Rd, ch, pickOf(rhs, Rd), false);
      const inst = S.melInst, rel = inst === 'flute' ? 0.1 : inst === 'piano' ? 0.28 : 0.3;
      for (const [b, d, idx] of notes) {
        const strong = b % (D.beats === 3 ? 3 : 2) === 0, m = degMidi(D.key, idx), tt = at(b), vv = D.mel.vel * I * (strong ? 1 : 0.82) * (0.92 + Rd() * 0.16);
        if (strong && d >= 1 && Rd() < 0.07) note(dk, 'mel', inst, degMidi(D.key, idx + 1), tt - 0.07, 0.07, vv * 0.55, 0.05);
        note(dk, 'mel', inst, m, tt, d * beat * 0.94, vv, rel);
      }
    }
    // celesta glints
    if (D.spark && S.phrase !== 'intro' && Rd() < D.spark.p) {
      const n = Rd() < 0.4 ? 2 : 1, grid = D.beats === 3 ? [0, 1, 1.5, 2] : [0, 1.5, 2, 2.5, 3];
      for (let k = 0; k < n; k++) { const pc = pickOf(ch.pcs, Rd); let m = 84 + mod(pc - 84, 12); if (Rd() < 0.4) m += 12; note(dk, 'spark', 'bell', m, at(pickOf(grid, Rd)), 1.5, D.spark.vel * I * (0.8 + Rd() * 0.3), 0.6); }
    }
    S.progBar++; S.pBar++; S.bar++; S.next += barSec;
  }
  let curMood = null, pendMood = null, pendSince = 0, forced = null;
  function crossTo(mood, now, fade) {
    const cur = decks.find((d) => d.live && !d.stopAt);
    if (cur && cur.mood === mood) return;
    let dk = decks.find((d) => d.live && d.stopAt && d.mood === mood);
    if (dk) { dk.stopAt = 0; const g = dk.out.gain; g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.linearRampToValueAtTime(1, now + fade); musicB.s.gain.setTargetAtTime(dk.def.verb, now, 1.2); }
    else {
      dk = decks.find((d) => !d.live && d.lastEnd < now) || (decks.length < 3 ? makeDeck() : decks.filter((d) => d !== cur).sort((a, b) => a.stopAt - b.stopAt)[0]);
      startDeck(dk, mood, now, fade);
    }
    if (cur) { cur.stopAt = now + fade + 0.1; const g = cur.out.gain; g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.linearRampToValueAtTime(0, now + fade); }
    curMood = mood;
  }
  const moodReady = (mood) => moodInstruments(MOODS[mood]).every((n) => INST[n].roots.every((r) => BANK[n + r]));

  // ---------------------------------------------------------------- ambience layers
  const NZ = noiseBufs();
  function srcLoop(buf, t) { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.start(t, R() * buf.duration); return s; }
  function filt(type, f, q = 0.7) {          // k-rate: slow LFOs and fades update the coefficients once per 128 samples, not per sample
    const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q;
    try { b.frequency.automationRate = 'k-rate'; b.Q.automationRate = 'k-rate'; b.gain.automationRate = 'k-rate'; b.detune.automationRate = 'k-rate'; } catch (e) { /* older browsers: a-rate */ }
    return b;
  }
  function gainN(v) { const g = ctx.createGain(); g.gain.value = v; return g; }
  function lfo(f, depth, param, t, type = 'sine') { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; const g = gainN(depth); o.connect(g).connect(param); o.start(t); return [o, g]; }
  const BUILD = {
    wind(out, t) {
      const s = srcLoop(NZ.brown, t), lp = filt('lowpass', 420, 0.5), gust = gainN(0.22), s2 = srcLoop(NZ.pink, t), bp = filt('bandpass', 900, 0.9), g2 = gainN(0.16);
      s.connect(lp).connect(gust).connect(out); s2.connect(bp).connect(g2).connect(gust);
      const l1 = lfo(0.055, 180, lp.frequency, t), l2 = lfo(0.13, 0.075, gust.gain, t), l3 = lfo(0.083, 350, bp.frequency, t);
      return { srcs: [s, s2, l1[0], l2[0], l3[0]], nodes: [lp, gust, bp, g2, l1[1], l2[1], l3[1]] };
    },
    murmur(out, t) {
      const s1 = srcLoop(NZ.pink, t), s2 = srcLoop(NZ.pink, t), b1 = filt('bandpass', 520, 1.5), b2 = filt('bandpass', 1350, 2.2), g2 = gainN(0.5), am = gainN(0.55), lp = filt('lowpass', 2200);
      s1.connect(b1).connect(am); s2.connect(b2).connect(g2).connect(am); am.connect(lp).connect(out);
      const l1 = lfo(3.1, 0.18, am.gain, t), l2 = lfo(4.7, 0.14, am.gain, t), l3 = lfo(0.37, 0.2, am.gain, t);
      return { srcs: [s1, s2, l1[0], l2[0], l3[0]], nodes: [b1, b2, g2, am, lp, l1[1], l2[1], l3[1]] };
    },
    crickets(out, t) {
      const srcs = [], nodes = [];
      for (const [f, r1, r2, lvl] of [[4400, 28, 1.6, 0.5], [4750, 31, 2.1, 0.3]]) {
        const o = ctx.createOscillator(); o.frequency.value = f; const gA = gainN(0), gB = gainN(0.5), lv = gainN(lvl);
        o.connect(gA).connect(gB).connect(lv).connect(out); o.start(t);
        const q1 = ctx.createOscillator(); q1.type = 'square'; q1.frequency.value = r1; const f1 = filt('lowpass', 120), d1 = gainN(0.5); q1.connect(f1).connect(d1).connect(gA.gain); q1.start(t);
        const q2 = ctx.createOscillator(); q2.type = 'square'; q2.frequency.value = r2; const f2 = filt('lowpass', 30), d2 = gainN(0.5); q2.connect(f2).connect(d2).connect(gB.gain); q2.start(t + R() * 0.3);
        srcs.push(o, q1, q2); nodes.push(gA, gB, lv, f1, d1, f2, d2);
      }
      return { srcs, nodes };
    },
    rain(out, t) {
      const s1 = srcLoop(NZ.white, t), h = filt('highpass', 1500), l = filt('lowpass', 8000), g1 = gainN(0.35), s2 = srcLoop(NZ.pink, t), l2 = filt('lowpass', 900), g2 = gainN(0.4);
      const s3 = srcLoop(dropsBuf(), t), h3 = filt('highpass', 600), g3 = gainN(0.6);
      s1.connect(h).connect(l).connect(g1).connect(out); s2.connect(l2).connect(g2).connect(out); s3.connect(h3).connect(g3).connect(out);
      return { srcs: [s1, s2, s3], nodes: [h, l, g1, l2, g2, h3, g3] };
    },
    lake(out, t) {
      const near = filt('lowpass', 6000), s1 = srcLoop(NZ.brown, t), b1 = filt('bandpass', 420, 0.8), lap = gainN(0.25), s2 = srcLoop(NZ.pink, t), b2 = filt('bandpass', 1700, 1.2), lap2 = gainN(0.05);
      s1.connect(b1).connect(lap).connect(near); s2.connect(b2).connect(lap2).connect(near); near.connect(out);
      return { srcs: [s1, s2], nodes: [near, b1, lap, b2, lap2], extra: { near, lap, lap2 } };
    },
    river(out, t) {
      const near = filt('lowpass', 6000), s1 = srcLoop(NZ.pink, t), b1 = filt('bandpass', 800, 0.5), g1 = gainN(0.7), s2 = srcLoop(NZ.white, t), b2 = filt('bandpass', 2400, 1.2), g2 = gainN(0.22);
      s1.connect(b1).connect(g1).connect(near); s2.connect(b2).connect(g2).connect(near); near.connect(out);
      const l1 = lfo(0.6, 500, b2.frequency, t), l2 = lfo(1.7, 0.08, g2.gain, t);
      return { srcs: [s1, s2, l1[0], l2[0]], nodes: [near, b1, g1, b2, g2, l1[1], l2[1]], extra: { near } };
    },
    sea(out, t) {
      const near = filt('lowpass', 8000), s1 = srcLoop(NZ.pink, t), lp = filt('lowpass', 500), wg = gainN(0.22), s2 = srcLoop(NZ.brown, t), l2 = filt('lowpass', 180), rg = gainN(0.35), s3 = srcLoop(NZ.white, t), h3 = filt('highpass', 2500), fg = gainN(0);
      s1.connect(lp).connect(wg).connect(near); s2.connect(l2).connect(rg).connect(near); s3.connect(h3).connect(fg).connect(near); near.connect(out);
      return { srcs: [s1, s2, s3], nodes: [near, lp, wg, l2, rg, h3, fg], extra: { near, lp, wg, fg } };
    },
    falls(out, t) {
      const near = filt('lowpass', 8000), s1 = srcLoop(NZ.white, t), l1 = filt('lowpass', 2600), g1 = gainN(0.5), s2 = srcLoop(NZ.brown, t), l2 = filt('lowpass', 220), g2 = gainN(0.9), s3 = srcLoop(NZ.pink, t), b3 = filt('bandpass', 600, 0.7), g3 = gainN(0.4);
      s1.connect(l1).connect(g1).connect(near); s2.connect(l2).connect(g2).connect(near); s3.connect(b3).connect(g3).connect(near); near.connect(out);
      const m = lfo(0.2, 0.08, g3.gain, t);
      return { srcs: [s1, s2, s3, m[0]], nodes: [near, l1, g1, l2, g2, b3, g3, m[1]], extra: { near } };
    },
    fountain(out, t) {
      const near = filt('lowpass', 8000), s1 = srcLoop(NZ.white, t), b1 = filt('bandpass', 3400, 0.6), f1 = gainN(0.45), s2 = srcLoop(NZ.pink, t), b2 = filt('bandpass', 1100, 0.8), f2 = gainN(0.3);
      s1.connect(b1).connect(f1).connect(near); s2.connect(b2).connect(f2).connect(near); near.connect(out);
      const m1 = lfo(7.3, 0.12, f1.gain, t), m2 = lfo(11.1, 0.08, f2.gain, t);
      return { srcs: [s1, s2, m1[0], m2[0]], nodes: [near, b1, f1, b2, f2, m1[1], m2[1]], extra: { near } };
    },
  };
  const LAYERS = {};
  for (const name of AMBIENCE_LAYERS) { const g = gainN(0); g.connect(ambIn); LAYERS[name] = { name, g, srcs: null, nodes: null, extra: null, target: 0, offAt: 0 }; }
  function layerTarget(Ly, v, now, tau) {
    if (v < 0.002) v = 0;
    if ((Ly.srcs && Math.abs(v - Ly.target) < Math.max(0.003, Ly.target * 0.04)) || (!Ly.srcs && v === 0)) return;
    Ly.target = v;
    if (v > 0 && !Ly.srcs) { const r = BUILD[Ly.name](Ly.g, now); Ly.srcs = r.srcs; Ly.nodes = r.nodes; Ly.extra = r.extra || null; Ly.g.gain.cancelScheduledValues(now); Ly.g.gain.setValueAtTime(0, now); }
    Ly.g.gain.setTargetAtTime(v, now, tau);
    if (v === 0) Ly.offAt = now + tau * 7;
  }
  function layerOff(Ly) { for (const s of Ly.srcs) { try { s.stop(); } catch (e) { /* stopped */ } s.disconnect(); } for (const n of Ly.nodes) n.disconnect(); Ly.srcs = Ly.nodes = Ly.extra = null; }

  // ---------------------------------------------------------------- ambience events (birds and friends)
  const EV = { bird: { next: 0, rate: 0 }, gull: { next: 0, rate: 0 }, hawk: { next: 0, rate: 0 }, owl: { next: 0, rate: 0 }, frog: { next: 0, rate: 0 }, woodpecker: { next: 0, rate: 0 }, chatter: { next: 0, rate: 0 }, lap: { next: 0, rate: 0 }, wave: { next: 0, rate: 0 }, gurgle: { next: 0, rate: 0 } };
  const EVN = Object.keys(EV);
  let birdSet = BIRDSETS.town, birdSetN = 0;
  const VP = { x: 0, y: 0, z: 0 };
  function ambVoice(t, dist, hmin, hmax, level, dur) {
    const a = R() * TAU, d = dist[0] + R() * (dist[1] - dist[0]);
    VP.x = L.x + Math.cos(a) * d; VP.z = L.z + Math.sin(a) * d; VP.y = L.y + hmin + R() * (hmax - hmin);
    const v = grab(PAMB, t); if (stolen) t += 0.015;
    v.g.gain.cancelScheduledValues(t); v.g.gain.setValueAtTime(level, t); placeVoice(v, t, VP);
    const sub = ctx.createGain(); sub.connect(v.g); v.sub = sub; v.src = null; v.start = t; v.end = t + dur; return [sub, t];
  }
  const BIRD = {
    chirp(o, t, k) { const n = 2 + Math.floor(R() * 4), f = (2600 + R() * 1600) * k, up = R() < 0.6; let tt = t; for (let i = 0; i < n; i++) { const ff = f * (1 + R() * 0.08); tone(ctx, o, { f: ff, f1: ff * (up ? 1.45 : 0.7), glide: 0.05, t: tt, att: 0.006, rel: 0.06 + R() * 0.04, peak: 0.35 }); tt += 0.09 + R() * 0.05; } return tt - t + 0.2; },
    warble(o, t, k) {
      const f = (3000 + R() * 1200) * k, dur = 0.6 + R() * 0.6, osc = ctx.createOscillator(); osc.frequency.setValueAtTime(f, t); osc.frequency.linearRampToValueAtTime(f * (0.9 + R() * 0.25), t + dur);
      const m = ctx.createOscillator(), mg = gainN(f * 0.12); m.frequency.value = 26 + R() * 14; m.connect(mg).connect(osc.frequency);
      osc.connect(envG(ctx, o, t, 0.03, dur, 0.1, 0.22)); osc.start(t); m.start(t); osc.stop(t + dur + 0.2); m.stop(t + dur + 0.2); return dur + 0.25;
    },
    whistle2(o, t, k) { const f = (3300 + R() * 500) * k; tone(ctx, o, { f, f1: f * 1.02, t, att: 0.02, hold: 0.18, rel: 0.08, peak: 0.3 }); tone(ctx, o, { f: f * 0.83, f1: f * 0.8, t: t + 0.32, att: 0.02, hold: 0.2, rel: 0.1, peak: 0.28 }); return 0.75; },
    trill(o, t, k) { const f = (3800 + R() * 900) * k, n = 8 + Math.floor(R() * 8), r = 0.055 + R() * 0.02; for (let i = 0; i < n; i++) { const ff = f * (1 - i * 0.006); tone(ctx, o, { f: ff, f1: ff * 1.15, glide: 0.02, t: t + i * r, att: 0.004, rel: 0.03, peak: 0.22 }); } return n * r + 0.1; },
    coo(o, t, k) { const f = (480 + R() * 80) * k; for (const [s, d, a, i] of [[0, 0.35, 0.5, 0], [0.5, 0.55, 0.8, 1], [1.15, 0.3, 0.5, 2], [1.55, 0.3, 0.45, 3]]) tone(ctx, o, { f: f * (i === 1 ? 1.06 : 1), f1: f * 0.94, t: t + s, att: 0.06, hold: d * 0.5, rel: d * 0.6, peak: a * 0.5, filt: ['lowpass', 1200, 0.5] }); return 2.2; },
  };
  function gullCall(o, t) {
    const n = 2 + Math.floor(R() * 3); let tt = t;
    for (let i = 0; i < n; i++) {
      const osc = ctx.createOscillator(); osc.type = 'sawtooth'; const k = 0.9 + R() * 0.2;
      osc.frequency.setValueAtTime(800 * k, tt); osc.frequency.exponentialRampToValueAtTime(1450 * k, tt + 0.08); osc.frequency.exponentialRampToValueAtTime(700 * k, tt + 0.32);
      const bp = filt('bandpass', 1600, 2.5); osc.connect(bp).connect(envG(ctx, o, tt, 0.02, 0.15, 0.12, 0.18)); osc.start(tt); osc.stop(tt + 0.4); tt += 0.38 + R() * 0.15;
    }
    return tt - t + 0.2;
  }
  function fireEvent(name, t) {
    const lvIn = scene.indoor ? 0.5 : 1;
    if (name === 'bird') {
      if (birdSetN <= 0) return; let x = R() * birdSetN, sp = 'chirp'; for (const k in birdSet) { x -= birdSet[k]; if (x <= 0) { sp = k; break; } }
      const [o, tt] = ambVoice(t, [9, 32], 3, 11, 0.55 * lvIn, 3); const len = BIRD[sp](o, tt, 0.88 + R() * 0.3); return len;
    }
    if (name === 'gull') { const [o, tt] = ambVoice(t, [15, 40], 8, 20, 3 * lvIn, 2.5); gullCall(o, tt); return; }
    if (name === 'hawk') { const [o, tt] = ambVoice(t, [35, 70], 25, 45, 4 * lvIn, 2); tone(ctx, o, { type: 'sawtooth', f: 2900, f1: 2300, glide: 1.1, t: tt, att: 0.05, hold: 0.7, rel: 0.3, peak: 0.2, filt: ['bandpass', 2600, 3], vib: [8, 0.02] }); return; }
    if (name === 'owl') { const [o, tt] = ambVoice(t, [20, 45], 6, 14, 0.4 * lvIn, 2.5); const f = 370 + R() * 40; for (const [s, d] of [[0, 0.35], [0.75, 0.18], [1.0, 0.45]]) tone(ctx, o, { f, f1: f * 0.94, t: tt + s, att: 0.06, hold: d * 0.4, rel: d * 0.5, peak: 0.5, filt: ['lowpass', 900, 0.5] }); return; }
    if (name === 'frog') { const [o, tt] = ambVoice(t, [8, 25], 0, 0.5, 1 * lvIn, 1.2); const k = 0.85 + R() * 0.3; for (let j = 0; j < 2; j++) for (let i = 0; i < 5; i++) tone(ctx, o, { type: 'sawtooth', f: 140 * k, f1: 120 * k, t: tt + j * 0.45 + i * 0.04, att: 0.004, rel: 0.03, peak: 1, filt: ['bandpass', 650, 3] }); return; }
    if (name === 'woodpecker') { const [o, tt] = ambVoice(t, [25, 50], 4, 10, 4 * lvIn, 1.6); const n = 10 + Math.floor(R() * 8); for (let i = 0; i < n; i++) { noise(ctx, o, { f: 1100, q: 4, t: tt + i / 16, att: 0.001, rel: 0.02, peak: 1.5 }); tone(ctx, o, { f: 700, t: tt + i / 16, att: 0.001, rel: 0.015, peak: 0.1 }); } return; }
    if (name === 'chatter') {
      const [o, tt] = ambVoice(t, [16, 38], 0, 1, 0.3 * lvIn, 1.5), n = 2 + Math.floor(R() * 3), vs = 'aeiou', syl = []; let s = 0;
      for (let i = 0; i < n; i++) { const d = 0.08 + R() * 0.1, p = 0.9 + R() * 0.4; syl.push({ v: vs[Math.floor(R() * 5)], s, d, p0: p, p1: p * (0.9 + R() * 0.25), a: 0.6 + R() * 0.4 }); s += d + 0.02 + R() * 0.06; }
      RND = R; voice(ctx, o, { t: tt, pitch: 0.75 + R() * 0.75, breath: 0.1, syl }); return;
    }
    if (name === 'lap') { const x = LAYERS.lake.extra; if (!x) return; const pk = 0.6 + R() * 0.5; x.lap.gain.setTargetAtTime(pk, t, 0.12); x.lap.gain.setTargetAtTime(0.2, t + 0.3, 0.4); x.lap2.gain.setTargetAtTime(0.18 * pk, t + 0.1, 0.08); x.lap2.gain.setTargetAtTime(0.04, t + 0.35, 0.3); return; }
    if (name === 'wave') {
      const x = LAYERS.sea.extra; if (!x) return; const pk = 0.75 + R() * 0.35;
      x.lp.frequency.setTargetAtTime(1100 + R() * 600, t, 0.9); x.wg.gain.setTargetAtTime(pk, t, 0.9);
      x.lp.frequency.setTargetAtTime(450, t + 2.4, 1.3); x.wg.gain.setTargetAtTime(0.22, t + 2.4, 1.4);
      x.fg.gain.setTargetAtTime(0.3 * pk, t + 2.2, 0.25); x.fg.gain.setTargetAtTime(0, t + 2.9, 0.9); return;
    }
    if (name === 'gurgle') { if (!LAYERS.river.srcs) return; const [o, tt] = ambVoice(t, [3, 9], 0, 0.3, 0.25 * lvIn * LAYERS.river.target, 0.4); const f = 300 + R() * 400; tone(ctx, o, { f, f1: f * 1.8, glide: 0.04, t: tt, att: 0.003, rel: 0.05, peak: 0.3 }); return; }
  }
  function runEvents(now) {
    for (const n of EVN) {
      const e = EV[n];
      if (e.rate <= 0) { e.next = 0; continue; }
      const mean = 60 / e.rate;
      if (e.next < now - 0.5) e.next = now + R() * mean;
      const regular = n === 'wave' || n === 'lap';         // waves and laps keep a rhythm; animals are random (Poisson)
      while (e.next < now + LOOK) {
        fireEvent(n, Math.max(e.next, now + 0.01));
        e.next += regular ? mean * (0.75 + R() * 0.5) : clamp(-Math.log(1 - R() * 0.999) * mean, mean * 0.25, mean * 2.5);
      }
    }
  }

  // ---------------------------------------------------------------- the scene mix
  const scene = { area: 'village', indoor: false, hour: 11, weather: 'sunny', nearWater: null, music: null };
  let nextMix = 0, mixDirty = true, solo = null;
  function setScene(s = {}) {
    if (s.area !== undefined) scene.area = s.area; if (s.indoor !== undefined) scene.indoor = !!s.indoor; if (s.hour !== undefined) scene.hour = mod(+s.hour, 24);
    if (s.weather !== undefined) scene.weather = s.weather; if (s.nearWater !== undefined) scene.nearWater = s.nearWater; if (s.music !== undefined) scene.music = s.music;
    mixDirty = true;
  }
  const areaMood = () => AREA_MOOD[scene.area] || (AMB[scene.area] ? scene.area : 'village');
  function wantedMood() { if (forced) return forced; if (scene.music && MOODS[scene.music]) return scene.music; return nightness(scene.hour) > 0.5 ? 'night' : areaMood(); }
  function applyMix(now, first) {
    const A = AMB[areaMood()], h = scene.hour, ind = scene.indoor, w = scene.weather, nt = nightness(h), tau = first ? 0.05 : 1.1;
    const wF = w === 'rain' ? 1.5 : w === 'cloudy' ? 1.25 : 1, bF = w === 'rain' ? 0.12 : w === 'cloudy' ? 0.7 : 1, rF = w === 'rain' ? 0.35 : 1;
    // indoor: muffle and lower the outside world, quieter music
    ambLP.frequency.setTargetAtTime(ind ? 700 : 18000, now, first ? 0.05 : 0.4);
    const ms = (ind ? 0.62 : 1) * (w === 'rain' ? 0.85 : 1), as = ind ? 0.8 : 1;
    if (Math.abs(ms - musicScene) > 0.001 || Math.abs(as - ambScene) > 0.001) { musicScene = ms; ambScene = as; applyLevels(first ? 0.05 : 0.8); }
    ambB.s.gain.setTargetAtTime(areaMood() === 'forest' ? 0.24 : areaMood() === 'mountain' ? 0.2 : 0.12, now, 1);
    if (vol.ambience < 0.001 || muted) {           // ambience off: stop every layer and event (no idle processing)
      for (const n of AMBIENCE_LAYERS) layerTarget(LAYERS[n], 0, now, 0.2);
      for (const n of EVN) EV[n].rate = 0;
    } else if (!solo) {
      const inF = (k) => (ind ? k : 1);
      layerTarget(LAYERS.wind, A.wind * wF * (1 - 0.2 * nt) * inF(0.15), now, tau);
      layerTarget(LAYERS.murmur, A.murmur * townTime(h) * rF * 0.6 * inF(0.25), now, tau);
      layerTarget(LAYERS.crickets, A.crick * nt * (w === 'rain' ? 0.3 : 1) * 0.16 * inF(0.4), now, tau);
      layerTarget(LAYERS.rain, w === 'rain' ? 0.42 * inF(0.85) : 0, now, tau);
      const nw = scene.nearWater, wk = nw ? (WATER_ALIAS[nw.kind] || nw.kind) : null;
      for (const k of ['lake', 'river', 'sea', 'falls', 'fountain']) {
        let v = 0;
        if (k === wk && WATER[k]) {
          const W = WATER[k], d = Math.max(0, nw.distance ?? 0), att = W.ref / (W.ref + d) * Math.sqrt(clamp(1 - d / W.range, 0, 1));
          v = W.base * att * 0.9 * inF(0.4);
          const Ly = LAYERS[k]; if (Ly.extra && Ly.extra.near) { const f = 900 + 14000 * Math.pow(att, 1.5); if (Math.abs(f - (Ly.nearF || 0)) > 200) { Ly.extra.near.frequency.setTargetAtTime(f, now, 0.5); Ly.nearF = f; } }
        }
        layerTarget(LAYERS[k], v, now, tau);
      }
      const bt = birdTime(h);
      birdSet = BIRDSETS[A.set] || BIRDSETS.town; birdSetN = 0; for (const k in birdSet) birdSetN += birdSet[k];
      const outF = ind ? 0.35 : 1;
      EV.bird.rate = A.birds * bt * bF * outF;
      EV.gull.rate = (A.gull || 0) * (1 - nt) * bF * outF;
      EV.hawk.rate = (A.hawk || 0) * (1 - nt) * bF * outF;
      EV.owl.rate = (A.owl || 0.8) * nt * (w === 'rain' ? 0.3 : 1) * outF;
      EV.frog.rate = (A.frog || 0) * 4 * (0.25 + 0.75 * nt) * rF * outF;
      EV.woodpecker.rate = (A.wood || 0) * bt * bF * outF;
      EV.chatter.rate = (A.chatter || 0) * townTime(h) * rF * (ind ? 0.2 : 1);
      EV.lap.rate = LAYERS.lake.target > 0 ? 30 : 0; EV.wave.rate = LAYERS.sea.target > 0 ? 7 : 0; EV.gurgle.rate = LAYERS.river.target > 0 ? 8 : 0;
    } else {                                      // test / audition override: exactly these layers and event rates
      birdSet = BIRDSETS[A.set] || BIRDSETS.town; birdSetN = 0; for (const k in birdSet) birdSetN += birdSet[k];
      for (const n of AMBIENCE_LAYERS) layerTarget(LAYERS[n], solo[n] || 0, now, tau);
      for (const n of EVN) EV[n].rate = solo[n] || 0;
    }
    // music mood with a little hysteresis at borders
    const want = wantedMood();
    if (want !== pendMood) { pendMood = want; pendSince = now; }
    if (pendMood !== curMood && (curMood === null || now - pendSince >= 1.5 || forced) && moodReady(pendMood)) crossTo(pendMood, now, curMood === null ? 1.5 : 4);
  }

  // ---------------------------------------------------------------- preparing samples (progressive in the live game)
  let queue = [];
  function queueAll() {
    const first = moodInstruments(MOODS[wantedMood()]);
    const rest = Object.keys(INST).filter((n) => !first.includes(n));
    queue = [...bankKeys(first), ...SURFACES.map((s) => ['step', s]), ...bankKeys(rest)].filter(([n, r]) => (n === 'step' ? !STEPS[r] : !BANK[n + r]));
  }
  function renderNext() {
    const it = queue.shift(); if (!it) return false;
    if (it[0] === 'step') stepsGet(it[1]); else bankGet(it[0], it[1]);
    if (!queue.length) bakeAll(bsr).catch((e) => console.error('meadowlight audio bake', e));
    return true;
  }
  function prepareVoice(pitch) {             // bake the five reactions for one character pitch ahead of time (optional)
    const pk = Math.round(pitch * 20) / 20;
    if (Math.abs(pk - 1) <= 0.02) return Promise.resolve();
    return Promise.all(SFX_NAMES.filter((n) => SFX[n].live).map((n) => voiceBake(n, pk)));
  }
  async function prepare() {                 // synchronous sample rendering + the effect bake (tests, loading screens)
    for (const n of Object.keys(INST)) for (const r of INST[n].roots) bankGet(n, r);
    for (const s of SURFACES) stepsGet(s);
    queue = []; await bakeAll(bsr);
  }

  // ---------------------------------------------------------------- lifecycle
  function onVis() { hidden = document.visibilityState === 'hidden'; refreshRun(); }
  if (!offline && typeof document !== 'undefined') document.addEventListener('visibilitychange', onVis);
  let muteTimer = 0;
  function refreshRun() {
    if (offline || disposed) return;
    const run = started && !hidden && !muted;
    if (run && ctx.state !== 'running') ctx.resume().catch(() => {});
    if (!run && ctx.state === 'running') { if (muted && !hidden) { clearTimeout(muteTimer); muteTimer = setTimeout(() => { if (muted) ctx.suspend(); }, 350); } else ctx.suspend(); }
  }
  function unlock() {
    if (disposed) return Promise.resolve();
    if (!started) { started = true; queueAll(); if (offline) { nextMix = 0; } }
    if (offline) return Promise.resolve();
    try { const b = ctx.createBuffer(1, 1, sr), s = ctx.createBufferSource(); s.buffer = b; s.connect(ctx.destination); s.start(); } catch (e) { /* iOS unlock trick only */ }
    refreshRun();
    return ctx.state === 'running' ? Promise.resolve() : ctx.resume().catch(() => {});
  }
  function update(dt = 0) {
    if (disposed) return;
    if (!offline && started) { if (queue.length) renderNext(); else if (!bstore.baking) bakeAll(bsr).catch((e) => console.error('meadowlight audio bake', e)); }
    if (!started) return;
    const now = ctx.currentTime;
    if (now >= nextMix || mixDirty) { applyMix(now, curMood === null && nextMix === 0); nextMix = now + 0.25; mixDirty = false; }
    const musicOn = vol.music * musicScene > 0.001 && !muted;   // a silent bus still costs CPU: do not schedule into it
    for (const dk of decks) {
      if (!dk.live) continue;
      if (!musicOn && !dk.stopAt) { dk.st.next = Math.max(dk.st.next, now + 0.05); continue; }
      if (dk.stopAt && now > dk.stopAt) { dk.live = false; continue; }
      if (dk.st.next < now) dk.st.next = now + 0.05;
      let guard = 0; while (dk.st.next < now + LOOK && guard++ < 64) scheduleBar(dk);
    }
    runEvents(now);
    for (const n of AMBIENCE_LAYERS) { const Ly = LAYERS[n]; if (Ly.srcs && Ly.target === 0 && now > Ly.offAt) layerOff(Ly); }
    void dt;
  }
  function state() {
    const now = ctx.currentTime, busy = (p) => p.filter((v) => v.end > now).length;
    return { ctx: ctx.state, started, muted, hidden, mood: curMood, pending: queue.length, baked: bstore.bakes.size, voiceBakes: bstore.voices.size, layers: Object.fromEntries(AMBIENCE_LAYERS.map((n) => [n, +LAYERS[n].target.toFixed(3)])),
      events: Object.fromEntries(EVN.map((n) => [n, +EV[n].rate.toFixed(2)])), voices: { sfx3d: busy(P3), sfx2d: busy(P2), ui: busy(PUI), steps: busy(PSTEP), amb: busy(PAMB), music: decks.reduce((a, d) => a + Object.values(d.roles).reduce((b, r) => b + busy(r.pool), 0), 0) }, decks: decks.map((d) => ({ mood: d.mood, live: d.live, fading: !!d.stopAt })) };
  }
  return {
    context: ctx, output: comp,
    unlock, prepare, prepareVoice, update, setScene, setListener, play, stop, step, state,
    setMaster(v) { masterVol = clamp(+v, 0, 1); applyLevels(); },
    setVolumes(v = {}) { for (const k of ['music', 'ambience', 'sfx', 'ui']) if (v[k] !== undefined) vol[k] = clamp(+v[k], 0, 1); applyLevels(); mixDirty = true; },
    mute(b) { muted = !!b; applyLevels(0.05); refreshRun(); mixDirty = true; },
    forceMood(m) { forced = m && MOODS[m] ? m : null; mixDirty = true; },
    soloAmbience(map) { solo = map || null; mixDirty = true; },     // e.g. { wind: 0.5, bird: 20 } (tests and the audition panel)
    dispose() {
      if (disposed) return; disposed = true;
      if (!offline && typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVis);
      for (const n of AMBIENCE_LAYERS) if (LAYERS[n].srcs) layerOff(LAYERS[n]);
      if (!offline) ctx.close().catch(() => {});
    },
  };
}

// ===================================================================================== the audition panel
export function showcase(scene, ctx = {}) {
  const q = ctx.q || new URLSearchParams(typeof location !== 'undefined' ? location.search : '');
  const audio = createAudio(); window.__mlAudio = audio;
  const S = { area: 'village', hour: 11, weather: 'sunny', indoor: false, water: '', dist: 8, pos: false, pitch: 1, run: false, walk: '' };
  const css = `#mlAudio{position:fixed;right:8px;top:8px;bottom:8px;width:372px;overflow:auto;background:${UI.panel}f2;border:2px solid ${UI.panelEdge};border-radius:14px;padding:10px 12px;font:13px system-ui;color:${UI.text};box-shadow:0 4px 14px ${UI.shadow}}
#mlAudio h3{margin:10px 0 4px;font-size:13px;color:${UI.textSoft};text-transform:uppercase;letter-spacing:.05em}
#mlAudio button{margin:2px;padding:4px 8px;border-radius:9px;border:1px solid ${UI.panelEdge};background:#fff;color:${UI.text};cursor:pointer;font:12px system-ui}
#mlAudio button.on{background:${UI.accent2};color:#fff;border-color:${UI.accent2}} #mlAudio button.go{background:${UI.accent};color:#fff;border-color:${UI.accent};font-weight:600}
#mlAudio label{display:inline-block;margin:2px 6px 2px 0} #mlAudio select,#mlAudio input{font:12px system-ui;vertical-align:middle} #mlAudio .st{font:11px ui-monospace,monospace;white-space:pre-wrap;word-break:break-all;color:${UI.textSoft}}`;
  const st = document.createElement('style'); st.textContent = css; document.head.append(st);
  const P = document.createElement('div'); P.id = 'mlAudio'; document.body.append(P);
  const el = (tag, html, parent = P) => { const e = document.createElement(tag); if (html !== undefined) e.innerHTML = html; parent.append(e); return e; };
  const btn = (label, fn, parent = P, cls = '') => { const b = el('button', label, parent); if (cls) b.className = cls; b.onclick = () => { audio.unlock(); fn(b); }; return b; };
  el('div', '<b>Meadowlight sound</b> — audition every mood, ambience mix and effect');
  const go = btn('Start sound', (b) => { b.textContent = 'Sound on'; b.className = 'on'; }, P, 'go');
  btn('Mute', (b) => { const m = b.textContent === 'Mute'; audio.mute(m); b.textContent = m ? 'Unmute' : 'Mute'; });
  const slider = (label, v, fn) => { const l = el('label', label + ' '); const i = el('input', undefined, l); i.type = 'range'; i.min = 0; i.max = 1; i.step = 0.05; i.value = v; i.style.width = '70px'; i.oninput = () => fn(+i.value); };
  el('h3', 'Volume'); const vols = { music: 0.7, ambience: 0.8, sfx: 0.9, ui: 0.8 };
  slider('Master', 0.9, (v) => audio.setMaster(v)); for (const k in vols) slider(k === 'sfx' ? 'Effects' : k === 'ui' ? 'Menus' : k[0].toUpperCase() + k.slice(1), vols[k], (v) => audio.setVolumes({ [k]: v }));
  el('h3', 'Music mood'); const mb = el('div');
  const moodBtns = [btn('Auto (from scene)', () => { audio.forceMood(null); mark(null); }, mb, 'on'), ...MOOD_NAMES.map((m) => btn(MOODS[m].name, () => { audio.forceMood(m); mark(m); }, mb))];
  const mark = (m) => moodBtns.forEach((b, i) => { b.className = (i === 0 ? m === null : MOOD_NAMES[i - 1] === m) ? 'on' : ''; });
  el('h3', 'Ambience mix (the scene)'); const sc = el('div');
  const sel = (label, opts, v, fn) => { const l = el('label', label + ' ', sc); const s = el('select', opts.map((o) => `<option ${o === v ? 'selected' : ''}>${o}</option>`).join(''), l); s.onchange = () => { fn(s.value); push(); }; };
  sel('Area', AREAS.map((a) => a.id), S.area, (v) => { S.area = v; });
  sel('Weather', ['sunny', 'cloudy', 'rain'], S.weather, (v) => { S.weather = v; });
  sel('Water', ['', 'lake', 'river', 'sea', 'falls', 'fountain'], '', (v) => { S.water = v; });
  const hl = el('label', 'Hour <b>11</b> ', sc), hi = el('input', undefined, hl); hi.type = 'range'; hi.min = 0; hi.max = 23.75; hi.step = 0.25; hi.value = 11; hi.style.width = '110px'; hi.oninput = () => { S.hour = +hi.value; hl.querySelector('b').textContent = S.hour; push(); };
  const dl = el('label', 'Water distance <b>8</b> m ', sc), di = el('input', undefined, dl); di.type = 'range'; di.min = 0; di.max = 120; di.step = 1; di.value = 8; di.style.width = '100px'; di.oninput = () => { S.dist = +di.value; dl.querySelector('b').textContent = S.dist; push(); };
  const il = el('label', ' Indoors ', sc), ii = el('input', undefined, il); ii.type = 'checkbox'; ii.onchange = () => { S.indoor = ii.checked; push(); };
  const push = () => audio.setScene({ area: S.area, hour: S.hour, weather: S.weather, indoor: S.indoor, nearWater: S.water ? { kind: S.water, distance: S.dist } : null });
  el('h3', 'Effects'); const ol = el('label', ' Play at a random spot around you (positional) '); const oi = el('input', undefined, ol); oi.type = 'checkbox'; oi.onchange = () => { S.pos = oi.checked; };
  const pl = el('label', 'Voice pitch <b>1</b> '), pi = el('input', undefined, pl); pi.type = 'range'; pi.min = 0.7; pi.max = 1.5; pi.step = 0.05; pi.value = 1; pi.style.width = '90px'; pi.oninput = () => { S.pitch = +pi.value; pl.querySelector('b').textContent = S.pitch; };
  const eb = el('div'); let loopId = 0;
  const nice = (n) => { const t = n.replace(/_/g, ' ').replace(/ reaction$/, '').replace(/^ui /, 'UI ').replace('levelup', 'level up'); return t[0].toUpperCase() + t.slice(1); };
  for (const n of SFX_NAMES) btn(nice(n), (b) => {
    const a = Math.random() * TAU, o = { pitch: SFX[n].live ? S.pitch : 1 }; if (S.pos) o.pos = { x: Math.cos(a) * 8, y: 1.5, z: Math.sin(a) * 8 };
    if (SFX[n].loop) { if (b.className === 'on') { audio.stop(loopId); b.className = ''; return; } o.loop = true; loopId = audio.play(n, o); b.className = 'on'; return; }
    audio.play(n, o);
  }, eb);
  el('h3', 'Footsteps'); const fb = el('div');
  const rl = el('label', ' Running ', fb), ri = el('input', undefined, rl); ri.type = 'checkbox'; ri.onchange = () => { S.run = ri.checked; };
  const walkBtns = SURFACES.map((s) => btn(nice(s), (b) => { S.walk = S.walk === s ? '' : s; walkBtns.forEach((x) => { x.className = x === b && S.walk ? 'on' : ''; }); }, fb));
  el('div', '<i>Tap a surface to walk on it, tap again to stop.</i>', fb);
  el('h3', 'State'); const stt = el('div', '', P); stt.className = 'st';
  setTimeout(push, 0);
  if (q.get('autostart')) { audio.unlock(); go.textContent = 'Sound on'; go.className = 'on'; }
  let stepT = 0, stT = 0;
  const rows = (list, n = 7) => list.reduce((a, x, i) => a + (i && i % n === 0 ? ',\n    ' : i ? ', ' : '') + x, '');
  const info = `Meadowlight audio (Tutorial Part 14)\nmusic moods: ${MOOD_NAMES.join(', ')}\nambience layers: ${AMBIENCE_LAYERS.join(', ')}\nambience events: ${rows(AMBIENCE_EVENTS, 4)}\neffects (${SFX_NAMES.length}):\n    ${rows(SFX_NAMES)}\nfootsteps: ${SURFACES.join(', ')}`;
  return {
    info,
    update(dt) {
      audio.update(dt);
      if (S.walk) { stepT -= dt; if (stepT <= 0) { audio.step(S.walk, S.run); stepT = S.run ? 0.3 : 0.48; } }
      stT -= dt; if (stT <= 0) { stT = 0.5; const s = audio.state(); stt.textContent = `context ${s.ctx}  mood ${s.mood}  samples left ${s.pending}  effects baked ${s.baked}/${SFX_NAMES.length}\nvoices ${JSON.stringify(s.voices)}\nlayers ${JSON.stringify(s.layers)}\nevents/min ${JSON.stringify(s.events)}`; window.__mlTest = s; }
    },
  };
}
