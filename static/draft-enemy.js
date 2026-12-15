// The practice enemy of the casual game (release 123, the owner: "Can you show a target/enemy attacking me? Power, meelee and ranged").
// Since 13 Dec 2026 she is Emisari, alone ("replace taurion and kaedes character with emisari as the target practice character in the casual
// game. Increase her range to activate all her attacks as a practice enemy only"): she stands on the field before the dark base (static/draft-land.js), sees whoever
// comes from far off, and goes through all she has: her fan, one of her shadows (the next one each round), her fan, all four at once, her
// fan grown. Everything she does can be run or jumped away from, or hidden from behind a rock. `SEE`, `GIVE_UP`, `far`: map squares, hers as
// the practice enemy; a player's Emisari has none of them.
import { PRACTICE as HOME } from '/static/draft-land.js?v=202';
const SEE = 16, GIVE_UP = 26, STEP = 0.34, FIRST = 2.5;
const FIGHT = [{ move: 'attack_fan', near: 3.4, far: 15, times: 2 }, { move: 'attack_call', near: 2.6, far: 15, times: 1 }, { move: 'attack_fan', near: 3.4, far: 15, times: 3 }, { move: 'attack_power', near: 2.6, far: 15, times: 1 }, { move: 'attack_fan', near: 3.4, far: 15, times: 4 }];
const BUSY = { attack_fan: 0.95, attack_call: 0.95, attack_power: 1.45 };

export function createEnemy({ c, P, W, speedOf, stepCycle, AWAY = 10 }) {
  const e = { c, x: HOME.x, y: HOME.y, z: 0, face: Math.PI / 2, move: 'stand', t: 0, cyc: 0, floor: 0, other: true };
  const st = { hp: 100, hurtT: 99, show: 0, slow: 0, caught: 0, drag: 0, dragTo: 1, stun: 0, push: null };                         // her health, as every other's (static/draft-game.js)
  let on = false, n = 0, left = 0, wait = 0, busy = 0, tired = 0, back = false, trying = 0, hidden = 0, round = 0, away = 0;
  // is there nothing tall between her and whoever she fights? (a rock stops her fan: then she comes round it)
  const clear = () => { const a = ground() + 1, b = (P.up || W.heightAt(P.x, P.y)) + 0.8, m = Math.max(1, Math.ceil(gap(P.x, P.y) / 0.3)); for (let i = 2; i < m - 1; i++) { const k = i / m; if (W.heightAt(e.x + (P.x - e.x) * k, e.y + (P.y - e.y) * k) > a + (b - a) * k) return false; } return true; };
  const gap = (x, y) => Math.hypot(x - e.x, y - e.y), ground = () => W.heightAt(e.x, e.y);
  function plan(k) { n = ((k % FIGHT.length) + FIGHT.length) % FIGHT.length; left = FIGHT[n].times; wait = 0.9; trying = 0; }
  // a step towards (x, y), or away from it, round whatever is too tall to step up
  function go(x, y, run, dt, off) {
    const a0 = Math.atan2(y - e.y, x - e.x) + (off ? Math.PI : 0), d = speedOf(c, run) * Math.min(st.drag > 0 ? st.dragTo : 1, st.caught > 0 ? st.left || 0.5 : st.slow > 0 ? 0.5 : 1) * dt;
    for (const s of [0, 0.5, -0.5, 1, -1, 1.5, -1.5]) {
      const a = a0 + s, nx = e.x + Math.cos(a) * d, ny = e.y + Math.sin(a) * d;
      if (W.heightAt(nx + Math.cos(a) * 0.3, ny + Math.sin(a) * 0.3) > ground() + STEP || nx < W.x0 + 1 || nx > W.x1 - 1 || ny < W.y0 + 1 || ny > W.y1 - 1 || (W.out && W.out(nx, ny, 1.1))) continue;
      e.x = nx; e.y = ny; e.face = a; e.move = run ? 'run' : 'walk'; stepCycle(e, d, run, dt); return true;
    }
    return false;
  }
  // each moment: where she goes, and the attack she begins now, if any
  function step(dt, p) {
    e.t += dt; e.move = 'stand'; let mv = '';
    // (the owner, 13 Dec 2026) beaten she falls, lies there as long as a player does, and comes back at her side's end of the map: from there she returns to her place
    if (st.hp <= 0 && !e.dead) { e.dead = true; away = AWAY; on = false; busy = 0; st.push = null; st.slow = st.caught = st.drag = st.stun = 0; }
    if (e.dead) { e.z += (ground() - e.z) * (1 - Math.exp(-dt * 14)); if ((away -= dt) > 0) return ''; e.dead = false; st.hp = 100; st.hurtT = 99; e.x = HOME.x; e.y = HOME.y; e.face = Math.PI / 2; e.z = ground(); back = true; tired = 0; }
    const d = gap(P.x, P.y), calm = P.hp <= 0 || P.down || st.hp <= 0 || tired > 0; busy -= dt; st.slow = Math.max(0, st.slow - dt); st.caught = Math.max(0, st.caught - dt); st.drag = Math.max(0, st.drag - dt); st.stun = Math.max(0, st.stun - dt); if (st.stun > 0) busy = Math.max(busy, 0.1); tired = Math.max(0, tired - dt);
    if (st.hp <= 0) tired = 6; else if (P.down) tired = 3;                                         // beaten: a rest
    if (on && (calm || Math.hypot(P.x - HOME.x, P.y - HOME.y) > GIVE_UP)) { on = false; back = true; }
    if (!on && !calm && (d < SEE || st.hurtT < 0.5) && Math.hypot(P.x - HOME.x, P.y - HOME.y) < GIVE_UP) { on = true; back = false; plan(0); wait = st.hurtT < 0.5 ? 0.5 : FIRST; }
    if (on && busy <= 0) {
      const F = FIGHT[n], flown = !!(p && p.fanM && !p.fanM.visible); trying += dt; hidden = clear() ? 0 : hidden + dt;      // (`flown`: her fan is still flying)
      if (d > F.far || (hidden > 0.5 && d > 2)) go(P.x, P.y, true, dt, false);
      else if (d < F.near && trying < 2.2 && go(P.x, P.y, true, dt, true)) { /* a little room first */ }
      else {
        e.face = Math.atan2(P.y - e.y, P.x - e.x); wait -= dt;
        if (wait <= 0 && !flown && p && p.done && p.acts && p.acts[F.move]) { mv = F.move; trying = 0; busy = BUSY[mv]; wait = 0.35; if (--left <= 0) { const k = n + 1, w = busy; if (mv === 'attack_call') round++; plan(k); busy = w; wait = k < FIGHT.length ? 0.6 : 2.5; } }
      }
      if (trying > 7) plan(n + 1);                                     // can't get there: something else
    } else if (st.stun > 0) { /* stunned */ } else if (on) { if (d > 0.2) e.face = Math.atan2(P.y - e.y, P.x - e.x); } else if (back) {
      if (gap(HOME.x, HOME.y) < 0.4 || !go(HOME.x, HOME.y, true, dt, false)) { back = false; e.face = Math.PI / 2; }
    }
    if (st.push) { const k = 1 - Math.exp(-7 * dt), mx = st.push[0] * k, my = st.push[1] * k; st.push[0] -= mx; st.push[1] -= my; busy = Math.max(busy, 0.2); if (W.heightAt(e.x + mx * 1.5, e.y + my * 1.5) <= ground() + STEP && !(W.out && W.out(e.x + mx, e.y + my, 1))) { e.x = Math.max(W.x0 + 1, Math.min(W.x1 - 1, e.x + mx)); e.y = Math.max(W.y0 + 1, Math.min(W.y1 - 1, e.y + my)); } if (Math.hypot(...st.push) < 0.03) st.push = null; }      // (release 134) thrown back
    e.z += (ground() - e.z) * (1 - Math.exp(-dt * 14));
    return mv;
  }
  return { e, st, step, shade: () => (round + 3) % 4, info: () => ({ on, n: FIGHT[n].move, busy, left, x: e.x, y: e.y, hp: st.hp, move: e.move }) };
}
