// The enemy (release 123, the owner: "Can you show a target/enemy attacking me? Power, meelee and ranged"): she stands by the
// practice target. Come near, or hit her, and she fights: her gun, then her hands close up, then her super power, over and over.
// Go far off and she runs back. Everything she does can be run or jumped away from, or hidden from behind a rock.
const HOME = { x: 32.2, y: 23.4 }, SEE = 7.5, GIVE_UP = 13, STEP = 0.34;
const FIGHT = [{ move: 'attack_aim', near: 4, far: 9, times: 4 }, { move: 'attack_palm', near: 0.6, far: 0.8, times: 2 }, { move: 'attack_power', near: 3.6, far: 8, times: 1 }];

export function createEnemy({ c, P, W, speedOf, stepCycle }) {
  const e = { c, x: HOME.x, y: HOME.y, z: 0, face: Math.PI / 2, move: 'stand', t: 0, cyc: 0, floor: 0, other: true };
  const st = { hp: 100, hurtT: 99, show: 0, slow: 0, caught: 0, drag: 0, dragTo: 1, stun: 0, push: null };                         // her health, as every other's (static/draft-game.js)
  let on = false, n = 0, left = 0, wait = 0, busy = 0, tired = 0, back = false, trying = 0;
  const gap = (x, y) => Math.hypot(x - e.x, y - e.y), ground = () => W.heightAt(e.x, e.y);
  function plan(k) { n = ((k % FIGHT.length) + FIGHT.length) % FIGHT.length; left = FIGHT[n].times; wait = 0.9; trying = 0; }
  // a step towards (x, y), or away from it, round whatever is too tall to step up
  function go(x, y, run, dt, off) {
    const a0 = Math.atan2(y - e.y, x - e.x) + (off ? Math.PI : 0), d = speedOf(c, run) * Math.min(st.drag > 0 ? st.dragTo : 1, st.caught > 0 ? st.left || 0.5 : st.slow > 0 ? 0.5 : 1) * dt;
    for (const s of [0, 0.5, -0.5, 1, -1, 1.5, -1.5]) {
      const a = a0 + s, nx = e.x + Math.cos(a) * d, ny = e.y + Math.sin(a) * d;
      if (W.heightAt(nx + Math.cos(a) * 0.3, ny + Math.sin(a) * 0.3) > ground() + STEP || nx < W.x0 + 1 || nx > W.x1 - 1 || ny < W.y0 + 1 || ny > W.y1 - 1) continue;
      e.x = nx; e.y = ny; e.face = a; e.move = run ? 'run' : 'walk'; stepCycle(e, d, run, dt); return true;
    }
    return false;
  }
  // each moment: where she goes, and the attack she begins now, if any
  function step(dt, p) {
    e.t += dt; e.move = 'stand'; let mv = '';
    const d = gap(P.x, P.y), calm = P.hp <= 0 || P.down || st.hp <= 0 || tired > 0; busy -= dt; st.slow = Math.max(0, st.slow - dt); st.caught = Math.max(0, st.caught - dt); st.drag = Math.max(0, st.drag - dt); st.stun = Math.max(0, st.stun - dt); if (st.stun > 0) busy = Math.max(busy, 0.1); tired = Math.max(0, tired - dt);
    if (st.hp <= 0) tired = 6; else if (P.down) tired = 3;                                         // beaten: a rest
    if (on && (calm || Math.hypot(P.x - HOME.x, P.y - HOME.y) > GIVE_UP)) { on = false; back = true; }
    if (!on && !calm && (d < SEE || st.hurtT < 0.5) && Math.hypot(P.x - HOME.x, P.y - HOME.y) < GIVE_UP) { on = true; back = false; plan(0); }
    if (on && busy <= 0) {
      const F = FIGHT[n]; trying += dt;
      if (d > F.far) go(P.x, P.y, true, dt, false);
      else if (d < F.near && trying < 2.2 && go(P.x, P.y, true, dt, true)) { /* a little room first */ }
      else {
        e.face = Math.atan2(P.y - e.y, P.x - e.x); wait -= dt;
        if (wait <= 0 && p && p.done && p.acts && p.acts[F.move]) { mv = F.move; busy = mv === 'attack_power' ? 2.6 : mv === 'attack_aim' ? 0.55 : 1.15; wait = mv === 'attack_aim' ? 0 : 0.35; if (--left <= 0) { const k = n + 1, w = busy; plan(k); busy = w; wait = 1.3; } }
      }
      if (trying > 7) plan(n + 1);                                     // can't get there: something else
    } else if (st.stun > 0) { /* stunned */ } else if (on) { if (d > 0.2) e.face = Math.atan2(P.y - e.y, P.x - e.x); } else if (back) {
      if (gap(HOME.x, HOME.y) < 0.4 || !go(HOME.x, HOME.y, true, dt, false)) { back = false; e.face = Math.PI / 2; }
    }
    if (st.push) { const k = 1 - Math.exp(-7 * dt), mx = st.push[0] * k, my = st.push[1] * k; st.push[0] -= mx; st.push[1] -= my; busy = Math.max(busy, 0.2); if (W.heightAt(e.x + mx * 1.5, e.y + my * 1.5) <= ground() + STEP) { e.x = Math.max(W.x0 + 1, Math.min(W.x1 - 1, e.x + mx)); e.y = Math.max(W.y0 + 1, Math.min(W.y1 - 1, e.y + my)); } if (Math.hypot(...st.push) < 0.03) st.push = null; }      // (release 134) thrown back
    e.z += (ground() - e.z) * (1 - Math.exp(-dt * 14));
    return mv;
  }
  return { e, st, step, info: () => ({ on, n: FIGHT[n].move, busy, left, x: e.x, y: e.y, hp: st.hp, move: e.move }) };
}
