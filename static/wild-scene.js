// Wild Adventures: the battle scene (release 23i; the approved Part 2 plan, "strictly 2.5D": battle backgrounds per
// region and time of day, with parallax and camera moves, night lights, weather per region and seasonal colours).
//
// A small canvas behind the Pokémon, drawn in pixels (about 160 px high, scaled up sharp) in layers that move at
// different speeds: the sky, far land, near land, the ground in perspective, then the region's weather in front. The
// camera eases in when a battle opens and sways a little while it lasts. With reduced motion the scene is drawn once.
(function (root) {
  'use strict';

  const H = 160;
  // A steady random number from a seed (the same scene every time for the same place).
  const rnd = (seed) => { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 10000) / 10000; }; };
  const mix = (a, b, k) => a.map((x, i) => Math.round(x + (b[i] - x) * k));
  const rgb = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

  // The sky by time of day: [top, horizon].
  const SKY = {
    dawn: [[118, 128, 190], [255, 186, 150]],
    day: [[96, 170, 240], [205, 236, 255]],
    dusk: [[70, 60, 130], [255, 140, 100]],
    night: [[10, 14, 40], [40, 50, 100]],
  };
  // Each region's own colours: a sky tint, far land, near land, ground (near, far) and its weather.
  const REGION = {
    verdant: { tint: null, far: [96, 150, 120], near: [70, 140, 70], ground: [[120, 190, 90], [90, 160, 70]], wx: 'petals' },
    ember: { tint: [200, 90, 60], far: [90, 50, 50], near: [70, 40, 40], ground: [[120, 80, 60], [90, 60, 50]], wx: 'ash' },
    azure: { tint: null, far: [80, 130, 170], near: [210, 190, 140], ground: [[236, 214, 160], [214, 192, 140]], wx: 'spray' },
    frost: { tint: [170, 200, 240], far: [180, 200, 230], near: [70, 110, 100], ground: [[236, 244, 252], [206, 222, 240]], wx: 'snow' },
    mire: { tint: [120, 140, 110], far: [70, 84, 72], near: [50, 62, 52], ground: [[84, 96, 66], [64, 76, 54]], wx: 'fog' },
    volt: { tint: [150, 140, 200], far: [60, 66, 96], near: [44, 48, 72], ground: [[96, 100, 112], [70, 74, 88]], wx: 'neon' },
    // Release 26b: the Solstice Desert.
    desert: { tint: [255, 200, 140], far: [214, 170, 110], near: [226, 186, 124], ground: [[236, 204, 140], [216, 180, 116]], wx: 'heat' },
    // Release 26c: the Celestial Highlands.
    celestial: { tint: [200, 220, 255], far: [190, 205, 230], near: [168, 214, 160], ground: [[190, 228, 182], [160, 206, 156]], wx: 'stars' },
  };
  const SEASON_TREE = { spring: [236, 160, 200], summer: [60, 140, 60], autumn: [214, 120, 50], winter: [150, 170, 160] };

  function timeOf(hour) {
    if (hour >= 5 && hour < 7) return 'dawn';
    if (hour >= 7 && hour < 18) return 'day';
    if (hour >= 18 && hour < 20) return 'dusk';
    return 'night';
  }
  function season(d = new Date()) {
    const m = d.getMonth();
    return m >= 2 && m <= 4 ? 'spring' : m >= 5 && m <= 7 ? 'summer' : m >= 8 && m <= 10 ? 'autumn' : 'winter';
  }

  function mount(field, o) {
    const reduced = !!o.reduced || matchMedia('(prefers-reduced-motion: reduce)').matches;
    const R = REGION[o.region] || REGION.verdant;
    const tod = timeOf(o.hour == null ? 12 : o.hour);
    const night = tod === 'night';
    const sea = o.season || season();
    const indoor = o.biome === 'indoor', cave = o.biome === 'cave';
    const cv = document.createElement('canvas');
    cv.className = 'wb-scene';
    cv.setAttribute('aria-hidden', 'true');
    field.prepend(cv);
    field.classList.add('scened');
    const g = cv.getContext('2d');
    let W = 280, t0 = performance.now(), raf = 0, alive = true, flashAt = -1e9, flashCol = '255,255,255', last = 0;
    const seed = [...(o.place || o.region || 'x')].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) >>> 0;
    function size() {
      const r = field.getBoundingClientRect();
      W = Math.max(160, Math.min(520, Math.round(H * (r.width / Math.max(1, r.height)))));
      cv.width = W; cv.height = H;
    }
    size();
    const hz = Math.round(H * 0.52); // the horizon, where the ground starts (the platforms stand below it)

    // ---------------------------------------------------------------- the layers
    let sky = SKY[tod].map((c) => c.slice());
    if (R.tint) sky = sky.map((c) => mix(c, R.tint, night ? 0.15 : 0.3));
    const dark = night ? 0.55 : tod === 'dusk' ? 0.3 : tod === 'dawn' ? 0.2 : 0;
    const shade = (c) => mix(c, [12, 16, 40], dark);
    const r0 = rnd(seed);
    const stars = Array.from({ length: 46 }, () => [r0(), r0() * 0.9, r0()]);
    const clouds = Array.from({ length: 5 }, () => [r0(), 0.08 + r0() * 0.28, 16 + r0() * 26, r0()]);
    const ridge = (amp, rough, k) => { const r = rnd(seed + k * 101); const pts = []; let y = 0; for (let i = 0; i <= 64; i++) { y = y * 0.7 + (r() - 0.5) * rough; pts.push(Math.sin(i / 64 * Math.PI * (2 + k)) * amp * 0.5 + y * amp); } return pts; };
    const farPts = ridge(18, 1.2, 1), nearPts = ridge(10, 1.6, 2);
    const bits = Array.from({ length: 140 }, () => [r0(), r0(), r0(), r0()]);
    const windows = Array.from({ length: 120 }, () => [r0(), r0()]);

    function drawSky(t) {
      if (indoor) {
        const gr = g.createLinearGradient(0, 0, 0, hz);
        gr.addColorStop(0, rgb(shade([60, 64, 92]))); gr.addColorStop(1, rgb(shade([110, 116, 150])));
        g.fillStyle = gr; g.fillRect(0, 0, W, hz);
        // Lights in the ceiling.
        for (let i = 0; i < 6; i++) { const x = (i + 0.5) * W / 6; const gl = g.createRadialGradient(x, 8, 1, x, 8, 26); gl.addColorStop(0, 'rgba(255,250,220,.7)'); gl.addColorStop(1, 'rgba(255,250,220,0)'); g.fillStyle = gl; g.fillRect(x - 26, 0, 52, 40); }
        return;
      }
      if (cave) {
        const gr = g.createLinearGradient(0, 0, 0, hz);
        gr.addColorStop(0, '#0d0b10'); gr.addColorStop(1, rgb(o.region === 'ember' ? [70, 28, 18] : [46, 40, 52]));
        g.fillStyle = gr; g.fillRect(0, 0, W, hz);
        // Stalactites.
        g.fillStyle = '#1a1620';
        for (let i = 0; i < 14; i++) { const x = (i / 14) * W + (stars[i][0] - 0.5) * 12, len = 10 + stars[i][1] * 30; g.beginPath(); g.moveTo(x - 6, 0); g.lineTo(x, len); g.lineTo(x + 6, 0); g.fill(); }
        return;
      }
      const gr = g.createLinearGradient(0, 0, 0, hz);
      gr.addColorStop(0, rgb(sky[0])); gr.addColorStop(1, rgb(sky[1]));
      g.fillStyle = gr; g.fillRect(0, 0, W, hz);
      if (night) {
        for (const [x, y, k] of stars) { g.globalAlpha = 0.45 + 0.5 * Math.abs(Math.sin(t / 900 + k * 9)); g.fillStyle = '#fff'; g.fillRect(Math.round(x * W), Math.round(y * hz * 0.85), 1, 1); }
        g.globalAlpha = 1;
        g.fillStyle = '#f4f0d8'; g.beginPath(); g.arc(W * 0.8, hz * 0.2, 7, 0, 7); g.fill();
        g.fillStyle = rgb(sky[0]); g.beginPath(); g.arc(W * 0.8 + 3, hz * 0.2 - 2, 6, 0, 7); g.fill();
        if (o.region === 'frost') {
          for (let b = 0; b < 3; b++) {
            g.globalAlpha = 0.18 + b * 0.05; g.fillStyle = b === 1 ? '#a06bff' : '#4dffb0';
            g.beginPath(); g.moveTo(0, 0);
            for (let x = 0; x <= W; x += 6) g.lineTo(x, 14 + b * 9 + Math.sin(x / 30 + t / 2200 + b) * 7 + Math.sin(x / 13 + t / 1100) * 3);
            g.lineTo(W, 0); g.fill();
          }
          g.globalAlpha = 1;
        }
      } else {
        const sx = tod === 'dawn' ? W * 0.15 : tod === 'dusk' ? W * 0.85 : W * 0.72, sy = tod === 'day' ? hz * 0.18 : hz * 0.72;
        const sg = g.createRadialGradient(sx, sy, 2, sx, sy, 34);
        sg.addColorStop(0, tod === 'day' ? 'rgba(255,250,220,.95)' : 'rgba(255,210,150,.95)'); sg.addColorStop(0.25, 'rgba(255,230,170,.45)'); sg.addColorStop(1, 'rgba(255,230,170,0)');
        g.fillStyle = sg; g.fillRect(sx - 34, sy - 34, 68, 68);
        // Clouds drift.
        if (o.region !== 'volt') for (const [x, y, w, k] of clouds) {
          const cx = ((x * (W + 80) + t * (0.004 + k * 0.004)) % (W + 80)) - 40, cy = y * hz;
          g.fillStyle = o.region === 'ember' ? 'rgba(90,70,70,.5)' : tod === 'day' ? 'rgba(255,255,255,.8)' : 'rgba(255,220,200,.55)';
          g.beginPath(); g.ellipse(cx, cy, w * 0.5, 4, 0, 0, 7); g.ellipse(cx + w * 0.2, cy - 3, w * 0.28, 4, 0, 0, 7); g.fill();
        }
      }
    }
    function ridgePath(pts, base, amp, off) {
      g.beginPath(); g.moveTo(-2, base + 40);
      for (let i = 0; i <= 64; i++) { const x = (i / 64) * (W + 40) - 20 + off; g.lineTo(x, base - Math.abs(pts[i]) - amp); }
      g.lineTo(W + 22, base + 40); g.closePath();
    }
    function drawFar(cam) {
      if (indoor) {
        // The hall's far wall: banners and a big screen.
        g.fillStyle = rgb(shade([84, 88, 120])); g.fillRect(0, hz - 26, W, 26);
        g.fillStyle = rgb(shade([40, 44, 66])); g.fillRect(W * 0.35 + cam * 0.2, hz - 22, W * 0.3, 14);
        g.fillStyle = night ? 'rgba(120,200,255,.6)' : 'rgba(150,220,255,.5)'; g.fillRect(W * 0.35 + cam * 0.2 + 2, hz - 20, W * 0.3 - 4, 10);
        return;
      }
      if (cave) { g.fillStyle = rgb(o.region === 'ember' ? [60, 24, 16] : [34, 30, 40]); ridgePath(farPts, hz, 6, cam * 0.15); g.fill(); return; }
      const off = cam * 0.15;
      if (o.region === 'volt') {
        // The skyline: towers, lit windows at night, a red light on the tallest.
        const r = rnd(seed + 7);
        let x = -20 + off;
        while (x < W + 20) {
          const w = 10 + r() * 18, hgt = 18 + r() * 46;
          g.fillStyle = rgb(shade(R.far)); g.fillRect(Math.round(x), hz - hgt, Math.round(w), hgt);
          if (night || tod === 'dusk') { g.fillStyle = 'rgba(255,226,140,.85)'; for (let wy = hz - hgt + 3; wy < hz - 2; wy += 4) for (let wx = x + 2; wx < x + w - 2; wx += 3) if (windows[(Math.round(wx * 7 + wy * 3) & 0x7fffffff) % windows.length][0] > 0.55) g.fillRect(Math.round(wx), wy, 1, 2); }
          if (hgt > 58) { g.fillStyle = Math.floor(performance.now() / 600) % 2 ? '#ff4040' : '#661010'; g.fillRect(Math.round(x + w / 2), hz - hgt - 2, 1, 2); }
          x += w + 2 + r() * 4;
        }
        return;
      }
      if (o.region === 'desert') {
        // Dunes to the horizon, two pyramids standing on them.
        g.fillStyle = rgb(shade(mix(R.far, sky[1], 0.3))); ridgePath(farPts, hz, 4, off); g.fill();
        for (const [k, s] of [[0.28, 34], [0.7, 22]]) { const px0 = W * k + off; g.fillStyle = rgb(shade([200, 150, 90])); g.beginPath(); g.moveTo(px0 - s, hz); g.lineTo(px0, hz - s * 0.9); g.lineTo(px0 + s, hz); g.fill(); g.fillStyle = rgb(shade([170, 120, 70])); g.beginPath(); g.moveTo(px0, hz - s * 0.9); g.lineTo(px0 + s, hz); g.lineTo(px0 + s * 0.3, hz); g.fill(); }
        return;
      }
      if (o.region === 'celestial') {
        // Islands floating on the horizon, a waterfall falling from the biggest, and the cloud sea below.
        g.fillStyle = 'rgba(255,255,255,.75)'; g.fillRect(0, hz - 6, W, 8);
        for (const [k, w, hh] of [[0.2, 46, 12], [0.55, 30, 8], [0.82, 38, 10]]) {
          const cx = W * k + off, cy = hz - 34 - hh;
          g.fillStyle = rgb(shade([150, 200, 140])); g.beginPath(); g.ellipse(cx, cy, w / 2, 4, 0, Math.PI, 0); g.fill();
          g.fillStyle = rgb(shade([140, 120, 104])); g.beginPath(); g.moveTo(cx - w / 2, cy); g.lineTo(cx + w / 2, cy); g.lineTo(cx, cy + hh * 1.6); g.fill();
          if (k === 0.2) { g.fillStyle = 'rgba(240,250,255,.8)'; g.fillRect(Math.round(cx + 6), cy, 2, hz - cy - 6); }
        }
        return;
      }
      if (o.region === 'azure' && o.biome !== 'forest') {
        // The sea to the horizon, and a lighthouse on a far headland.
        g.fillStyle = rgb(shade([60, 120, 180])); g.fillRect(0, hz - 14, W, 14);
        g.fillStyle = rgb(shade([90, 110, 120])); g.beginPath(); g.ellipse(W * 0.18 + off, hz - 13, 26, 6, 0, Math.PI, 0); g.fill();
        g.fillStyle = rgb(shade([235, 235, 235])); g.fillRect(Math.round(W * 0.18 + off), hz - 26, 3, 13);
        if (night) { g.fillStyle = 'rgba(255,240,170,.9)'; g.fillRect(Math.round(W * 0.18 + off), hz - 27, 3, 2); const a = (performance.now() / 1400) % (Math.PI * 2); g.fillStyle = 'rgba(255,240,170,.12)'; g.beginPath(); g.moveTo(W * 0.18 + off + 1, hz - 26); g.lineTo(W * 0.18 + off + Math.cos(a) * 120, hz - 26 + Math.sin(a) * 10 - 6); g.lineTo(W * 0.18 + off + Math.cos(a) * 120, hz - 26 + Math.sin(a) * 10 + 6); g.fill(); }
        return;
      }
      g.fillStyle = rgb(shade(mix(R.far, sky[1], 0.35)));
      ridgePath(farPts, hz, o.region === 'frost' ? 22 : o.region === 'ember' ? 16 : 8, off); g.fill();
      if (o.region === 'frost') {
        // Snow on the peaks.
        g.fillStyle = rgb(shade([248, 252, 255]));
        for (let i = 4; i < 64; i += 9) { const x = (i / 64) * (W + 40) - 20 + off, y = hz - Math.abs(farPts[i]) - 22; g.beginPath(); g.moveTo(x - 7, y + 7); g.lineTo(x, y); g.lineTo(x + 7, y + 7); g.fill(); }
      }
      if (o.region === 'ember') {
        // A volcano breathing smoke, its mouth glowing.
        const vx = W * 0.62 + off;
        g.fillStyle = rgb(shade([70, 36, 32])); g.beginPath(); g.moveTo(vx - 46, hz); g.lineTo(vx - 8, hz - 44); g.lineTo(vx + 8, hz - 44); g.lineTo(vx + 46, hz); g.fill();
        const gl = g.createRadialGradient(vx, hz - 44, 1, vx, hz - 44, 18); gl.addColorStop(0, 'rgba(255,140,40,.9)'); gl.addColorStop(1, 'rgba(255,90,20,0)'); g.fillStyle = gl; g.fillRect(vx - 18, hz - 62, 36, 36);
        for (let i = 0; i < 5; i++) { const k = ((performance.now() / 2600) + i / 5) % 1; g.fillStyle = `rgba(80,70,70,${0.45 * (1 - k)})`; g.beginPath(); g.arc(vx + Math.sin(i * 2 + k * 3) * 6 + k * 14, hz - 46 - k * 40, 4 + k * 10, 0, 7); g.fill(); }
      }
    }
    // Trees: pines keep their green all year; leafy trees take the season's colours (Verdant Valley).
    const LEAF = { spring: [[236, 160, 200], [120, 186, 90], [250, 200, 220]], summer: [[60, 140, 60], [80, 160, 70], [50, 120, 56]], autumn: [[214, 120, 50], [190, 70, 40], [220, 170, 60], [110, 140, 60]], winter: [[130, 140, 130], [150, 160, 150], [110, 120, 112]] };
    function pine(x, base, hgt, col, snow) {
      g.fillStyle = rgb(shade([70, 50, 40])); g.fillRect(Math.round(x - 1), Math.round(base - 3), 2, 3);
      for (let k = 0; k < 3; k++) {
        const w = (hgt * (0.42 - k * 0.1)), y0 = base - 2 - k * hgt * 0.26;
        g.fillStyle = rgb(shade(k === 1 ? mix(col, [255, 255, 255], 0.08) : col));
        g.beginPath(); g.moveTo(x - w, y0); g.lineTo(x, y0 - hgt * 0.45); g.lineTo(x + w, y0); g.fill();
        if (snow) { g.fillStyle = rgb(shade([240, 246, 255])); g.beginPath(); g.moveTo(x - w * 0.45, y0 - hgt * 0.24); g.lineTo(x, y0 - hgt * 0.45); g.lineTo(x + w * 0.45, y0 - hgt * 0.24); g.fill(); }
      }
    }
    function leafy(x, base, hgt, col) {
      g.fillStyle = rgb(shade([86, 62, 44])); g.fillRect(Math.round(x - 1), Math.round(base - hgt * 0.45), 2, Math.ceil(hgt * 0.45));
      const r = hgt * 0.32;
      g.fillStyle = rgb(shade(mix(col, [0, 0, 0], 0.18))); g.beginPath(); g.arc(x + 1, base - hgt * 0.58, r, 0, 7); g.fill();
      g.fillStyle = rgb(shade(col)); g.beginPath(); g.arc(x - r * 0.35, base - hgt * 0.66, r * 0.8, 0, 7); g.arc(x + r * 0.4, base - hgt * 0.7, r * 0.7, 0, 7); g.fill();
      g.fillStyle = rgb(shade(mix(col, [255, 255, 255], 0.2))); g.fillRect(Math.round(x - r * 0.5), Math.round(base - hgt * 0.82), 2, 1);
    }
    function deadTree(x, base, hgt) {
      g.strokeStyle = rgb(shade([46, 44, 40])); g.lineWidth = 2; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x, base); g.quadraticCurveTo(x + 2, base - hgt * 0.5, x - 1, base - hgt); g.stroke();
      g.lineWidth = 1;
      g.beginPath(); g.moveTo(x, base - hgt * 0.55); g.lineTo(x - 6, base - hgt * 0.75); g.lineTo(x - 8, base - hgt * 0.72);
      g.moveTo(x, base - hgt * 0.7); g.lineTo(x + 6, base - hgt * 0.9); g.moveTo(x - 1, base - hgt); g.lineTo(x + 3, base - hgt - 4); g.stroke();
      g.strokeStyle = rgb(shade([70, 96, 64]), 0.7); g.beginPath(); g.moveTo(x - 6, base - hgt * 0.75); g.lineTo(x - 6, base - hgt * 0.55); g.moveTo(x + 5, base - hgt * 0.88); g.lineTo(x + 5, base - hgt * 0.7); g.stroke();
      g.lineCap = 'butt';
    }
    const water = o.biome === 'water' || (o.region === 'azure' && o.biome === 'open');
    function drawNear(cam) {
      if (indoor) return;
      const off = cam * 0.35;
      if (cave) { g.fillStyle = rgb(o.region === 'ember' ? [44, 20, 14] : [26, 22, 30]); ridgePath(nearPts, hz + 2, 3, off); g.fill(); return; }
      if (o.region === 'volt') {
        // Nearer buildings: three tones, windows by day and lit by night, signs that glow after dark.
        const tones = [[70, 78, 104], [88, 92, 118], [58, 64, 90]];
        for (let i = 0; i < 10; i++) {
          const x = Math.round((i / 10) * (W + 50) - 25 + off), w = 20 + (i * 7) % 9, hgt = 16 + ((seed >> i) & 15) + (i % 3) * 4;
          g.fillStyle = rgb(shade(tones[i % 3])); g.fillRect(x, hz - hgt, w, hgt);
          g.fillStyle = rgb(shade(mix(tones[i % 3], [0, 0, 0], 0.3))); g.fillRect(x, hz - hgt, w, 2);
          for (let wy = hz - hgt + 4; wy < hz - 3; wy += 4) for (let wx = x + 2; wx < x + w - 2; wx += 4) {
            const lit = windows[(wx * 3 + wy * 5 + i) % windows.length][0];
            g.fillStyle = night || tod === 'dusk' ? (lit > 0.45 ? 'rgba(255,226,140,.9)' : 'rgba(30,34,50,.9)') : (lit > 0.5 ? 'rgba(180,210,240,.75)' : 'rgba(120,150,190,.6)');
            g.fillRect(wx, wy, 2, 2);
          }
          if (i % 3 === 1) { g.fillStyle = rgb(shade([40, 40, 50])); g.fillRect(x + w - 4, hz - hgt - 5, 1, 5); }
          if (night && i % 2) { g.fillStyle = i % 4 === 1 ? 'rgba(255,90,200,.85)' : 'rgba(90,220,255,.85)'; g.fillRect(x + 3, hz - hgt + 2, Math.min(14, w - 6), 2); }
        }
        return;
      }
      if (water) {
        // Water to the horizon, the sky in it, small waves moving.
        const wg = g.createLinearGradient(0, hz - 8, 0, hz + 4);
        wg.addColorStop(0, rgb(shade(mix(sky[1], [40, 110, 170], 0.5)))); wg.addColorStop(1, rgb(shade([40, 110, 170])));
        g.fillStyle = wg; g.fillRect(0, hz - 8, W, 12);
        g.fillStyle = 'rgba(255,255,255,.35)'; for (let i = 0; i < 10; i++) { const x = ((i * 37 + performance.now() * 0.01 * (i % 3 + 1)) % (W + 20)) - 10; g.fillRect(Math.round(x), hz - 6 + (i % 3) * 3, 6, 1); }
        return;
      }
      g.fillStyle = rgb(shade(R.near));
      ridgePath(nearPts, hz + 1, 2, off); g.fill();
      if (o.region === 'ember' || o.region === 'desert') return;
      const forest = o.biome === 'forest';
      // Two rows: the back one smaller and darker, the front one bigger (the land lies back in depth).
      for (const [row, n, scale, dim] of [[0, forest ? 30 : 18, 0.75, 0.25], [1, forest ? 22 : 11, 1, 0]]) {
        const rr = rnd(seed + 31 + row * 17);
        for (let i = 0; i < n; i++) {
          if (!forest && rr() < 0.35) { rr(); rr(); continue; }
          const x = (i / n) * (W + 60) - 30 + off * (row ? 1 : 0.7) + (rr() - 0.5) * 10, base = hz + 1 + row * 3, hgt = (14 + rr() * 10 + (forest ? 6 : 0)) * scale;
          const k = rr();
          if (o.region === 'mire') { if (k < 0.55) deadTree(x, base, hgt * 1.3); continue; }
          if (o.region === 'frost') { pine(x, base, hgt * 1.1, mix([40, 84, 70], [12, 16, 40], dim), true); continue; }
          if (forest && k < 0.55) { pine(x, base, hgt * 1.15, mix([44, 96, 60], [12, 16, 40], dim), false); continue; }
          const pal = LEAF[sea]; leafy(x, base, hgt, mix(pal[Math.floor(k * pal.length) % pal.length], [12, 16, 40], dim));
        }
      }
    }
    function drawGround(cam) {
      const [nearC, farC] = R.ground;
      let a = farC, b = nearC;
      if (indoor) { a = [150, 150, 170]; b = [190, 190, 206]; }
      if (cave) { a = o.region === 'ember' ? [80, 40, 26] : [70, 62, 70]; b = o.region === 'ember' ? [110, 56, 34] : [96, 88, 96]; }
      if (o.region === 'verdant' && !cave && !indoor) { const s = { spring: [140, 200, 110], summer: [110, 186, 80], autumn: [170, 170, 80], winter: [180, 200, 180] }[sea]; a = mix(a, s, 0.5); b = mix(b, s, 0.5); }
      const gg = g.createLinearGradient(0, hz, 0, H);
      gg.addColorStop(0, rgb(shade(a))); gg.addColorStop(1, rgb(shade(b)));
      g.fillStyle = gg; g.fillRect(0, hz, W, H - hz);
      if (water && !cave && !indoor) {
        // Open water out to the far side; the near shore (where the trainer's Pokémon stands) keeps its ground.
        const shore = hz + (H - hz) * 0.62 + Math.sin(cam / 20) * 2;
        const wg = g.createLinearGradient(0, hz, 0, shore);
        wg.addColorStop(0, rgb(shade([46, 118, 176]))); wg.addColorStop(1, rgb(shade([70, 150, 200])));
        g.fillStyle = wg; g.beginPath(); g.moveTo(0, hz); g.lineTo(W, hz); g.lineTo(W, shore - 6);
        for (let x = W; x >= 0; x -= 8) g.lineTo(x, shore + Math.sin(x / 23 + seed) * 3);
        g.closePath(); g.fill();
        g.fillStyle = 'rgba(255,255,255,.45)';
        for (let i = 0; i < 16; i++) { const y = hz + 4 + (i % 8) * ((shore - hz - 8) / 8), sc = 0.5 + (y - hz) / (H - hz), x = ((i * 53 + performance.now() * 0.008 * (1 + (i % 3))) % (W + 30)) - 15; g.fillRect(Math.round(x), Math.round(y), Math.ceil(7 * sc), 1); }
        g.fillStyle = 'rgba(255,255,255,.6)'; for (let x = 0; x < W; x += 3) g.fillRect(x, Math.round(shore + Math.sin(x / 23 + seed) * 3 + Math.sin(performance.now() / 500 + x / 9)), 2, 1);
      }
      // Depth: faint bands that come closer together toward the horizon; on made floors (halls, the city) lines that
      // run to the far middle as well (2.5D).
      g.strokeStyle = indoor ? 'rgba(255,255,255,.10)' : 'rgba(0,0,0,.05)'; g.lineWidth = 1;
      if (indoor || o.region === 'volt') { const vx = W / 2 + cam * 0.6; for (let i = -8; i <= 8; i++) { g.beginPath(); g.moveTo(vx + i * 6, hz); g.lineTo(vx + i * 60, H); g.stroke(); } }
      if (o.region === 'volt' && !indoor && !cave) { g.fillStyle = 'rgba(255,230,120,.55)'; const y = Math.round(hz + (H - hz) * 0.45); for (let x = (cam * 0.6) % 24 - 24; x < W; x += 24) g.fillRect(Math.round(x), y, 12, 1); }
      for (let k = 1; k < 6; k++) { const y = hz + (H - hz) * Math.pow(k / 6, 1.8); g.beginPath(); g.moveTo(0, Math.round(y) + 0.5); g.lineTo(W, Math.round(y) + 0.5); g.stroke(); }
      // Little things on the ground, bigger the nearer they are.
      if (!indoor) for (const [x, y, k] of bits) {
        const yy = hz + 2 + y * (H - hz - 2), sc = 0.4 + (yy - hz) / (H - hz), xx = ((x * (W + 40) + cam * sc) % (W + 40)) - 20;
        if (water && yy < hz + (H - hz) * 0.66) continue;
        if (o.region === 'frost') { g.fillStyle = 'rgba(255,255,255,.7)'; g.fillRect(Math.round(xx), Math.round(yy), Math.ceil(2 * sc), 1); }
        else if (o.region === 'ember' || cave) { g.fillStyle = k > 0.8 && o.region === 'ember' ? 'rgba(255,120,40,.6)' : 'rgba(0,0,0,.18)'; g.fillRect(Math.round(xx), Math.round(yy), Math.ceil(2 * sc), Math.ceil(sc)); }
        else if (o.region === 'volt') { if (k > 0.7) { g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(Math.round(xx), Math.round(yy), Math.ceil(6 * sc), 1); } }
        else { g.fillStyle = rgb(shade(mix(b, [30, 70, 30], 0.5)), 0.8); g.fillRect(Math.round(xx), Math.round(yy - 2 * sc), 1, Math.ceil(3 * sc)); g.fillRect(Math.round(xx + 2), Math.round(yy - 3 * sc), 1, Math.ceil(4 * sc)); }
      }
      // Night lights: lamp posts along the far side, each with a flat pool of light on the ground (lying back in depth).
      // The marsh has no lamps: its will-o'-wisps light it. Not on the water.
      if (night && !cave && !indoor && o.region !== 'mire') for (let i = 0; i < 3; i++) {
        const lx = Math.round(W * (0.12 + i * 0.38) + cam * 0.4), ly = hz + 6;
        if (water && o.region !== 'volt') break;
        const col = o.region === 'volt' ? '140,220,255' : o.region === 'frost' ? '200,230,255' : '255,214,140';
        g.save(); g.translate(lx, ly); g.scale(1, 0.32);
        const gl = g.createRadialGradient(0, 0, 1, 0, 0, 26); gl.addColorStop(0, `rgba(${col},.42)`); gl.addColorStop(1, `rgba(${col},0)`);
        g.fillStyle = gl; g.fillRect(-26, -26, 52, 52); g.restore();
        g.fillStyle = 'rgba(30,30,40,.95)'; g.fillRect(lx, ly - 14, 1, 14); g.fillRect(lx - 1, ly - 14, 3, 1);
        g.fillStyle = `rgba(${col},1)`; g.fillRect(lx - 1, ly - 13, 3, 2);
        const halo = g.createRadialGradient(lx, ly - 12, 1, lx, ly - 12, 9); halo.addColorStop(0, `rgba(${col},.5)`); halo.addColorStop(1, `rgba(${col},0)`);
        g.fillStyle = halo; g.fillRect(lx - 9, ly - 21, 18, 18);
      }
    }
    function drawWeather(t) {
      if (indoor) return;
      const wx = cave ? (o.region === 'ember' ? 'ash' : 'dust') : R.wx;
      if (wx === 'snow') for (let i = 0; i < 60; i++) { const x = ((i * 47.3 + Math.sin(t / 1200 + i) * 10) % W + W) % W, y = ((i * 29.1 + t * (0.02 + (i % 4) * 0.008)) % (H + 4)) - 2; g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(Math.round(x), Math.round(y), i % 5 ? 1 : 2, i % 5 ? 1 : 2); }
      if (wx === 'ash') for (let i = 0; i < 34; i++) { const up = i % 3 === 0, x = ((i * 53.1 + Math.sin(t / 1500 + i) * 14) % W + W) % W, y = up ? H - (((i * 31 + t * 0.018) % (H + 4))) : ((i * 31.7 + t * 0.012) % (H + 4)) - 2; g.fillStyle = up ? 'rgba(255,150,60,.85)' : 'rgba(120,110,110,.6)'; g.fillRect(Math.round(x), Math.round(y), 1, 1); }
      if (wx === 'dust') for (let i = 0; i < 16; i++) { const x = ((i * 61.3 + t * 0.004) % W), y = (i * 17 + Math.sin(t / 1800 + i) * 8) % H; g.fillStyle = 'rgba(220,210,190,.25)'; g.fillRect(Math.round(x), Math.round(y), 1, 1); }
      if (wx === 'fog') {
        for (let i = 0; i < 4; i++) { const w = W * 0.9, x0 = ((t / (50 + i * 14) + i * 97) % (W + w)) - w, y0 = hz - 20 + i * 16 + Math.sin(t / 3000 + i) * 6; const fg = g.createLinearGradient(0, y0, 0, y0 + 22); fg.addColorStop(0, 'rgba(200,210,200,0)'); fg.addColorStop(0.5, 'rgba(200,210,200,.22)'); fg.addColorStop(1, 'rgba(200,210,200,0)'); g.fillStyle = fg; g.fillRect(x0, y0, w, 22); }
        if (night) for (let i = 0; i < 6; i++) { const x = ((i * 71 + Math.sin(t / 1600 + i) * 20) % W + W) % W, y = hz - 10 + ((i * 23 + Math.cos(t / 1200 + i) * 10) % 40); g.globalAlpha = 0.4 + 0.3 * Math.sin(t / 300 + i); g.fillStyle = i % 2 ? '#7fffd4' : '#9fd0ff'; g.beginPath(); g.arc(x, y, 1.6, 0, 7); g.fill(); g.globalAlpha = 1; }
      }
      if (wx === 'spray' && !night) for (let i = 0; i < 3; i++) { const x = ((t * 0.012 * (1 + i * 0.3) + i * 90) % (W + 40)) - 20, y = 18 + i * 10 + Math.sin(t / 500 + i) * 3; g.strokeStyle = 'rgba(40,40,60,.7)'; g.beginPath(); g.moveTo(x - 3, y - 2); g.lineTo(x, y); g.lineTo(x + 3, y - 2); g.stroke(); }
      if (wx === 'petals' && o.biome !== 'cave') {
        const col = sea === 'spring' ? 'rgba(255,190,220,.85)' : sea === 'autumn' ? 'rgba(220,120,40,.85)' : sea === 'winter' ? 'rgba(255,255,255,.8)' : null;
        if (night && sea === 'summer') for (let i = 0; i < 10; i++) { const x = ((i * 59 + Math.sin(t / 1400 + i) * 16) % W + W) % W, y = hz - 6 + ((i * 13 + Math.cos(t / 1100 + i) * 8) % 50); g.globalAlpha = 0.5 + 0.5 * Math.sin(t / 260 + i * 2); g.fillStyle = '#e8ff8a'; g.fillRect(Math.round(x), Math.round(y), 1, 1); g.globalAlpha = 1; }
        else if (col) for (let i = 0; i < 18; i++) { const x = ((i * 67.1 + t * 0.01 + Math.sin(t / 900 + i) * 12) % (W + 10) + W + 10) % (W + 10) - 5, y = ((i * 23.3 + t * 0.014) % (H + 4)) - 2; g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), 2, 1); }
      }
      if (wx === 'stars') for (let i = 0; i < 18; i++) { const x = (i * 71.3 + Math.sin(t / 2000 + i) * 6) % W, y = (i * 23.7) % (H * 0.7), a = 0.25 + 0.35 * Math.max(0, Math.sin(t / 400 + i * 1.7)); g.fillStyle = `rgba(255,248,210,${a})`; g.fillRect(Math.round(x), Math.round(y), 1, 1); if (a > 0.5) { g.fillRect(Math.round(x) - 1, Math.round(y), 3, 1); g.fillRect(Math.round(x), Math.round(y) - 1, 1, 3); } }
      if (wx === 'heat') {
        // Heat shimmer over the sand, and grains blowing along.
        if (!night) for (let i = 0; i < 5; i++) { const y = hz - 6 + i * 3; g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(0, y + Math.sin(t / 300 + i) * 1.5, W, 1); }
        for (let i = 0; i < 26; i++) { const x = ((i * 61.7 + t * 0.03 * (1 + (i % 3))) % (W + 20)) - 10, y = hz + 4 + ((i * 23.1) % (H - hz - 6)) + Math.sin(t / 400 + i) * 2; g.fillStyle = 'rgba(230,200,140,.6)'; g.fillRect(Math.round(x), Math.round(y), 2, 1); }
      }
      if (wx === 'neon' && night) { const ng = g.createLinearGradient(0, hz - 30, 0, hz + 10); ng.addColorStop(0, 'rgba(255,80,200,0)'); ng.addColorStop(0.6, 'rgba(120,80,255,.16)'); ng.addColorStop(1, 'rgba(80,220,255,0)'); g.fillStyle = ng; g.fillRect(0, hz - 30, W, 40); }
    }

    // ---------------------------------------------------------------- the camera
    function frame(now) {
      if (!alive) return;
      if (!cv.isConnected && now - t0 > 1500) { api.stop(); return; } // the battle screen has gone
      raf = reduced ? 0 : requestAnimationFrame(frame);
      if (!reduced && now - last < 40) return; // about 25 frames a second is plenty for the backdrop
      last = now;
      const t = now - t0;
      // In: the camera eases in from a little closer and to the side; then it sways gently.
      const intro = reduced ? 1 : Math.min(1, t / 1100), ease = 1 - Math.pow(1 - intro, 3);
      const cam = (1 - ease) * 40 + (reduced ? 0 : Math.sin(t / 5200) * 6);
      const zoom = 1 + (1 - ease) * 0.14;
      g.setTransform(zoom, 0, 0, zoom, -(W * (zoom - 1)) / 2, -(H * (zoom - 1)) * 0.6);
      drawSky(t); drawFar(cam); drawNear(cam); drawGround(cam); drawWeather(t);
      g.setTransform(1, 0, 0, 1, 0, 0);
      const fk = 1 - (now - flashAt) / 700;
      if (fk > 0) { g.fillStyle = `rgba(${flashCol},${(0.85 * fk).toFixed(3)})`; g.fillRect(0, 0, W, H); }
      if (o.legend && !reduced) { g.fillStyle = `rgba(255,214,102,${(0.06 + 0.04 * Math.sin(t / 600)).toFixed(3)})`; g.fillRect(0, 0, W, H); }
    }
    const onResize = () => { size(); if (reduced) frame(performance.now()); };
    addEventListener('resize', onResize);
    const onVis = () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else if (alive && !raf && !reduced) raf = requestAnimationFrame(frame); };
    document.addEventListener('visibilitychange', onVis);
    const api = {
      tod, season: sea,
      flash(kind) { flashAt = performance.now(); flashCol = kind === 'mega' ? '255,236,180' : '255,255,255'; if (reduced) { frame(flashAt + 350); } },
      stop() { alive = false; cancelAnimationFrame(raf); removeEventListener('resize', onResize); document.removeEventListener('visibilitychange', onVis); },
    };
    if (reduced) frame(performance.now()); else raf = requestAnimationFrame(frame);
    return api;
  }

  root.WAScene = { mount, timeOf, season };
})(window);
