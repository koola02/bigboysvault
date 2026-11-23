// Wild Adventures: the people on the map, drawn properly (release 28c; the owner, 24 Nov 2026: "Since pokemon animation
// are now identifiable in the map, they have curves etc. upgrade the characters animation in the map as well.
// Characters look like walking capsules").
//
// Every trainer and townsperson is drawn with curves at four times the map's size (a round head with eyes that shine,
// hair and hats in their shapes, a shaped body, arms and legs that bend), shaded, outlined, and then made small the
// way a Pokémon's picture is, so the edges come out soft and round. The walk has eight frames (was two): the legs
// stride and the knee lifts, the arms swing against them, the body rises and falls with each step.
//
// The sheet keeps its old shape, so everything that draws people still works: a frame is 16 × 20, a row each for
// down, up, left and right; frames 0 standing, 1 and 2 walking (the two contacts), 3 blinking, 4 a wave, and 5-10 the
// walk's in-between frames, 11 sitting astride a Pokémon (release 28e: flying on its back). `walkFrame(phase)` turns a
// place in the stride (0 to 1) into the frame.
(function (root) {
  const U = 4; // drawn at four times the size
  const FRAMES = 12; // (11: sitting astride a Pokémon, release 28e)
  const SIT = 11;
  // The stride: its eight frames in order (the phase 0, 1/8 ... 7/8).
  const CYCLE = [1, 5, 6, 7, 2, 8, 9, 10];
  const PHASE = { 1: 0, 5: 0.125, 6: 0.25, 7: 0.375, 2: 0.5, 8: 0.625, 9: 0.75, 10: 0.875 };
  function walkFrame(p) { const q = ((p % 1) + 1) % 1; return CYCLE[Math.floor(q * 8) % 8]; }

  // ------------------------------------------------------------------------------------------------ colour helpers
  function hex(c) { const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(c || '').trim()); if (!m) return [128, 128, 128]; let h = m[1]; if (h.length === 3) h = h.split('').map((x) => x + x).join(''); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); }
  function mix(c, d, t) { const a = hex(c), b = hex(d); return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',')})`; }
  const shade = (c, t) => mix(c, '#000000', t), tint = (c, t) => mix(c, '#ffffff', t);

  // ------------------------------------------------------------------------------------------------ the figure
  // Draws one person into g (already scaled so 1 = one map pixel), facing down, up or left (right is left mirrored).
  function figure(g, L, dir, frame) {
    const side = dir === 'left' || dir === 'right';
    const walking = PHASE[frame] != null;
    const p = walking ? PHASE[frame] : 0;
    const s = Math.sin(p * Math.PI * 2);
    const bob = walking ? -0.55 * Math.abs(Math.sin(p * Math.PI * 2)) : 0; // up at the passing steps
    const blink = frame === 3, wave = frame === 4;
    const hand = L.mitt || L.skin;
    const top = L.top, top2 = L.top2 || shade(L.top, 0.25);
    const ink = 'rgba(20,16,28,.55)';
    const fillPath = (col, f) => { g.fillStyle = col; g.beginPath(); f(); g.fill(); };
    const ell = (x, y, rx, ry, col, rot = 0) => fillPath(col, () => g.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot, 0, Math.PI * 2));
    const limb = (x0, y0, x1, y1, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
    const rrect = (x, y, w, h, r, col) => fillPath(col, () => { g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); });

    const hipY = 14.4 + bob, shY = 10.2 + bob, headY = 5.6 + bob;
    // ---- legs
    const legCol = L.legs, legLow = L.shorts ? L.skin : L.legs;
    const shoe = (x, y, toward) => ell(x + toward * 0.5, y, 1.55, 0.85, L.shoes);
    const sit = frame === SIT;
    if (sit) {
      // astride: the thighs forward over its back, the shins hanging down its sides
      if (side) {
        for (const near of [false, true]) {
          const c = near ? legCol : shade(legCol, 0.22), c2 = near ? legLow : shade(legLow, 0.22), off = near ? 0.4 : -0.4;
          limb(8, hipY, 5.2 + off, hipY + 0.6, 2.3, c); limb(5.2 + off, hipY + 0.6, 5.6 + off, hipY + 3.6, 2.1, c2);
          shoe(5.6 + off, hipY + 4.0, -1);
        }
      } else {
        for (const k of [-1, 1]) { limb(8 + k * 1.6, hipY, 8 + k * 4.2, hipY + 1.2, 2.3, legCol); limb(8 + k * 4.2, hipY + 1.2, 8 + k * 4.6, hipY + 3.8, 2.1, legLow); shoe(8 + k * 4.6, hipY + 4.2, 0); }
      }
    } else if (side) {
      // facing left: the near leg and the far one, swinging from the hip; the knee bends on the way forward
      const len = 4.4;
      const leg = (a, near) => {
        const kx = 8 + Math.sin(a) * len * 0.5, ky = hipY + Math.cos(a) * len * 0.5 - (a < 0 ? 0.35 : 0);
        const fx = 8 + Math.sin(a) * len, fy = Math.min(19, hipY + Math.cos(a) * len - (a < -0.2 ? 0.6 : 0));
        const c = near ? legCol : shade(legCol, 0.22), c2 = near ? legLow : shade(legLow, 0.22);
        limb(8, hipY, kx, ky, 2.3, c); limb(kx, ky, fx, fy, 2.1, c2);
        shoe(fx, fy + 0.2, -1);
      };
      const a = walking ? s * 0.55 : 0;
      leg(a, false); leg(-a, true);
    } else {
      // facing the viewer or away: the legs side by side, one lifting with each step
      for (const [x, k] of [[6.3, 1], [9.7, -1]]) {
        const lift = walking ? Math.max(0, k * s) * 1.3 : 0;
        const y1 = 18.6 - lift;
        rrect(x - 1.2, hipY - 0.3, 2.4, y1 - hipY + 0.6, 1.1, legCol);
        if (L.shorts) rrect(x - 1.1, hipY + 1.7, 2.2, Math.max(0.5, y1 - hipY - 1.7), 1, L.skin);
        shoe(x, y1 + 0.3, 0);
      }
    }
    // ---- the far arm (side view), behind the body
    const armLen = 4.1;
    const sideArm = (near) => {
      const a = sit ? 0.9 : wave && near ? -2.6 : (walking ? (near ? -s : s) * 0.6 : 0.05);
      const x0 = 8.1, y0 = shY + 0.8, x1 = x0 + Math.sin(a) * armLen, y1 = y0 + Math.cos(a) * armLen;
      limb(x0, y0, x1, y1, 1.9, near ? top : shade(top, 0.25));
      ell(x1, y1, 0.95, 0.95, near ? hand : shade(hand, 0.2));
    };
    if (side) sideArm(false);
    // ---- the body
    const wTop = side ? 6.0 : 8.4, wWaist = side ? 5.4 : 7.2, cx = 8;
    const bodyEnd = L.coat || L.parka ? hipY + 2.2 : hipY + 0.3;
    const grad = g.createLinearGradient(0, shY, 0, bodyEnd);
    grad.addColorStop(0, tint(top, 0.12)); grad.addColorStop(1, shade(top, 0.12));
    fillPath(grad, () => {
      g.moveTo(cx - wTop / 2 + 0.9, shY); g.quadraticCurveTo(cx - wTop / 2, shY, cx - wTop / 2, shY + 1.1);
      g.lineTo(cx - wWaist / 2 - (L.parka ? 0.6 : 0), bodyEnd); g.lineTo(cx + wWaist / 2 + (L.parka ? 0.6 : 0), bodyEnd);
      g.lineTo(cx + wTop / 2, shY + 1.1); g.quadraticCurveTo(cx + wTop / 2, shY, cx + wTop / 2 - 0.9, shY); g.closePath();
    });
    if (L.skirt) fillPath(L.legs, () => { g.moveTo(cx - wWaist / 2, hipY - 0.6); g.lineTo(cx + wWaist / 2, hipY - 0.6); g.lineTo(cx + wWaist / 2 + 1.3, hipY + 2.2); g.quadraticCurveTo(cx, hipY + 2.8, cx - wWaist / 2 - 1.3, hipY + 2.2); g.closePath(); });
    if (dir !== 'up') {
      if (L.vest && !side) { rrect(cx - wTop / 2 + 0.2, shY + 0.4, 2.1, bodyEnd - shY - 0.6, 0.6, top2); rrect(cx + wTop / 2 - 2.3, shY + 0.4, 2.1, bodyEnd - shY - 0.6, 0.6, top2); }
      if (L.straps && !side) { limb(cx - 2.2, shY + 0.3, cx - 2.2, bodyEnd - 0.3, 0.7, top2); limb(cx + 2.2, shY + 0.3, cx + 2.2, bodyEnd - 0.3, 0.7, top2); }
      if (L.coat) limb(cx + (side ? -1.6 : 0), shY + 0.8, cx + (side ? -1.6 : 0), bodyEnd - 0.2, 0.8, top2);
      if (L.mark && dir === 'down') ell(cx, shY + 2.3, 1.1, 1.1, top2);
      if (!L.vest && !L.straps && !L.coat && !L.parka && dir === 'down') fillPath(top2, () => { g.moveTo(cx - 2.2, shY + 0.1); g.quadraticCurveTo(cx, shY + 1.8, cx + 2.2, shY + 0.1); g.closePath(); });
    }
    if (L.plaid) { g.globalAlpha = 0.45; for (let y = shY + 1; y < bodyEnd; y += 1.6) limb(cx - wTop / 2 + 0.4, y, cx + wTop / 2 - 0.4, y, 0.4, top2); g.globalAlpha = 1; }
    if (L.parka) { for (const yy of [shY + 2, shY + 3.8]) limb(cx - wTop / 2 - 0.2, yy, cx + wTop / 2 + 0.2, yy, 0.45, top2); ell(cx, shY - 0.1, wTop / 2 - 0.4, 1.0, L.fur || '#ffffff'); }
    if (L.bag && dir !== 'up') { if (side) rrect(cx + 1.6, shY + 1.2, 3, 3.4, 0.8, L.bag); else rrect(cx + wWaist / 2 - 0.4, hipY - 2.4, 2.6, 3, 0.8, L.bag); }
    if (L.bag && dir === 'up') rrect(cx - 2.6, shY + 0.6, 5.2, 4.2, 1, L.bag);
    // ---- the arms (front or back views), and the near arm (side)
    if (side) sideArm(true);
    else {
      for (const [k, sx] of [[-1, cx - wTop / 2 + 0.4], [1, cx + wTop / 2 - 0.4]]) {
        let x1, y1;
        if (sit) { x1 = sx - k * 0.4; y1 = shY + 3.6; } // holding on in front
        else if (wave && k === 1) { x1 = sx + 1.3; y1 = shY - 3.3; } // waving
        else {
          // hanging a little outward; swinging forward (shorter, seen end-on) and back with the step
          const sw = walking ? k * s : 0;
          x1 = sx + k * 0.7; y1 = shY + 0.7 + armLen * (1 - 0.2 * Math.max(0, sw));
        }
        limb(sx, shY + 0.7, x1, y1, 1.8, top);
        ell(x1, y1, 0.9, 0.9, hand);
      }
    }
    if (L.scarf) { rrect(cx - wTop / 2 + 0.4, shY - 0.7, wTop - 0.8, 1.5, 0.7, L.scarf); if (dir !== 'up') rrect(side ? cx + 1 : cx + 1.2, shY + 0.4, 1.3, 2.6, 0.5, L.scarf); }
    // ---- the head
    const hx = side ? 7.6 : 8;
    const hg = g.createRadialGradient(hx - 1.2, headY - 1.4, 0.5, hx, headY, 4.8);
    hg.addColorStop(0, tint(L.skin, 0.12)); hg.addColorStop(1, shade(L.skin, 0.1));
    ell(hx, headY, 4.35, 4.15, hg);
    hair(g, L, dir, hx, headY, ell, fillPath, rrect, limb);
    // ---- the face
    const eye = '#1c1a28';
    if (dir === 'down') {
      for (const ex of [hx - 1.6, hx + 1.6]) {
        if (blink || L.eyes === 'line') limb(ex - 0.55, headY + 1.2, ex + 0.55, headY + 1.2, 0.45, eye);
        else { ell(ex, headY + 1.0, 0.55, 0.8, eye); ell(ex + 0.18, headY + 0.75, 0.2, 0.22, '#ffffff'); }
      }
      ell(hx - 2.7, headY + 2.3, 0.75, 0.42, 'rgba(255,110,120,.35)'); ell(hx + 2.7, headY + 2.3, 0.75, 0.42, 'rgba(255,110,120,.35)');
      g.strokeStyle = 'rgba(80,30,30,.55)'; g.lineWidth = 0.35; g.beginPath(); g.arc(hx, headY + 2.3, 0.6, 0.25 * Math.PI, 0.75 * Math.PI); g.stroke();
    } else if (side) {
      const ex = hx - 2.5;
      if (blink || L.eyes === 'line') limb(ex - 0.5, headY + 1.2, ex + 0.4, headY + 1.2, 0.45, eye);
      else { ell(ex, headY + 1.0, 0.5, 0.78, eye); ell(ex - 0.12, headY + 0.75, 0.18, 0.2, '#ffffff'); }
      ell(ex + 0.4, headY + 2.3, 0.7, 0.4, 'rgba(255,110,120,.35)');
    }
    winter(g, L, dir, hx, headY, ell, rrect, limb);
    // ---- skis or a board under the feet
    if (L.skis) { if (side) rrect(1, 19.1, 14, 0.7, 0.35, L.skis); else { rrect(5.3, 15.5, 1.6, 4.4, 0.6, L.skis); rrect(9.1, 15.5, 1.6, 4.4, 0.6, L.skis); } limb(side ? 11 : 3, shY + 1, side ? 12 : 2.6, 19.2, 0.4, '#9aa3ae'); if (!side) limb(13, shY + 1, 13.4, 19.2, 0.4, '#9aa3ae'); }
    if (L.board && !L.skis) rrect(side ? 1.5 : 2, side ? 19 : 18.4, side ? 13 : 12, side ? 0.8 : 1.4, 0.5, L.board);
    void ink;
  }

  // Hair and hats, by style.
  function hair(g, L, dir, hx, hy, ell, fillPath, rrect, limb) {
    const H = L.hair, side = dir === 'left' || dir === 'right', up = dir === 'up';
    const dark = shade(H, 0.2);
    // the hair over the top of the head (a cap of it), the face open below the fringe
    const capHair = (low = 0) => fillPath(H, () => {
      if (up) { g.ellipse(hx, hy - 0.1, 4.55, 4.35 + low, 0, 0, Math.PI * 2); return; }
      if (side) { g.moveTo(hx - 4.1, hy - 0.3); g.ellipse(hx, hy - 0.2, 4.5, 4.4, 0, Math.PI * 1.05, Math.PI * 2.32); g.lineTo(hx + 1.2, hy + 1.6 + low); g.quadraticCurveTo(hx - 1.6, hy - 0.8, hx - 4.1, hy - 0.3); g.closePath(); return; }
      g.ellipse(hx, hy - 0.4, 4.55, 4.0, 0, Math.PI, Math.PI * 2);
      g.quadraticCurveTo(hx + 3.0, hy + 0.6, hx + 1.4, hy - 0.4); g.quadraticCurveTo(hx, hy + 0.3, hx - 1.6, hy - 0.5); g.quadraticCurveTo(hx - 3.0, hy + 0.6, hx - 4.55, hy - 0.4);
    });
    const longHair = (to = 12.5) => {
      if (up) fillPath(H, () => { g.moveTo(hx - 4.6, hy); g.quadraticCurveTo(hx - 5, to, hx - 3.4, to); g.lineTo(hx + 3.4, to); g.quadraticCurveTo(hx + 5, to, hx + 4.6, hy); g.closePath(); });
      else if (side) fillPath(dark, () => { g.moveTo(hx + 0.5, hy - 1); g.quadraticCurveTo(hx + 5.2, hy + 1, hx + 4.4, to); g.lineTo(hx + 1.2, to - 0.5); g.quadraticCurveTo(hx + 1.6, hy + 2, hx + 0.5, hy - 1); });
      else { rrect(hx - 5.2, hy - 0.5, 2.2, to - hy + 0.5, 1.1, dark); rrect(hx + 3.0, hy - 0.5, 2.2, to - hy + 0.5, 1.1, dark); }
    };
    switch (L.style) {
      case 'cap': {
        if (!up) longHair(hy + 3.4);
        capHair();
        fillPath(L.hat, () => g.ellipse(hx, hy - 1.2, 4.5, 3.4, 0, Math.PI, Math.PI * 2));
        rrect(hx - 4.5, hy - 1.6, 9, 1.0, 0.4, L.hat);
        if (dir === 'down') { fillPath(L.hat2 || '#fff', () => g.ellipse(hx, hy - 2.4, 1.8, 1.4, 0, 0, Math.PI * 2)); ell(hx, hy - 0.4, 4.8, 0.9, shade(L.hat, 0.25)); }
        else if (side) ell(hx - 4.4, hy - 0.7, 2.6, 0.75, shade(L.hat, 0.2));
        else limb(hx - 1.5, hy - 0.4, hx + 1.5, hy - 0.4, 0.6, shade(L.hat, 0.3));
        break;
      }
      case 'spiky': {
        capHair();
        const n = side ? 4 : 5;
        for (let i = 0; i < n; i++) {
          const x = hx - 3.6 + (7.2 * i) / (n - 1) + (side ? 0.8 : 0);
          fillPath(H, () => { g.moveTo(x - 1.4, hy - 2.4); g.lineTo(x + (side ? 1.4 : 0.2), hy - 5.6 - (i % 2) * 0.6); g.lineTo(x + 1.4, hy - 2.4); g.closePath(); });
        }
        break;
      }
      case 'pony': {
        capHair();
        const tx = up ? hx : side ? hx + 4.2 : hx + 4.0;
        fillPath(dark, () => g.ellipse(tx, hy - 0.4, up ? 1.6 : 1.4, 3.2, side ? 0.5 : 0.25, 0, Math.PI * 2));
        ell(tx - 0.4, hy - 3.0, 0.8, 0.6, L.top2 || '#d33');
        break;
      }
      case 'long': {
        longHair(13.2);
        capHair();
        if (L.hatKind === 'beanie') { fillPath(L.hat, () => g.ellipse(hx, hy - 1.6, 4.5, 3.4, 0, Math.PI, Math.PI * 2)); rrect(hx - 4.6, hy - 2.0, 9.2, 1.2, 0.5, tint(L.hat, 0.1)); ell(hx, hy - 5.1, 0.9, 0.9, L.hat2 || '#e05a9a'); }
        if (L.hatKind === 'fedora') { ell(hx, hy - 1.4, 6.0, 1.1, L.hat); fillPath(L.hat, () => g.ellipse(hx, hy - 1.8, 3.6, 3.0, 0, Math.PI, Math.PI * 2)); rrect(hx - 3.6, hy - 2.6, 7.2, 0.9, 0.3, L.hat2 || '#222'); }
        break;
      }
      case 'bandana': {
        if (!up) longHair(hy + 3.2);
        capHair();
        fillPath(L.hat, () => g.ellipse(hx, hy - 1.7, 4.4, 2.8, 0, Math.PI, Math.PI * 2));
        rrect(hx - 4.4, hy - 2.1, 8.8, 1.1, 0.4, L.hat);
        for (const dx of [-2, 0.5, 2.5]) ell(hx + dx, hy - 3.1, 0.35, 0.35, L.hat2 || '#fff');
        if (up || side) fillPath(L.hat, () => { const bx = side ? hx + 4 : hx + 1; g.moveTo(bx, hy - 2); g.lineTo(bx + 2.4, hy - 0.6); g.lineTo(bx + 0.8, hy + 0.2); g.closePath(); });
        break;
      }
      case 'jessie': {
        fillPath(dark, () => { g.moveTo(hx + 1, hy - 3.5); g.bezierCurveTo(hx + 9, hy - 4, hx + 8.5, hy + 8, hx + 3, hy + 8.5); g.bezierCurveTo(hx + 6, hy + 5, hx + 5, hy, hx + 1, hy - 1); g.closePath(); });
        capHair(0.4);
        break;
      }
      case 'james': {
        capHair();
        if (!up) { fillPath(H, () => g.ellipse(hx + (side ? 2.6 : 3.6), hy + 0.6, 1.3, 2.4, 0.2, 0, Math.PI * 2)); if (!side) fillPath(H, () => g.ellipse(hx - 3.6, hy + 0.6, 1.3, 2.4, -0.2, 0, Math.PI * 2)); }
        break;
      }
      case 'joy': {
        capHair();
        for (const k of side ? [1] : [-1, 1]) fillPath(H, () => g.ellipse(hx + k * 4.8, hy + 1.2, 1.9, 2.6, 0, 0, Math.PI * 2));
        fillPath('#ffffff', () => g.ellipse(hx, hy - 3.3, 2.4, 1.4, 0, 0, Math.PI * 2));
        rrect(hx - 0.35, hy - 4.2, 0.7, 1.8, 0.2, '#e03050'); rrect(hx - 0.9, hy - 3.65, 1.8, 0.7, 0.2, '#e03050');
        break;
      }
      case 'bucket': {
        capHair();
        fillPath(L.hat, () => g.ellipse(hx, hy - 1.4, 3.9, 3.4, 0, Math.PI, Math.PI * 2));
        fillPath(shade(L.hat, 0.12), () => { g.moveTo(hx - 3.9, hy - 1.5); g.lineTo(hx + 3.9, hy - 1.5); g.lineTo(hx + 5.6, hy + 0.2); g.lineTo(hx - 5.6, hy + 0.2); g.closePath(); });
        rrect(hx - 3.9, hy - 2.4, 7.8, 0.8, 0.3, L.hat2 || shade(L.hat, 0.3));
        break;
      }
      case 'straw': {
        capHair();
        ell(hx, hy - 1.0, 7.2, 1.5, L.hat);
        fillPath(L.hat, () => g.ellipse(hx, hy - 1.4, 3.6, 3.0, 0, Math.PI, Math.PI * 2));
        rrect(hx - 3.6, hy - 2.2, 7.2, 0.8, 0.3, L.hat2 || '#c33');
        break;
      }
      default: capHair();
    }
  }

  // Winter gear (release 20c): beanie, trapper hat, earmuffs, goggles.
  function winter(g, L, dir, hx, hy, ell, rrect, limb) {
    const side = dir === 'left' || dir === 'right';
    if (L.beanie) { g.fillStyle = L.beanie; g.beginPath(); g.ellipse(hx, hy - 1.5, 4.5, 3.6, 0, Math.PI, Math.PI * 2); g.fill(); rrect(hx - 4.6, hy - 1.9, 9.2, 1.2, 0.5, L.pom || '#ffffff'); ell(hx, hy - 5.3, 1.0, 1.0, L.pom || '#ffffff'); }
    if (L.trapper) { g.fillStyle = L.trapper; g.beginPath(); g.ellipse(hx, hy - 1.4, 4.6, 3.6, 0, Math.PI, Math.PI * 2); g.fill(); rrect(hx - 4.6, hy - 1.8, 9.2, 1.0, 0.4, '#d9c79a'); if (dir !== 'up') { rrect(hx - 5.0, hy - 1, 1.8, 4.2, 0.8, '#d9c79a'); if (!side) rrect(hx + 3.2, hy - 1, 1.8, 4.2, 0.8, '#d9c79a'); } }
    if (L.muffs && dir !== 'up') { limb(hx - 4, hy - 3.6, hx + 4, hy - 3.6, 0.5, L.muffs); if (side) ell(hx + 1.2, hy + 0.6, 1.3, 1.5, L.muffs); else { ell(hx - 4.4, hy + 0.6, 1.2, 1.5, L.muffs); ell(hx + 4.4, hy + 0.6, 1.2, 1.5, L.muffs); } }
    if (L.goggles) {
      if (dir === 'up') limb(hx - 4.3, hy - 0.6, hx + 4.3, hy - 0.6, 0.9, '#2a2a33');
      else if (side) { limb(hx - 4.3, hy + 0.9, hx + 2, hy + 0.9, 0.9, '#2a2a33'); ell(hx - 2.6, hy + 0.9, 1.1, 0.8, '#7fd4ff'); }
      else { limb(hx - 4.4, hy + 0.9, hx + 4.4, hy + 0.9, 0.9, '#2a2a33'); ell(hx - 1.6, hy + 0.9, 1.1, 0.8, '#7fd4ff'); ell(hx + 1.6, hy + 0.9, 1.1, 0.8, '#7fd4ff'); }
    }
  }

  // ------------------------------------------------------------------------------------------------ sheets
  const sheets = new Map(), faces = new Map();
  // The figure at four times the size, outlined (one frame).
  function bigFrame(L, dir, frame) {
    const c = document.createElement('canvas'); c.width = 16 * U; c.height = 20 * U;
    const g = c.getContext('2d');
    g.save();
    if (dir === 'right') { g.translate(16 * U, 0); g.scale(-U, U); } else g.scale(U, U);
    figure(g, L, dir === 'right' ? 'left' : dir, frame);
    g.restore();
    // an outline round the whole figure
    const o = document.createElement('canvas'); o.width = c.width; o.height = c.height;
    const og = o.getContext('2d');
    og.drawImage(c, 0, 0); og.globalCompositeOperation = 'source-in'; og.fillStyle = '#16131c'; og.fillRect(0, 0, o.width, o.height);
    const out = document.createElement('canvas'); out.width = c.width; out.height = c.height;
    const x = out.getContext('2d');
    const r = 2.6;
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; x.drawImage(o, Math.cos(a) * r, Math.sin(a) * r); }
    x.drawImage(c, 0, 0);
    return out;
  }
  // The detailed sheet (for portraits) and the map's (16 × 20 a frame).
  function big(L) {
    const c = document.createElement('canvas'); c.width = 16 * U * FRAMES; c.height = 20 * U * 4;
    const g = c.getContext('2d');
    ['down', 'up', 'left', 'right'].forEach((dir, row) => {
      for (let f = 0; f < FRAMES; f++) {
        // a soft shadow under each frame, then the figure
        g.globalAlpha = 0.25; g.fillStyle = '#000'; g.beginPath(); g.ellipse((f * 16 + 8) * U, (row * 20 + 19.2) * U, 4.8 * U, 1.5 * U, 0, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
        g.drawImage(bigFrame(L, dir, f), f * 16 * U, row * 20 * U);
      }
    });
    return c;
  }
  function sheet(look, L) {
    if (sheets.has(look)) return sheets.get(look);
    const B = hi(look, L);
    const c = document.createElement('canvas'); c.width = 16 * FRAMES; c.height = 20 * 4;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    // a soft shadow under each, then the figure made small (in two halvings, so it stays smooth)
    const half = document.createElement('canvas'); half.width = B.width / 2; half.height = B.height / 2;
    const hg = half.getContext('2d'); hg.imageSmoothingEnabled = true; hg.imageSmoothingQuality = 'high'; hg.drawImage(B, 0, 0, half.width, half.height);
    g.drawImage(half, 0, 0, c.width, c.height);
    sheets.set(look, c);
    return c;
  }
  // A person's picture for menus and cards, sharp at any size.
  function portrait(look, L, scale = 4, dir = 'down') {
    const c = document.createElement('canvas'); c.width = 16 * scale; c.height = 20 * scale;
    const g = c.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    const key = `${look}|${dir}`;
    if (!faces.has(key)) faces.set(key, bigFrame(L, dir, 0));
    g.drawImage(faces.get(key), 0, 0, 16 * U, 20 * U, 0, 0, 16 * scale, 20 * scale);
    return c;
  }

  // The detailed sheet (four times the size): what the map draws people from, so they show at the screen's own sharpness
  // (the map is drawn zoomed onto the full-size screen, as the Pokémon are).
  const his = new Map();
  function hi(look, L) {
    if (!his.has(look)) his.set(look, big(L));
    return his.get(look);
  }
  root.WAPeople = { sheet, hi, U, portrait, walkFrame, FRAMES, SIT };
})(window);
