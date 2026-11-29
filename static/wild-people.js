// Wild Adventures: the people on the map, drawn properly (release 28c; the owner, 24 Nov 2026: "Since pokemon animation
// are now identifiable in the map, they have curves etc. upgrade the characters animation in the map as well.
// Characters look like walking capsules").
//
// Release 29d (the owner: "All characters should remain visually identifiable as their selected or assigned
// characters ... Improve clothing details, hairstyles, facial features, accessories, colors, and overall proportions.
// Ensure characters do not become generic human models ... if you need to increase the height you may do so a little.
// I currently cannot see James from Team Rocket"): a little taller (a smaller head, longer legs and body); faces with
// eyes of their own colour (iris, pupil, shine, lashes), brows, a nose and a mouth; clothes built of parts (sleeves
// short or long, an undershirt, an open jacket or vest, a crop top, a belt, gloves short or to the elbow, boots to the
// knee or the thigh, socks, a skirt over shorts) and each named character's own marks: Ash's League cap, his green
// gloves and backpack and the marks on his cheeks; Misty's side ponytail and suspenders; Brock's narrow eyes and
// green vest; Gary's swept hair and pendant; May's bandana and hair flaps; Dawn's hair clips and beanie; Serena's
// fedora; Jessie's great curl of hair, her earrings, long gloves and boots; James's lavender fringe and his rose;
// Team Rocket's red R; Professor Oak's swept grey hair and lab coat; Nurse Joy's loops and cap; Officer Jenny's
// police cap and tie; Tracey's headband; Cassidy's curled pigtails; Flannery's flame of a ponytail; Blaine's bald
// head, moustache and sunglasses.
//
// Every trainer and townsperson is drawn with curves at four times the map's size, shaded, outlined, and then made
// small the way a Pokémon's picture is, so the edges come out soft and round. The walk has eight frames: the legs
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
  const FEM = new Set(['misty', 'may', 'dawn', 'serena', 'jessie', 'joy', 'cassidy', 'flannery', 'long', 'pony']);

  // ------------------------------------------------------------------------------------------------ the figure
  // Draws one person into g (already scaled so 1 = one map pixel), facing down, up or left (right is left mirrored).
  function figure(g, L, dir, frame) {
    const side = dir === 'left' || dir === 'right', up = dir === 'up', down = dir === 'down';
    const walking = PHASE[frame] != null;
    const p = walking ? PHASE[frame] : 0;
    const s = Math.sin(p * Math.PI * 2);
    const bob = walking ? -0.5 * Math.abs(Math.sin(p * Math.PI * 2)) : 0; // up at the passing steps
    const blink = frame === 3, wave = frame === 4, sit = frame === SIT;
    const fem = L.f != null ? L.f : (L.skirt || FEM.has(L.style));
    const glove = L.gloves || L.mitt, hand = glove || L.skin;
    const top = L.top, top2 = L.top2 || shade(L.top, 0.25);
    const sleeveCol = L.sleeveCol || top;
    const fillPath = (col, f) => { g.fillStyle = col; g.beginPath(); f(); g.fill(); };
    const ell = (x, y, rx, ry, col, rot = 0) => fillPath(col, () => g.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot, 0, Math.PI * 2));
    const limb = (x0, y0, x1, y1, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
    const rrect = (x, y, w, h, r, col) => fillPath(col, () => { r = Math.min(r, w / 2, h / 2); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); });
    const T = { g, L, dir, side, up, down, fem, fillPath, ell, limb, rrect };

    // Taller than before (release 29d): a smaller head, a longer body and legs.
    const headY = 4.9 + bob, shY = 9.3 + bob, hipY = 13.8 + bob, footY = 19.3;
    const cx = 8, hx = side ? 7.7 : 8;
    T.hx = hx; T.hy = headY; T.shY = shY; T.hipY = hipY;
    // ---- behind everything: the hair that falls down the back, a backpack seen from behind or the side
    hairBack(T);
    if (L.backpack && (up || side)) { if (up) { rrect(cx - 2.9, shY + 0.4, 5.8, 4.8, 1.2, L.backpack); rrect(cx - 2.4, shY + 2.4, 4.8, 1.0, 0.4, shade(L.backpack, 0.2)); } else rrect(cx + 1.6, shY + 0.6, 2.6, 4.4, 1, L.backpack); }
    // ---- legs
    const legCol = L.legs, shorts = !!L.shorts;
    const lowCol = (y) => (L.boots && y > (L.bootsHigh ? hipY + 1.4 : hipY + 3.1) ? L.boots : L.socks && y > hipY + 2.4 ? L.socks : shorts && y > hipY + 1.8 ? L.skin : legCol);
    const shoe = (x, y, toward) => { ell(x + toward * 0.55, y, 1.45, 0.8, L.shoes); ell(x + toward * 0.55, y + 0.35, 1.45, 0.4, shade(L.shoes, 0.35)); };
    // A leg from the hip to the foot, in two parts (thigh, shin), coloured for shorts, socks and boots.
    const leg = (hx0, hy0, kx, ky, fx, fy, near) => {
      const k = near ? 0 : 0.22;
      limb(hx0, hy0, kx, ky, 2.25, shade(lowCol(hy0 + 0.6), k));
      if (shorts) limb(hx0, hy0, hx0 + (kx - hx0) * 0.45, hy0 + (ky - hy0) * 0.45, 2.45, shade(legCol, k));
      limb(kx, ky, fx, fy, 2.0, shade(lowCol(ky + 0.3), k));
      if (L.boots && !L.bootsHigh) limb(kx + (fx - kx) * 0.15, ky + (fy - ky) * 0.15, fx, fy, 2.15, shade(L.boots, k));
      if (L.boots && L.bootsHigh) { limb(hx0 + (kx - hx0) * 0.5, hy0 + (ky - hy0) * 0.5, kx, ky, 2.3, shade(L.boots, k)); limb(kx, ky, fx, fy, 2.15, shade(L.boots, k)); }
    };
    if (sit) {
      // astride: the thighs forward over its back, the shins hanging down its sides
      if (side) for (const near of [false, true]) { const off = near ? 0.4 : -0.4; leg(8, hipY, 5.2 + off, hipY + 0.6, 5.6 + off, hipY + 3.6, near); shoe(5.6 + off, hipY + 4.0, -1); }
      else for (const k of [-1, 1]) { leg(8 + k * 1.5, hipY, 8 + k * 4.2, hipY + 1.2, 8 + k * 4.6, hipY + 3.8, true); shoe(8 + k * 4.6, hipY + 4.2, 0); }
    } else if (side) {
      const len = 5.4;
      const one = (a, near) => {
        const kx = 8 + Math.sin(a) * len * 0.5, ky = hipY + Math.cos(a) * len * 0.5 - (a < 0 ? 0.35 : 0);
        const fx = 8 + Math.sin(a) * len, fy = Math.min(footY - 0.2, hipY + Math.cos(a) * len - (a < -0.2 ? 0.6 : 0));
        leg(8, hipY, kx, ky, fx, fy, near); shoe(fx, fy + 0.25, -1);
      };
      const a = walking ? s * 0.55 : 0;
      one(a, false); one(-a, true);
    } else {
      for (const [x, k] of [[cx - 1.45, 1], [cx + 1.45, -1]]) {
        const lift = walking ? Math.max(0, k * s) * 1.4 : 0;
        const fy = footY - 0.5 - lift;
        leg(x, hipY, x + (fem ? 0.1 * k : 0), hipY + (fy - hipY) * 0.5, x, fy, true);
        shoe(x, fy + 0.45, 0);
      }
    }
    // ---- the far arm (side view), behind the body
    const upper = 2.5, fore = 2.4;
    const arm = (x0, y0, a, a2, near, k) => {
      // shoulder → elbow → hand; sleeves short or long, gloves short or to the elbow
      const ex = x0 + Math.sin(a) * upper, ey = y0 + Math.cos(a) * upper, hx1 = ex + Math.sin(a2) * fore, hy1 = ey + Math.cos(a2) * fore;
      const sh = near ? 0 : 0.25;
      const sleeveShort = L.sleeve === 'short', bare = L.sleeve === 'none';
      limb(x0, y0, ex, ey, 1.85, shade(bare ? L.skin : sleeveCol, sh));
      if (sleeveShort) { limb(x0, y0, x0 + (ex - x0) * 0.6, y0 + (ey - y0) * 0.6, 2.05, shade(sleeveCol, sh)); limb(x0 + (ex - x0) * 0.55, y0 + (ey - y0) * 0.55, x0 + (ex - x0) * 0.62, y0 + (ey - y0) * 0.62, 2.1, shade(L.sleeveTrim || tint(sleeveCol, 0.5), sh)); }
      limb(ex, ey, hx1, hy1, 1.7, shade(L.gloveLong && glove ? glove : bare || sleeveShort ? L.skin : sleeveCol, sh));
      if (L.gloveLong && glove) limb(ex - Math.sin(a) * 0.4, ey - Math.cos(a) * 0.4, hx1, hy1, 1.85, shade(glove, sh));
      else if (glove && !bare && !sleeveShort && !L.mitt) limb(hx1 - Math.sin(a2) * 0.6, hy1 - Math.cos(a2) * 0.6, hx1, hy1, 1.9, shade(glove, sh));
      ell(hx1, hy1, 0.95, 0.95, shade(hand, sh));
      if (L.fingerless && glove) ell(hx1 + (k || 0) * 0.15, hy1 + 0.45, 0.6, 0.35, L.skin);
      return [hx1, hy1];
    };
    const sideArm = (near) => {
      const a = sit ? 0.9 : wave && near ? -2.7 : (walking ? (near ? -s : s) * 0.6 : 0.08);
      const a2 = sit ? 0.5 : wave && near ? -2.9 : a * 1.25 - (walking ? 0.15 : 0);
      return arm(8.0, shY + 0.7, a, a2, near);
    };
    if (side) sideArm(false);
    // ---- the body
    const wS = fem ? 6.6 : 7.4, wW = fem ? 4.9 : 6.0, wH = fem ? 6.2 : 6.3;
    const sw = side ? 0.74 : 1;
    const coatLong = L.coat || L.parka, bodyEnd = coatLong ? hipY + 2.6 : hipY + 0.4;
    const torso = (col, from, to) => {
      const grad = g.createLinearGradient(0, from, 0, to); grad.addColorStop(0, tint(col, 0.12)); grad.addColorStop(1, shade(col, 0.14));
      fillPath(grad, () => {
        const a = (wS / 2) * sw, b = (wW / 2) * sw, c = (wH / 2) * sw;
        g.moveTo(cx - a + 0.9, from); g.quadraticCurveTo(cx - a, from, cx - a, from + 1.1);
        g.quadraticCurveTo(cx - b - 0.2, (from + to) / 2, cx - c - (L.parka ? 0.6 : 0), to); g.lineTo(cx + c + (L.parka ? 0.6 : 0), to);
        g.quadraticCurveTo(cx + b + 0.2, (from + to) / 2, cx + a, from + 1.1); g.quadraticCurveTo(cx + a, from, cx + a - 0.9, from); g.closePath();
      });
    };
    // the neck
    rrect(hx - 0.8, shY - 1.4, 1.6, 1.8, 0.5, shade(L.skin, 0.12));
    torso(L.under && (L.jacket || L.vest) ? L.under : top, shY, bodyEnd);
    if (L.crop) { torso(L.skin, hipY - 2.0, hipY + 0.4); if (L.under2) torso(L.under2, hipY - 2.0, hipY - 1.2); }
    // the skirt (a skirt over shorts shows the shorts below it)
    if (L.skirt) fillPath(L.skirtCol || L.legs, () => { const b = (wW / 2) * sw; g.moveTo(cx - b, hipY - 0.7); g.lineTo(cx + b, hipY - 0.7); g.lineTo(cx + b + 1.4 * sw, hipY + 2.3); g.quadraticCurveTo(cx, hipY + 2.9, cx - b - 1.4 * sw, hipY + 2.3); g.closePath(); });
    if (L.skirt && L.pleats && !side) { g.globalAlpha = 0.35; for (const dx of [-1.6, 0, 1.6]) limb(cx + dx, hipY - 0.4, cx + dx * 1.3, hipY + 2.2, 0.3, shade(L.skirtCol || L.legs, 0.4)); g.globalAlpha = 1; }
    if (!up) {
      const a = (wS / 2) * sw;
      // an open jacket or vest over the undershirt: its two fronts
      if ((L.jacket || L.vest) && !side) { const jc = L.vest && typeof L.vest === 'string' ? L.vest : L.jacket && typeof L.jacket === 'string' ? L.jacket : top; rrect(cx - a + 0.1, shY + 0.2, 2.4, bodyEnd - shY - 0.4, 0.7, jc); rrect(cx + a - 2.5, shY + 0.2, 2.4, bodyEnd - shY - 0.4, 0.7, jc); if (L.collar) { fillPath(L.collar, () => { g.moveTo(cx - 2.6, shY - 0.1); g.lineTo(cx - 0.9, shY + 1.6); g.lineTo(cx - 2.4, shY + 2.0); g.closePath(); }); fillPath(L.collar, () => { g.moveTo(cx + 2.6, shY - 0.1); g.lineTo(cx + 0.9, shY + 1.6); g.lineTo(cx + 2.4, shY + 2.0); g.closePath(); }); } }
      if ((L.jacket || L.vest) && side) { const jc = L.vest && typeof L.vest === 'string' ? L.vest : L.jacket && typeof L.jacket === 'string' ? L.jacket : top; rrect(cx - 0.6, shY + 0.2, a + 0.4, bodyEnd - shY - 0.4, 0.8, jc); }
      if (L.straps && !side) { const sc = typeof L.straps === 'string' ? L.straps : top2; limb(cx - 1.9, shY + 0.2, cx - 1.7, hipY + 0.2, 0.75, sc); limb(cx + 1.9, shY + 0.2, cx + 1.7, hipY + 0.2, 0.75, sc); }
      if (L.coat) { const cc = L.coatCol || top; if (!side) { rrect(cx - a - 0.2, shY + 0.1, 2.3, bodyEnd - shY, 0.7, cc); rrect(cx + a - 2.1, shY + 0.1, 2.3, bodyEnd - shY, 0.7, cc); fillPath(tint(cc, 0.2), () => { g.moveTo(cx - 2.4, shY - 0.1); g.lineTo(cx - 0.8, shY + 1.8); g.lineTo(cx - 2.6, shY + 2.2); g.closePath(); g.moveTo(cx + 2.4, shY - 0.1); g.lineTo(cx + 0.8, shY + 1.8); g.lineTo(cx + 2.6, shY + 2.2); g.closePath(); }); } else rrect(cx - 1.2, shY + 0.1, a + 1.2, bodyEnd - shY, 0.8, cc); }
      if (L.tie && down) { fillPath(L.tie, () => { g.moveTo(cx - 0.5, shY + 0.3); g.lineTo(cx + 0.5, shY + 0.3); g.lineTo(cx + 0.7, shY + 3.2); g.lineTo(cx, shY + 3.9); g.lineTo(cx - 0.7, shY + 3.2); g.closePath(); }); }
      if (L.belt) { rrect(cx - (wW / 2) * sw - 0.1, hipY - 1.0, wW * sw + 0.2, 0.75, 0.3, L.belt); if (down) rrect(cx - 0.55, hipY - 1.1, 1.1, 0.95, 0.2, L.buckle || '#e8c25a'); }
      if (L.fanny && !up) rrect(side ? cx - 2.4 : cx + 0.6, hipY - 1.5, 2.6, 1.6, 0.6, L.fanny);
      if (L.necklace && down) { g.strokeStyle = L.necklace; g.lineWidth = 0.3; g.beginPath(); g.arc(cx, shY - 0.2, 1.7, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke(); ell(cx, shY + 1.6, 0.5, 0.6, L.necklace); }
      if (L.backpack && down) { limb(cx - 2.3, shY + 0.1, cx - 2.6, shY + 3.6, 0.7, L.backpack); limb(cx + 2.3, shY + 0.1, cx + 2.6, shY + 3.6, 0.7, L.backpack); }
      if (L.apron && down) rrect(cx - 2.0, shY + 1.6, 4.0, bodyEnd - shY - 1.0, 0.8, L.apron);
      // the collar of the shirt or a plain top's neckline
      if (!L.jacket && !L.vest && !L.coat && !L.parka && !L.crop && down) fillPath(top2, () => { g.moveTo(cx - 2.0, shY + 0.05); g.quadraticCurveTo(cx, shY + 1.7, cx + 2.0, shY + 0.05); g.closePath(); });
      if (L.crop && down && !L.straps) fillPath(top2, () => { g.moveTo(cx - 2.0, shY + 0.05); g.quadraticCurveTo(cx, shY + 1.4, cx + 2.0, shY + 0.05); g.closePath(); });
      // Team Rocket's R
      if (L.mark === 'R' || L.mark === true) { const big = L.mark === 'R'; if (down) { g.fillStyle = L.markCol || '#d8262e'; g.font = `bold ${big ? 3.6 : 2.6}px Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('R', cx, shY + (big ? 2.4 : 2.2)); } else if (side) { g.fillStyle = L.markCol || '#d8262e'; g.font = 'bold 2.4px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('R', cx - 1.4, shY + 2.2); } }
    }
    if (L.plaid) { g.globalAlpha = 0.45; for (let y = shY + 1; y < bodyEnd; y += 1.6) limb(cx - wS / 2 + 0.4, y, cx + wS / 2 - 0.4, y, 0.4, top2); g.globalAlpha = 1; }
    if (L.parka) { for (const yy of [shY + 2, shY + 3.8]) limb(cx - wS / 2 - 0.2, yy, cx + wS / 2 + 0.2, yy, 0.45, top2); ell(cx, shY - 0.1, wS / 2 - 0.4, 1.0, L.fur || '#ffffff'); }
    if (L.bag && !up) { if (side) rrect(cx + 1.6, shY + 1.2, 3, 3.4, 0.8, L.bag); else rrect(cx + wW / 2, hipY - 2.4, 2.6, 3, 0.8, L.bag); }
    if (L.bag && up) rrect(cx - 2.6, shY + 0.6, 5.2, 4.2, 1, L.bag);
    // ---- the arms (front or back views), and the near arm (side)
    let rose = null;
    if (side) rose = sideArm(true);
    else {
      for (const [k, sx] of [[-1, cx - wS / 2 + 0.5], [1, cx + wS / 2 - 0.5]]) {
        let a, a2;
        if (sit) { a = -k * 0.35; a2 = -k * 0.15; }
        else if (wave && k === 1) { a = 2.3; a2 = 2.9; }
        else { const sw2 = walking ? k * s : 0; a = k * 0.16 - sw2 * 0.12; a2 = a * 0.6; }
        const h1 = arm(sx, shY + 0.7, a, a2, true, k);
        if (k === -1) rose = h1;
      }
    }
    if (L.rose && rose && !up && !sit) { const [rx, ry] = rose; limb(rx, ry, rx + (side ? -0.6 : -0.3), ry - 2.6, 0.35, '#3f8a3c'); ell(rx + (side ? -0.7 : -0.35), ry - 3.0, 0.9, 0.8, '#d8262e'); ell(rx + (side ? -0.8 : -0.45), ry - 3.2, 0.4, 0.35, '#ff6a6a'); }
    if (L.scarf) { rrect(cx - wS / 2 + 0.4, shY - 0.7, wS - 0.8, 1.5, 0.7, L.scarf); if (!up) rrect(side ? cx + 1 : cx + 1.2, shY + 0.4, 1.3, 2.6, 0.5, L.scarf); }
    // ---- the head
    head(T, blink);
    // ---- skis or a board under the feet
    if (L.skis) { if (side) rrect(1, 19.3, 14, 0.7, 0.35, L.skis); else { rrect(5.3, 15.6, 1.6, 4.4, 0.6, L.skis); rrect(9.1, 15.6, 1.6, 4.4, 0.6, L.skis); } limb(side ? 11 : 3, shY + 1, side ? 12 : 2.6, 19.3, 0.4, '#9aa3ae'); if (!side) limb(13, shY + 1, 13.4, 19.3, 0.4, '#9aa3ae'); }
    if (L.board && !L.skis) rrect(side ? 1.5 : 2, side ? 19.2 : 18.6, side ? 13 : 12, side ? 0.8 : 1.4, 0.5, L.board);
  }

  // ------------------------------------------------------------------------------------------------ the head
  function head(T, blink) {
    const { g, L, dir, side, up, down, fem, fillPath, ell, limb, rrect, hx } = T;
    const hy = T.hy;
    const R = 3.95, Ry = 3.8;
    // ears, then the head
    if (!up && !L.noEars) { if (side) ell(hx + 1.2, hy + 0.6, 0.8, 1.0, shade(L.skin, 0.08)); else { ell(hx - R + 0.1, hy + 0.6, 0.7, 1.0, shade(L.skin, 0.08)); ell(hx + R - 0.1, hy + 0.6, 0.7, 1.0, shade(L.skin, 0.08)); } }
    const hg = g.createRadialGradient(hx - 1.2, hy - 1.3, 0.5, hx, hy, 4.6);
    hg.addColorStop(0, tint(L.skin, 0.14)); hg.addColorStop(1, shade(L.skin, 0.1));
    fillPath(hg, () => { if (side) { g.ellipse(hx, hy, R - 0.2, Ry, 0, 0, Math.PI * 2); } else { g.moveTo(hx - R, hy - 0.4); g.ellipse(hx, hy - 0.3, R, Ry - 0.2, 0, Math.PI, Math.PI * 2); g.quadraticCurveTo(hx + R, hy + 2.2, hx + 1.4, hy + 3.5); g.quadraticCurveTo(hx, hy + 4.0, hx - 1.4, hy + 3.5); g.quadraticCurveTo(hx - R, hy + 2.2, hx - R, hy - 0.4); } });
    if (side) fillPath(L.skin, () => { g.moveTo(hx - R + 0.4, hy + 0.4); g.quadraticCurveTo(hx - R - 0.5, hy + 1.2, hx - R + 0.1, hy + 1.7); g.lineTo(hx - R + 0.8, hy + 1.7); g.closePath(); }); // the nose in profile
    hairBase(T);
    // the face
    const eyeC = L.eye || '#4a3424', ink = '#1c1a28', browC = L.brow || shade(L.hair === 'none' ? '#5a4a3a' : L.hair, 0.35);
    const eye = (ex, ey, mirror) => {
      if (blink || L.eyes === 'line') { limb(ex - 0.6, ey + 0.3, ex + 0.6, ey + 0.3, 0.45, ink); return; }
      ell(ex, ey + 0.1, 0.72, 0.95, '#ffffff');
      ell(ex, ey + 0.2, 0.55, 0.8, eyeC); ell(ex, ey + 0.32, 0.28, 0.42, ink);
      ell(ex + 0.18 * mirror, ey - 0.12, 0.2, 0.22, '#ffffff');
      if (fem) { limb(ex - 0.8, ey - 0.62, ex + 0.75, ey - 0.75, 0.42, ink); limb(ex + 0.7 * mirror, ey - 0.7, ex + 1.05 * mirror, ey - 0.95, 0.3, ink); }
      else limb(ex - 0.75, ey - 0.68, ex + 0.75, ey - 0.68, 0.3, ink);
    };
    if (down) {
      const ey = hy + 0.75;
      if (!L.shades) { eye(hx - 1.55, ey, -1); eye(hx + 1.55, ey, 1); }
      // brows
      if (L.hair !== 'none' || L.brow) { const bl = L.browStyle === 'sharp' ? 0.35 : L.browStyle === 'cocky' ? 0.25 : 0; limb(hx - 2.3, ey - 1.35 - bl * 0.2, hx - 0.9, ey - 1.45 + bl, 0.38, browC); limb(hx + 0.9, ey - 1.45 + (L.browStyle === 'cocky' ? -0.2 : bl), hx + 2.3, ey - 1.35 - bl * 0.2, 0.38, browC); }
      ell(hx, hy + 1.95, 0.28, 0.2, shade(L.skin, 0.2)); // the nose
      if (L.mouth === 'grin') fillPath('#7a2a2a', () => { g.moveTo(hx - 0.9, hy + 2.65); g.quadraticCurveTo(hx, hy + 3.6, hx + 0.9, hy + 2.65); g.closePath(); });
      else { g.strokeStyle = 'rgba(90,30,30,.7)'; g.lineWidth = 0.32; g.beginPath(); g.arc(hx, hy + 2.35, 0.65, 0.25 * Math.PI, 0.75 * Math.PI); g.stroke(); }
      if (fem || L.blush) { ell(hx - 2.5, hy + 2.0, 0.7, 0.38, 'rgba(255,110,120,.32)'); ell(hx + 2.5, hy + 2.0, 0.7, 0.38, 'rgba(255,110,120,.32)'); }
      if (L.cheeks === 'z') for (const k of [-1, 1]) { g.strokeStyle = shade(L.skin, 0.35); g.lineWidth = 0.28; g.beginPath(); g.moveTo(hx + k * 2.0, hy + 1.6); g.lineTo(hx + k * 2.8, hy + 1.75); g.lineTo(hx + k * 2.1, hy + 2.05); g.lineTo(hx + k * 2.9, hy + 2.2); g.stroke(); }
      if (L.mustache) fillPath(L.mustache, () => { g.moveTo(hx, hy + 2.2); g.quadraticCurveTo(hx - 1.6, hy + 1.9, hx - 2.4, hy + 2.9); g.quadraticCurveTo(hx - 1.2, hy + 2.6, hx, hy + 2.7); g.quadraticCurveTo(hx + 1.2, hy + 2.6, hx + 2.4, hy + 2.9); g.quadraticCurveTo(hx + 1.6, hy + 1.9, hx, hy + 2.2); });
      if (L.shades) { rrect(hx - 2.8, hy + 0.2, 2.4, 1.35, 0.5, '#1c1a28'); rrect(hx + 0.4, hy + 0.2, 2.4, 1.35, 0.5, '#1c1a28'); limb(hx - 0.4, hy + 0.6, hx + 0.4, hy + 0.6, 0.3, '#1c1a28'); ell(hx - 2.0, hy + 0.5, 0.4, 0.2, 'rgba(255,255,255,.5)'); ell(hx + 1.2, hy + 0.5, 0.4, 0.2, 'rgba(255,255,255,.5)'); }
      if (L.glasses) { g.strokeStyle = L.glasses; g.lineWidth = 0.28; g.beginPath(); g.ellipse(hx - 1.55, hy + 0.9, 1.0, 0.85, 0, 0, Math.PI * 2); g.ellipse(hx + 1.55, hy + 0.9, 1.0, 0.85, 0, 0, Math.PI * 2); g.stroke(); }
    } else if (side) {
      const ex = hx - 2.2, ey = hy + 0.75;
      if (L.shades) rrect(ex - 1.4, ey - 0.6, 2.6, 1.35, 0.5, '#1c1a28');
      else eye(ex, ey, -1);
      if (L.hair !== 'none' || L.brow) limb(ex - 0.8, ey - 1.45, ex + 0.7, ey - 1.35, 0.38, browC);
      g.strokeStyle = 'rgba(90,30,30,.7)'; g.lineWidth = 0.3; g.beginPath(); g.moveTo(hx - R + 0.6, hy + 2.55); g.lineTo(hx - R + 1.3, hy + 2.6); g.stroke();
      if (fem || L.blush) ell(ex + 0.6, hy + 2.0, 0.6, 0.35, 'rgba(255,110,120,.32)');
      if (L.cheeks === 'z') { g.strokeStyle = shade(L.skin, 0.35); g.lineWidth = 0.28; g.beginPath(); g.moveTo(ex + 0.3, hy + 1.6); g.lineTo(ex + 1.1, hy + 1.75); g.lineTo(ex + 0.4, hy + 2.05); g.lineTo(ex + 1.2, hy + 2.2); g.stroke(); }
      if (L.mustache) fillPath(L.mustache, () => { g.moveTo(hx - R + 0.5, hy + 2.2); g.quadraticCurveTo(hx - R + 1.8, hy + 1.9, hx - R + 2.2, hy + 2.8); g.quadraticCurveTo(hx - R + 1.2, hy + 2.6, hx - R + 0.5, hy + 2.6); });
    }
    hairFront(T);
    hats(T);
    // earrings
    if (L.earrings && !up) { if (side) ell(hx + 1.2, hy + 2.0, 0.45, 0.6, L.earrings); else { ell(hx - R + 0.1, hy + 2.0, 0.45, 0.6, L.earrings); ell(hx + R - 0.1, hy + 2.0, 0.45, 0.6, L.earrings); } }
    winter(T);
  }

  // ------------------------------------------------------------------------------------------------ hair
  // The hair that falls behind the body (long hair, Jessie's curl, Cassidy's pigtails ...): drawn first.
  function hairBack(T) {
    const { g, L, side, up, fillPath, rrect, hx, hy } = T;
    if (L.hair === 'none') return;
    const H = L.hair, dark = shade(H, 0.18);
    switch (L.style) {
      case 'jessie': {
        // her great sweep of hair: back from the crown, down behind her and curling up at its end
        const k = side ? 1 : 0;
        fillPath(dark, () => {
          if (up) { g.moveTo(hx - 4.2, hy - 1); g.bezierCurveTo(hx - 7.5, hy + 5, hx - 6.5, hy + 13, hx - 1.5, hy + 13.5); g.bezierCurveTo(hx + 2.5, hy + 13.8, hx + 4.5, hy + 11, hx + 3.2, hy + 9); g.bezierCurveTo(hx + 1.5, hy + 11.5, hx - 3.5, hy + 11, hx - 2.6, hy + 4); g.lineTo(hx + 4.2, hy - 1); g.closePath(); return; }
          g.moveTo(hx + (k ? 2 : 3.2), hy - 3); g.bezierCurveTo(hx + 9.5, hy - 2.5, hx + 9.0, hy + 9.5, hx + 3.5, hy + 12.5); g.bezierCurveTo(hx + 0.5, hy + 14, hx - 2.5, hy + 12.5, hx - 1.2, hy + 10.2); g.bezierCurveTo(hx + 0.8, hy + 11.8, hx + 5.6, hy + 9.5, hx + 5.0, hy + 3.5); g.bezierCurveTo(hx + 4.8, hy + 0.5, hx + 3.5, hy - 1, hx + 1, hy - 1.2); g.closePath();
        });
        if (!side && !up) fillPath(dark, () => { g.moveTo(hx - 3.0, hy - 3); g.bezierCurveTo(hx - 8.5, hy - 1.5, hx - 7.5, hy + 7.5, hx - 4.6, hy + 9.2); g.bezierCurveTo(hx - 5.6, hy + 6, hx - 4.6, hy + 1, hx - 2.4, hy - 0.6); g.closePath(); });
        break;
      }
      case 'cassidy': {
        for (const k of side ? [1] : [-1, 1]) fillPath(dark, () => { const x = hx + k * (side ? 2.4 : 4.0); g.moveTo(x, hy - 1); g.bezierCurveTo(x + k * 3, hy + 2, x + k * 0.5, hy + 5, x + k * 2.4, hy + 7.4); g.bezierCurveTo(x + k * 3.6, hy + 9.4, x + k * 1.2, hy + 10.4, x - k * 0.2, hy + 8.6); g.bezierCurveTo(x + k * 1.0, hy + 9.0, x + k * 1.4, hy + 7.8, x - k * 0.6, hy + 5.2); g.closePath(); });
        break;
      }
      case 'long': case 'dawn': case 'serena': case 'joy_long': {
        const to = hy + (L.style === 'dawn' ? 9.4 : L.style === 'serena' ? 7.6 : 8.4);
        if (up) fillPath(H, () => { g.moveTo(hx - 4.4, hy); g.quadraticCurveTo(hx - 4.9, to, hx - 3.3, to); g.lineTo(hx + 3.3, to); g.quadraticCurveTo(hx + 4.9, to, hx + 4.4, hy); g.closePath(); });
        else if (side) fillPath(dark, () => { g.moveTo(hx + 0.5, hy - 1); g.quadraticCurveTo(hx + 5.2, hy + 1, hx + 4.2, to); g.lineTo(hx + 1.0, to - 0.5); g.quadraticCurveTo(hx + 1.6, hy + 2, hx + 0.5, hy - 1); });
        else fillPath(dark, () => { g.moveTo(hx - 4.4, hy - 0.5); g.quadraticCurveTo(hx - 5.6, to - 2, hx - 4.6, to); g.lineTo(hx + 4.6, to); g.quadraticCurveTo(hx + 5.6, to - 2, hx + 4.4, hy - 0.5); g.closePath(); });
        break;
      }
      case 'misty': {
        // her side ponytail, tied high on her left
        const tx = up ? hx - 3.6 : side ? hx + 3.4 : hx + 3.9;
        fillPath(dark, () => { g.moveTo(tx - 0.4, hy - 2.4); g.bezierCurveTo(tx + 3.4, hy - 3.6, tx + 3.0, hy + 1.6, tx + 1.8, hy + 2.8); g.bezierCurveTo(tx + 1.6, hy + 0.5, tx + 0.8, hy - 1, tx - 0.4, hy - 1.2); g.closePath(); });
        break;
      }
      case 'flannery': {
        // her high ponytail, standing up like a flame
        // tied at the crown and flaring up and back like a flame (inside the frame: no higher than its top)
        const tx = up ? hx : side ? hx + 1.6 : hx + 0.6;
        fillPath(dark, () => { g.moveTo(tx - 1.6, hy - 3.2); g.bezierCurveTo(tx - 1.4, hy - 4.9, tx + 1.6, hy - 5.0, tx + 2.6, hy - 4.6); g.bezierCurveTo(tx + 4.2, hy - 4.9, tx + 6.2, hy - 4.2, tx + 6.6, hy - 2.4); g.bezierCurveTo(tx + 5.6, hy - 3.2, tx + 4.6, hy - 2.8, tx + 5.4, hy - 0.8); g.bezierCurveTo(tx + 3.8, hy - 2.4, tx + 2.6, hy - 2.6, tx + 1.8, hy - 2.0); g.closePath(); });
        fillPath(shade(H, 0.05), () => { g.moveTo(tx + 1.0, hy - 4.0); g.bezierCurveTo(tx + 2.6, hy - 4.6, tx + 4.6, hy - 4.2, tx + 5.4, hy - 3.0); g.bezierCurveTo(tx + 4.0, hy - 3.4, tx + 2.6, hy - 3.4, tx + 1.4, hy - 3.0); g.closePath(); });
        break;
      }
      case 'pony': {
        const tx = up ? hx : side ? hx + 4.0 : hx + 3.8;
        fillPath(shade(H, 0.2), () => g.ellipse(tx, hy - 0.2, up ? 1.6 : 1.3, 3.0, side ? 0.5 : 0.25, 0, Math.PI * 2));
        break;
      }
      case 'jenny': {
        if (!side) fillPath(dark, () => { g.moveTo(hx - 4.2, hy); g.quadraticCurveTo(hx - 5.0, hy + 4.6, hx - 3.6, hy + 5.0); g.lineTo(hx + 3.6, hy + 5.0); g.quadraticCurveTo(hx + 5.0, hy + 4.6, hx + 4.2, hy); g.closePath(); });
        else fillPath(dark, () => { g.moveTo(hx + 0.5, hy - 1); g.quadraticCurveTo(hx + 4.6, hy + 1, hx + 3.6, hy + 5); g.lineTo(hx + 1.0, hy + 4.6); g.closePath(); });
        break;
      }
      case 'james': {
        if (up || side) fillPath(dark, () => { const x0 = side ? hx + 0.6 : hx - 4.2, x1 = hx + 4.2; g.moveTo(x0, hy); g.quadraticCurveTo(x0 - (side ? 0 : 0.4), hy + 4.6, x0 + 0.8, hy + 4.8); g.lineTo(x1 - 0.8, hy + 4.8); g.quadraticCurveTo(x1 + 0.4, hy + 4.6, x1, hy); g.closePath(); });
        break;
      }
      default: break;
    }
    void rrect;
  }
  // The hair over the top of the head (a cap of it), the face open below the fringe.
  function capHair(T, low = 0, col) {
    const { g, side, up, fillPath, hx, hy } = T, H = col || T.L.hair;
    fillPath(H, () => {
      if (up) { g.ellipse(hx, hy - 0.1, 4.2, 4.0 + low, 0, 0, Math.PI * 2); return; }
      if (side) { g.moveTo(hx - 3.8, hy - 0.3); g.ellipse(hx, hy - 0.2, 4.15, 4.05, 0, Math.PI * 1.05, Math.PI * 2.32); g.lineTo(hx + 1.2, hy + 1.6 + low); g.quadraticCurveTo(hx - 1.6, hy - 0.8, hx - 3.8, hy - 0.3); g.closePath(); return; }
      g.ellipse(hx, hy - 0.5, 4.2, 3.7, 0, Math.PI, Math.PI * 2);
      g.quadraticCurveTo(hx + 2.8, hy + 0.4, hx + 1.3, hy - 0.5); g.quadraticCurveTo(hx, hy + 0.2, hx - 1.5, hy - 0.6); g.quadraticCurveTo(hx - 2.8, hy + 0.4, hx - 4.2, hy - 0.5);
    });
  }
  // A few strands of light on the hair.
  function shine(T) { const { L, ell, hx, hy, side, up } = T; if (L.hair === 'none' || up) return; ell(hx - (side ? 0.5 : 1.4), hy - 2.6, 1.3, 0.45, 'rgba(255,255,255,.22)', -0.3); }
  function hairBase(T) {
    const { L } = T;
    if (L.hair === 'none') return;
    switch (L.style) {
      case 'jessie': case 'cassidy': case 'long': case 'dawn': case 'serena': case 'misty': case 'flannery': case 'pony': case 'jenny': case 'james': case 'joy': capHair(T); break;
      default: capHair(T);
    }
    shine(T);
  }
  // Fringes, spikes, flaps and loops in front.
  function hairFront(T) {
    const { g, L, dir, side, up, down, fillPath, ell, limb, rrect, hx, hy } = T;
    if (L.hair === 'none') return;
    const H = L.hair, dark = shade(H, 0.2), light = tint(H, 0.15);
    const spikes = (n, h, lean, y0 = hy - 2.6) => { for (let i = 0; i < n; i++) { const x = hx - 3.4 + (6.8 * i) / (n - 1) + (side ? 0.8 : 0); fillPath(i % 2 ? dark : H, () => { g.moveTo(x - 1.3, y0); g.lineTo(x + lean + (side ? 1.3 : 0.2), y0 - h - (i % 2) * 0.6); g.lineTo(x + 1.3, y0); g.closePath(); }); } };
    switch (L.style) {
      case 'ash': {
        // black hair sticking out from under the cap at the back and sides
        if (!up) for (const k of side ? [1] : [-1, 1]) for (let i = 0; i < 3; i++) fillPath(i % 2 ? dark : H, () => { const x = hx + k * (side ? 1.8 + i * 0.9 : 3.6 + i * 0.3); g.moveTo(x, hy - 1.2 + i * 0.9); g.lineTo(x + k * 1.9, hy - 0.4 + i * 1.3); g.lineTo(x, hy + 0.4 + i * 0.9); g.closePath(); });
        else for (let i = 0; i < 4; i++) fillPath(i % 2 ? dark : H, () => { const x = hx - 3 + i * 2; g.moveTo(x - 1, hy + 1); g.lineTo(x, hy + 3.6); g.lineTo(x + 1, hy + 1); g.closePath(); });
        if (down) spikes(4, 0.9, 0, hy - 0.7);
        break;
      }
      case 'brock': spikes(side ? 4 : 6, 3.4, 0.3); break;
      case 'gary': { // swept up and to the side
        for (let i = 0; i < 5; i++) { const x = hx - 3.4 + i * 1.7 + (side ? 0.6 : 0); fillPath(i % 2 ? dark : H, () => { g.moveTo(x - 1.4, hy - 2.4); g.lineTo(x + 1.8, hy - 5.8 - (i === 2 ? 0.8 : 0)); g.lineTo(x + 1.4, hy - 2.2); g.closePath(); }); }
        if (down) fillPath(H, () => { g.moveTo(hx - 3.6, hy - 0.8); g.lineTo(hx - 1.2, hy - 2.2); g.lineTo(hx - 2.0, hy + 0.4); g.closePath(); });
        break;
      }
      case 'spiky': spikes(side ? 4 : 5, 3.0, 0.2); break;
      case 'butch': spikes(side ? 3 : 4, 1.6, 1.4); break;
      case 'tracey': spikes(side ? 3 : 5, 2.0, 0.3); break;
      case 'james': {
        // his long fringe, parted, sweeping down beside the face
        if (up) break;
        fillPath(H, () => { g.moveTo(hx - 3.9, hy - 1.0); g.quadraticCurveTo(hx - 1.5, hy - 3.6, hx + 0.6, hy - 0.8); g.quadraticCurveTo(hx - 1.6, hy - 1.2, hx - 2.8, hy + 1.2); g.closePath(); });
        if (down) {
          fillPath(H, () => { g.moveTo(hx - 3.9, hy - 0.6); g.bezierCurveTo(hx - 5.2, hy + 1.5, hx - 4.6, hy + 3.6, hx - 3.4, hy + 4.4); g.bezierCurveTo(hx - 3.7, hy + 2.6, hx - 3.0, hy + 1.0, hx - 2.4, hy - 0.4); g.closePath(); });
          fillPath(H, () => { g.moveTo(hx + 3.9, hy - 0.6); g.bezierCurveTo(hx + 5.2, hy + 1.5, hx + 4.6, hy + 3.6, hx + 3.4, hy + 4.4); g.bezierCurveTo(hx + 3.7, hy + 2.6, hx + 3.0, hy + 1.0, hx + 2.4, hy - 0.4); g.closePath(); });
          fillPath(dark, () => { g.moveTo(hx + 0.2, hy - 1.0); g.quadraticCurveTo(hx + 2.2, hy - 2.6, hx + 3.8, hy - 0.6); g.quadraticCurveTo(hx + 2.4, hy - 1.2, hx + 1.4, hy + 0.6); g.closePath(); });
        } else fillPath(H, () => { g.moveTo(hx - 3.6, hy - 0.6); g.bezierCurveTo(hx - 4.8, hy + 1.5, hx - 4.2, hy + 3.4, hx - 3.0, hy + 4.0); g.bezierCurveTo(hx - 3.3, hy + 2.6, hx - 2.6, hy + 1.0, hx - 2.0, hy - 0.4); g.closePath(); });
        break;
      }
      case 'jessie': {
        // the fringe, swept to one side
        if (up) break;
        fillPath(H, () => { g.moveTo(hx - 4.0, hy - 0.6); g.quadraticCurveTo(hx - 1.0, hy - 4.2, hx + 3.6, hy - 1.4); g.quadraticCurveTo(hx + 0.4, hy - 1.6, hx - 2.2, hy + 1.0); g.closePath(); });
        if (down) fillPath(H, () => { g.moveTo(hx - 4.1, hy - 0.4); g.quadraticCurveTo(hx - 5.0, hy + 2.0, hx - 4.0, hy + 3.4); g.lineTo(hx - 3.3, hy + 0.6); g.closePath(); });
        break;
      }
      case 'may': {
        // the two flaps of hair curling out below the bandana
        if (!up) for (const k of side ? [1] : [-1, 1]) fillPath(H, () => { const x = hx + k * (side ? 0.6 : 3.4); g.moveTo(x, hy); g.bezierCurveTo(x + k * 1.0, hy + 2.8, x + k * 3.2, hy + 3.4, x + k * 3.6, hy + 2.0); g.bezierCurveTo(x + k * 2.4, hy + 2.4, x + k * 1.6, hy + 1.6, x + k * 1.2, hy - 0.6); g.closePath(); });
        if (down) fillPath(dark, () => { g.moveTo(hx - 3, hy - 1.2); g.quadraticCurveTo(hx, hy + 0.2, hx + 3, hy - 1.2); g.lineTo(hx + 3, hy - 1.8); g.lineTo(hx - 3, hy - 1.8); g.closePath(); });
        break;
      }
      case 'dawn': {
        // straight fringe and two hair clips
        if (down) { fillPath(H, () => { g.moveTo(hx - 4.0, hy - 0.4); g.lineTo(hx - 4.0, hy - 2.0); g.lineTo(hx + 4.0, hy - 2.0); g.lineTo(hx + 4.0, hy - 0.4); g.lineTo(hx + 2.4, hy - 0.8); g.lineTo(hx + 0.8, hy - 0.2); g.lineTo(hx - 0.8, hy - 0.8); g.lineTo(hx - 2.4, hy - 0.2); g.closePath(); }); for (const k of [-1, 1]) { rrect(hx + k * 3.3 - 0.6, hy - 0.4, 1.2, 0.55, 0.2, '#f6d34a'); rrect(hx + k * 3.5 - 0.6, hy + 0.5, 1.2, 0.55, 0.2, '#f6d34a'); } }
        else if (side) rrect(hx - 0.2, hy - 0.2, 1.2, 0.55, 0.2, '#f6d34a');
        break;
      }
      case 'misty': {
        if (down) fillPath(H, () => { g.moveTo(hx - 4.0, hy - 0.5); g.quadraticCurveTo(hx - 2.0, hy - 3.0, hx + 1.0, hy - 0.6); g.quadraticCurveTo(hx - 1.4, hy - 1.2, hx - 3.2, hy + 1.0); g.closePath(); });
        ell(up ? hx - 3.6 : side ? hx + 3.4 : hx + 3.9, hy - 2.4, 0.75, 0.55, L.top2 || '#d33'); // the hair tie
        break;
      }
      case 'flannery': if (down) fillPath(dark, () => { g.moveTo(hx - 4, hy - 0.5); g.quadraticCurveTo(hx, hy - 2.6, hx + 4, hy - 0.5); g.lineTo(hx + 4, hy - 1.6); g.lineTo(hx - 4, hy - 1.6); g.closePath(); }); ell(hx + (up ? 0 : side ? 1.6 : 0.6) + 1.2, hy - 3.6, 0.9, 0.6, '#2a2a2a'); break;
      case 'cassidy': if (!up) for (const k of side ? [1] : [-1, 1]) ell(hx + k * (side ? 2.4 : 4.0), hy - 0.8, 0.8, 0.7, '#d8262e'); break;
      case 'oak': { // swept back, grey, with sideburns
        if (down) { fillPath(light, () => { g.moveTo(hx - 4.1, hy - 0.4); g.quadraticCurveTo(hx - 1.5, hy - 4.6, hx + 3.6, hy - 2.6); g.quadraticCurveTo(hx + 0.6, hy - 2.4, hx - 3.0, hy - 0.2); g.closePath(); }); for (const k of [-1, 1]) rrect(hx + k * 3.6 - 0.5, hy - 0.6, 1.0, 2.2, 0.4, H); }
        break;
      }
      case 'joy': {
        // her two big loops of hair at the sides
        for (const k of side ? [1] : [-1, 1]) { fillPath(H, () => g.ellipse(hx + k * (side ? 2.4 : 4.4), hy + 1.3, 2.0, 2.7, 0, 0, Math.PI * 2)); fillPath(dark, () => g.ellipse(hx + k * (side ? 2.4 : 4.4), hy + 1.6, 0.9, 1.3, 0, 0, Math.PI * 2)); }
        if (down) fillPath(H, () => { g.moveTo(hx - 3.8, hy - 0.4); g.quadraticCurveTo(hx, hy - 2.8, hx + 3.8, hy - 0.4); g.quadraticCurveTo(hx + 1.6, hy - 1.0, hx, hy + 0.2); g.quadraticCurveTo(hx - 1.6, hy - 1.0, hx - 3.8, hy - 0.4); g.closePath(); });
        break;
      }
      case 'jenny': if (down) fillPath(H, () => { g.moveTo(hx - 4, hy - 0.4); g.quadraticCurveTo(hx - 1.2, hy - 2.4, hx + 2.6, hy - 0.4); g.quadraticCurveTo(hx, hy - 1.0, hx - 2.4, hy + 0.8); g.closePath(); }); break;
      case 'pony': case 'long': case 'serena': if (down) fillPath(H, () => { g.moveTo(hx - 4.0, hy - 0.5); g.quadraticCurveTo(hx, hy - 2.4, hx + 4.0, hy - 0.5); g.quadraticCurveTo(hx + 1.8, hy - 1.0, hx + 0.4, hy + 0.2); g.quadraticCurveTo(hx - 1.6, hy - 1.0, hx - 4.0, hy - 0.5); g.closePath(); }); break;
      case 'short': if (down) fillPath(dark, () => { g.moveTo(hx - 3.8, hy - 0.8); g.quadraticCurveTo(hx, hy - 2.0, hx + 3.8, hy - 0.8); g.lineTo(hx + 3.6, hy - 1.8); g.lineTo(hx - 3.6, hy - 1.8); g.closePath(); }); break;
      default: break;
    }
    void limb; void dir;
  }
  // Hats, caps and bands.
  function hats(T) {
    const { g, L, dir, side, up, down, fillPath, ell, limb, rrect, hx, hy } = T;
    const brimCap = (col, col2) => {
      fillPath(col, () => g.ellipse(hx, hy - 1.4, 4.3, 3.3, 0, Math.PI, Math.PI * 2));
      rrect(hx - 4.3, hy - 1.8, 8.6, 1.0, 0.4, col);
      if (down) { fillPath(col2 || '#fff', () => g.ellipse(hx, hy - 2.7, 1.9, 1.5, 0, 0, Math.PI * 2)); ell(hx, hy - 0.6, 4.6, 0.95, shade(col, 0.25)); }
      else if (side) ell(hx - 4.2, hy - 0.9, 2.7, 0.75, shade(col, 0.2));
      else limb(hx - 1.5, hy - 0.6, hx + 1.5, hy - 0.6, 0.6, shade(col, 0.3));
    };
    switch (L.style) {
      case 'ash': case 'cap': case 'grunt': {
        brimCap(L.hat, L.style === 'grunt' ? L.hat : L.hat2);
        if (L.style === 'ash' && down) { fillPath('#2f9e4a', () => { g.moveTo(hx - 1.1, hy - 3.6); g.lineTo(hx - 0.3, hy - 3.6); g.lineTo(hx - 0.3, hy - 2.4); g.lineTo(hx + 1.1, hy - 2.4); g.lineTo(hx + 1.1, hy - 1.8); g.lineTo(hx - 1.1, hy - 1.8); g.closePath(); }); }
        if (L.style === 'ash' && side) rrect(hx - 1.4, hy - 3.6, 1.6, 1.6, 0.5, L.hat2);
        if (L.style === 'grunt' && down) { g.fillStyle = '#d8262e'; g.font = 'bold 2.4px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('R', hx, hy - 2.6); }
        break;
      }
      case 'jenny': {
        fillPath(L.hat, () => g.ellipse(hx, hy - 1.8, 4.1, 2.8, 0, Math.PI, Math.PI * 2));
        rrect(hx - 4.5, hy - 2.6, 9.0, 1.4, 0.5, L.hat);
        if (!up) ell(side ? hx - 4.0 : hx, side ? hy - 1.4 : hy - 1.1, side ? 2.3 : 4.4, 0.7, '#1c1a28');
        if (down) { ell(hx, hy - 3.4, 1.1, 1.0, '#f0d040'); ell(hx, hy - 3.4, 0.5, 0.45, '#c8a020'); }
        break;
      }
      case 'may': case 'bandana': {
        const col = L.hat, col2 = L.hat2 || '#fff';
        fillPath(col, () => g.ellipse(hx, hy - 1.8, 4.2, 2.7, 0, Math.PI, Math.PI * 2));
        rrect(hx - 4.2, hy - 2.2, 8.4, 1.2, 0.4, col);
        if (L.style === 'may' && !up) { // the Poké Ball on her bandana
          const bx = side ? hx - 0.6 : hx, by = hy - 2.8;
          fillPath('#ffffff', () => g.arc(bx, by, 1.0, 0, Math.PI * 2)); fillPath(col, () => g.arc(bx, by, 1.0, Math.PI, Math.PI * 2)); limb(bx - 1.0, by, bx + 1.0, by, 0.25, '#1c1a28'); ell(bx, by, 0.35, 0.35, '#ffffff');
        } else for (const dx of [-2, 0.5, 2.5]) ell(hx + dx, hy - 3.1, 0.35, 0.35, col2);
        if (up || side) fillPath(col, () => { const bx = side ? hx + 3.8 : hx + 1; g.moveTo(bx, hy - 2); g.lineTo(bx + 2.4, hy - 0.4); g.lineTo(bx + 0.8, hy + 0.4); g.closePath(); });
        break;
      }
      case 'tracey': { rrect(hx - 4.2, hy - 2.0, 8.4, 1.2, 0.5, L.headband || '#d8343a'); if (up || side) fillPath(L.headband || '#d8343a', () => { const bx = side ? hx + 3.8 : hx; g.moveTo(bx, hy - 1.6); g.lineTo(bx + 1.8, hy + 0.6); g.lineTo(bx + 0.4, hy + 0.8); g.closePath(); }); break; }
      case 'dawn': {
        fillPath(L.hat, () => g.ellipse(hx, hy - 1.7, 4.3, 3.3, 0, Math.PI, Math.PI * 2));
        rrect(hx - 4.4, hy - 2.1, 8.8, 1.3, 0.6, tint(L.hat, 0.1));
        if (!up) { const bx = side ? hx - 1.2 : hx, by = hy - 3.4; fillPath('#ffffff', () => g.arc(bx, by, 1.05, 0, Math.PI * 2)); fillPath(L.hat2 || '#e05a9a', () => g.arc(bx, by, 1.05, Math.PI, Math.PI * 2)); limb(bx - 1.05, by, bx + 1.05, by, 0.25, '#1c1a28'); }
        break;
      }
      case 'serena': {
        ell(hx, hy - 1.6, 5.8, 1.1, L.hat);
        fillPath(L.hat, () => g.ellipse(hx, hy - 2.0, 3.5, 2.9, 0, Math.PI, Math.PI * 2));
        rrect(hx - 3.5, hy - 2.7, 7.0, 0.9, 0.3, L.hat2 || '#2a2a33');
        if (down) { ell(hx + 2.6, hy - 2.4, 0.7, 0.5, L.hat2 || '#2a2a33'); }
        break;
      }
      case 'joy': {
        fillPath('#ffffff', () => g.ellipse(hx, hy - 3.2, 2.6, 1.5, 0, 0, Math.PI * 2));
        if (!up) { rrect(hx - 0.35, hy - 4.1, 0.7, 1.8, 0.2, '#e03050'); rrect(hx - 0.9, hy - 3.55, 1.8, 0.7, 0.2, '#e03050'); }
        break;
      }
      case 'bucket': {
        fillPath(L.hat, () => g.ellipse(hx, hy - 1.6, 3.7, 3.2, 0, Math.PI, Math.PI * 2));
        fillPath(shade(L.hat, 0.12), () => { g.moveTo(hx - 3.7, hy - 1.7); g.lineTo(hx + 3.7, hy - 1.7); g.lineTo(hx + 5.4, hy); g.lineTo(hx - 5.4, hy); g.closePath(); });
        rrect(hx - 3.7, hy - 2.6, 7.4, 0.8, 0.3, L.hat2 || shade(L.hat, 0.3));
        break;
      }
      case 'straw': {
        ell(hx, hy - 1.2, 7.0, 1.5, L.hat);
        fillPath(L.hat, () => g.ellipse(hx, hy - 1.6, 3.4, 2.9, 0, Math.PI, Math.PI * 2));
        rrect(hx - 3.4, hy - 2.4, 6.8, 0.8, 0.3, L.hat2 || '#c33');
        break;
      }
      case 'long': {
        if (L.hatKind === 'beanie') { fillPath(L.hat, () => g.ellipse(hx, hy - 1.7, 4.3, 3.3, 0, Math.PI, Math.PI * 2)); rrect(hx - 4.4, hy - 2.1, 8.8, 1.2, 0.5, tint(L.hat, 0.1)); ell(hx, hy - 5.0, 0.9, 0.9, L.hat2 || '#e05a9a'); }
        if (L.hatKind === 'fedora') { ell(hx, hy - 1.6, 5.8, 1.1, L.hat); fillPath(L.hat, () => g.ellipse(hx, hy - 2.0, 3.5, 2.9, 0, Math.PI, Math.PI * 2)); rrect(hx - 3.5, hy - 2.7, 7.0, 0.9, 0.3, L.hat2 || '#222'); }
        break;
      }
      default: break;
    }
    void dir;
  }

  // Winter gear (release 20c): beanie, trapper hat, earmuffs, goggles.
  function winter(T) {
    const { g, L, dir, side, ell, rrect, limb, hx, hy } = T;
    if (L.beanie) { g.fillStyle = L.beanie; g.beginPath(); g.ellipse(hx, hy - 1.6, 4.3, 3.4, 0, Math.PI, Math.PI * 2); g.fill(); rrect(hx - 4.4, hy - 2.0, 8.8, 1.2, 0.5, L.pom || '#ffffff'); ell(hx, hy - 5.2, 1.0, 1.0, L.pom || '#ffffff'); }
    if (L.trapper) { g.fillStyle = L.trapper; g.beginPath(); g.ellipse(hx, hy - 1.5, 4.4, 3.4, 0, Math.PI, Math.PI * 2); g.fill(); rrect(hx - 4.4, hy - 1.9, 8.8, 1.0, 0.4, '#d9c79a'); if (dir !== 'up') { rrect(hx - 4.8, hy - 1, 1.8, 4.0, 0.8, '#d9c79a'); if (!side) rrect(hx + 3.0, hy - 1, 1.8, 4.0, 0.8, '#d9c79a'); } }
    if (L.muffs && dir !== 'up') { limb(hx - 3.8, hy - 3.5, hx + 3.8, hy - 3.5, 0.5, L.muffs); if (side) ell(hx + 1.2, hy + 0.6, 1.3, 1.5, L.muffs); else { ell(hx - 4.2, hy + 0.6, 1.2, 1.5, L.muffs); ell(hx + 4.2, hy + 0.6, 1.2, 1.5, L.muffs); } }
    if (L.goggles) {
      if (dir === 'up') limb(hx - 4.1, hy - 0.6, hx + 4.1, hy - 0.6, 0.9, '#2a2a33');
      else if (side) { limb(hx - 4.1, hy + 0.9, hx + 2, hy + 0.9, 0.9, '#2a2a33'); ell(hx - 2.4, hy + 0.9, 1.1, 0.8, '#7fd4ff'); }
      else { limb(hx - 4.2, hy + 0.9, hx + 4.2, hy + 0.9, 0.9, '#2a2a33'); ell(hx - 1.55, hy + 0.9, 1.1, 0.8, '#7fd4ff'); ell(hx + 1.55, hy + 0.9, 1.1, 0.8, '#7fd4ff'); }
    }
  }
  // ------------------------------------------------------------------------------------------------ sheets
  const sheets = new Map(), faces = new Map();
  // Release 37b (the owner, 25 Nov 2026: "Apply the updated looks on characters and npc without changing their sizes"):
  // every look now has a sheet drawn in the new style (tools/trainer_art/v2/map_sheets.py), in this same layout and at
  // this same size (64 x 80 a frame, four times the map's 16 x 20). A look uses its sheet once the picture has loaded;
  // until then, or for a look without one, it is drawn here as before.
  const NEW_LOOKS = new Set(["kaiarden", "coral", "tobin", "wren", "hale", "aiko", "ash", "attendant", "blaine", "boarder", "brock", "bugcatcher", "butch", "captain", "caroler", "cassidy", "clerk", "clerkwinter", "daisuke", "dawn", "elder", "engineer", "fisher", "flannery", "gary", "grunt", "gruntf", "hana", "hexmaniac", "hiker", "hiro", "james", "jenny", "jessie", "jogger", "joy", "joywinter", "kai", "kento", "marina", "marshranger", "may", "miko", "misty", "morrow", "oak", "officeworker", "pirate", "pirate2", "poacher", "poacher2", "poacherboss", "riku", "rocketadmin", "scientist", "serena", "shopper1", "shopper2", "sigrun", "skater", "skier", "skierf", "snowkid", "tracey", "trainerf", "trainerm", "vendor1", "vendor2", "vendor3", "vesna", "villager1", "villager2", "woodsman", "wraith", "wraith2", "wraithboss"]);
  const NEW_V = '37c3';
  // Release 37c (the owner: "Players character should be running instead of walking animation due to its pace"): the
  // players' characters have a run sheet too (the same layout: 1, 2 and 5-10 a running stride); and the named characters
  // have sharp pictures for the menus (their reference designs: <look>_full, <look>_face).
  const RUN_LOOKS = new Set(["ash", "brock", "dawn", "gary", "james", "jessie", "may", "misty", "serena"]);
  const ART_LOOKS = new Set(["kaiarden", "coral", "tobin", "wren", "hale", "ash", "blaine", "brock", "butch", "cassidy", "dawn", "flannery", "gary", "james", "jenny", "jessie", "joy", "may", "misty", "oak", "serena", "tracey"]);
  const pics = new Map(), ready = new Set();
  function load(name, done) {
    if (ready.has(name)) return pics.get(name);
    if (!pics.has(name)) {
      const im = new Image();
      im.onload = () => { ready.add(name); if (done) done(); };
      im.src = `/arcade/wild-adventures/people/${name}.png?v=${NEW_V}`;
      pics.set(name, im);
    }
    return null;
  }
  function newSheet(look) {
    if (!NEW_LOOKS.has(look)) return null;
    return load(look, () => { sheets.delete(look); his.delete(look); for (const k of [...faces.keys()]) if (k.startsWith(`${look}|`)) faces.delete(k); });
  }
  // The run sheet, once it has loaded (until then the walking one is used).
  function hiRun(look) { return RUN_LOOKS.has(look) ? load(`${look}_run`) : null; }
  // A sharp picture for the menus: 'full' (the whole figure) or 'face'; null for a look without one.
  function art(look, kind) {
    if (!ART_LOOKS.has(look)) return null;
    const im = new Image(); im.src = `/arcade/wild-adventures/people/${look}_${kind === 'face' ? 'face' : 'full'}.png?v=${NEW_V}`; im.alt = ''; im.decoding = 'async';
    im.className = `wa-art ${kind === 'face' ? 'face' : 'full'}`;
    return im;
  }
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
  // Release 43 (the owner, 27 Nov 2026: the map lagged on phones while walking): a figure's 48 frames were all drawn the
  // moment it first came into view, a long stop on a phone. Now its standing frame in each direction is drawn at once
  // (and stands in for the others), and the rest a few at a time between frames.
  const bigQueue = [];
  function bigWork() {
    const until = performance.now() + 4;
    while (bigQueue.length && performance.now() < until) bigQueue.shift()();
    if (bigQueue.length) setTimeout(bigWork, 16);
  }
  function big(L, done, live) {
    const c = document.createElement('canvas'); c.width = 16 * U * FRAMES; c.height = 20 * U * 4;
    const g = c.getContext('2d');
    const one = (dir, row, f) => {
      g.clearRect(f * 16 * U, row * 20 * U, 16 * U, 20 * U);
      // a soft shadow under each frame, then the figure
      g.globalAlpha = 0.25; g.fillStyle = '#000'; g.beginPath(); g.ellipse((f * 16 + 8) * U, (row * 20 + 19.2) * U, 4.8 * U, 1.5 * U, 0, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
      g.drawImage(bigFrame(L, dir, f), f * 16 * U, row * 20 * U);
    };
    const dirs = ['down', 'up', 'left', 'right'];
    dirs.forEach((dir, row) => {
      one(dir, row, 0);
      for (let f = 1; f < FRAMES; f++) g.drawImage(c, 0, row * 20 * U, 16 * U, 20 * U, f * 16 * U, row * 20 * U, 16 * U, 20 * U);
    });
    const was = bigQueue.length;
    // (its drawn sheet, when it comes, takes over: the rest is then never drawn)
    for (let f = 1; f < FRAMES; f++) dirs.forEach((dir, row) => bigQueue.push(() => { if (!live || live()) one(dir, row, f); }));
    bigQueue.push(() => { if (done) done(); });
    if (!was) setTimeout(bigWork, 2500);   // (a moment first: its drawn sheet usually comes, and then none of this is needed)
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
    const pic = newSheet(look);
    if (!faces.has(key)) {
      if (pic) { const f = document.createElement('canvas'); f.width = 16 * U; f.height = 20 * U; f.getContext('2d').drawImage(pic, 0, ['down', 'up', 'left', 'right'].indexOf(dir) * 20 * U, 16 * U, 20 * U, 0, 0, 16 * U, 20 * U); faces.set(key, f); }
      else faces.set(key, bigFrame(L, dir, 0));
    }
    g.drawImage(faces.get(key), 0, 0, 16 * U, 20 * U, 0, 0, 16 * scale, 20 * scale);
    // (release 63: a picture asked for before its sheet has loaded showed the old drawn stand-in for good; now it is
    // drawn again from the sheet the moment that arrives)
    if (!pic && NEW_LOOKS.has(look) && pics.has(look)) {
      pics.get(look).addEventListener('load', () => setTimeout(() => {
        const im = pics.get(look); if (!ready.has(look)) return;
        const row = ['down', 'up', 'left', 'right'].indexOf(dir);
        g.clearRect(0, 0, c.width, c.height);
        g.drawImage(im, 0, row * 20 * U, 16 * U, 20 * U, 0, 0, 16 * scale, 20 * scale);
      }, 0), { once: true });
    }
    return c;
  }

  // The detailed sheet (four times the size): what the map draws people from, so they show at the screen's own sharpness
  // (the map is drawn zoomed onto the full-size screen, as the Pokémon are).
  const his = new Map();
  function hi(look, L) {
    const pic = newSheet(look);
    if (pic) return pic;
    if (!his.has(look)) { let c0 = null; c0 = big(L, () => { if (his.get(look) === c0) sheets.delete(look); }, () => his.get(look) === c0); his.set(look, c0); }   // (release 43: its small sheet made again once every frame is in)
    return his.get(look);
  }
  root.WAPeople = { sheet, hi, hiRun, art, U, portrait, walkFrame, FRAMES, SIT };
})(window);
