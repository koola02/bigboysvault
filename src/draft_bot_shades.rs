//! Emisari's four shadows when an AI plays her (src/draft_bot.rs; the owner, 14 Dec 2026: "Emisari is not being picked as ai player"). A player's own game
//! moves that player's shadows (static/draft-shades.js); an AI has no game, so the server does it here, by the same numbers: who they go for, their blows
//! one after another, how much they can take. Every page shows them as it shows anybody's (`sh` in src/draft_live.rs).

use crate::draft_bot::{Mark, Ref};
use crate::draft_tune as tune;

/// One blow: which of the kind's moves it is (its place in static/draft-shades.js), how long till the next, from when till when he steps in and how near,
/// and when it lands, how hard, how far, how wide (radians).
struct Blow {
    act: u8,
    end: f64,
    step: (f64, f64, f64),
    hits: &'static [(f64, f64, f64, f64)],
}
struct Kind {
    key: &'static str,
    run: f64,
    reach: f64,
    rest: f64,
    hp: f64,
    takes: f64,
    hard: f64,
    blows: &'static [Blow],
}
const fn blow(act: u8, end: f64, step: (f64, f64, f64), hits: &'static [(f64, f64, f64, f64)]) -> Blow {
    Blow { act, end, step, hits }
}
const KINDS: [Kind; 4] = [
    Kind {
        key: "spear",
        run: 7.2,
        reach: 1.9,
        rest: 0.35,
        hp: 1.0,
        takes: 1.0,
        hard: 1.0,
        blows: &[
            blow(0, 0.417, (0.02, 0.19, 1.6), &[(0.2, 3.0, 2.1, 0.6)]),
            blow(1, 0.567, (0.05, 0.28, 1.5), &[(0.3, 5.0, 2.0, 2.2)]),
            blow(2, 0.5, (0.1, 0.24, 0.95), &[(0.25, 4.0, 1.4, 0.7)]),
            blow(3, 0.583, (0.02, 0.4, 1.45), &[(0.25, 5.0, 2.0, 2.3)]),
            blow(4, 0.9, (0.08, 0.38, 1.6), &[(0.43, 7.0, 2.2, 0.9)]),
        ],
    },
    Kind {
        key: "great",
        run: 4.0,
        reach: 1.4,
        rest: 0.05,
        hp: 1.25,
        takes: 0.6,
        hard: 1.0,
        blows: &[
            blow(0, 0.917, (0.36, 0.6, 1.2), &[(0.62, 8.0, 1.75, 1.9)]),
            blow(1, 0.95, (0.2, 0.42, 1.15), &[(0.5, 9.0, 1.7, 1.9)]),
            blow(2, 1.0, (0.28, 0.54, 1.2), &[(0.55, 10.0, 1.75, 1.3)]),
            blow(3, 1.2, (0.4, 0.62, 1.2), &[(0.65, 11.0, 1.75, 6.3)]),
            blow(4, 1.6, (0.68, 0.84, 1.25), &[(0.87, 15.0, 1.9, 0.8)]),
        ],
    },
    Kind { key: "warlock", run: 6.4, reach: 7.0, rest: 0.05, hp: 1.0, takes: 1.0, hard: 1.0, blows: &[blow(0, 1.1, (0.0, 0.0, 7.0), &[(0.4, 6.0, 0.0, 0.0)])] },
    Kind {
        key: "monk",
        run: 6.2,
        reach: 1.3,
        rest: 0.05,
        hp: 0.65,
        takes: 1.25,
        hard: 1.35,
        blows: &[
            blow(0, 0.667, (0.17, 0.335, 0.97), &[(0.335, 4.0, 1.2, 1.0), (0.555, 5.0, 1.3, 1.0)]),
            blow(1, 0.633, (0.03, 0.22, 1.27), &[(0.3, 8.0, 1.5, 0.8)]),
            blow(2, 0.6, (0.03, 0.2, 1.19), &[(0.3, 8.0, 1.45, 1.6)]),
            blow(3, 0.667, (0.03, 0.22, 1.23), &[(0.3, 9.0, 1.5, 0.9)]),
            blow(4, 1.0, (0.4, 0.545, 1.12), &[(0.545, 10.0, 1.4, 1.1)]),
        ],
    },
];
pub const SPEAR: usize = 0;
pub const GREAT: usize = 1;
pub const WARLOCK: usize = 2;
pub const MONK: usize = 3;
/// How near their lady somebody must come for the Greatswordsman to go for them first.
const ZONE: f64 = 3.6;
/// What one takes before it is gone: called by itself, and with the other three.
pub const ALONE: f64 = 80.0;
pub const TOGETHER: f64 = 90.0;

struct Hit {
    blow: usize,
    t: f64,
    who: Ref,
    did: usize,
}
pub struct Shadow {
    pub kind: usize,
    pub x: f64,
    pub y: f64,
    pub f: f64,
    pub run: bool,
    pub hp: f64,
    pub left: f64,
    age: f64,
    more: f64,
    /// How many blows it has begun, and which the last was: for the pages.
    pub n: u32,
    pub act: u8,
    hit: Option<Hit>,
    rest: f64,
    next: usize,
}
fn turn(a: f64) -> f64 {
    a.sin().atan2(a.cos())
}
impl Shadow {
    pub fn new(kind: usize, at: (f64, f64), f: f64, hp: f64, left: f64, more: f64) -> Shadow {
        let kind = kind.min(3);
        Shadow { kind, x: at.0, y: at.1, f, run: false, hp: (hp * KINDS[kind].hp).min(100.0), left, age: 0.0, more, n: 0, act: 0, hit: None, rest: 0.1, next: 0 }
    }
    /// Somebody has hurt it.
    pub fn hurt(&mut self, d: f64) {
        let k = &KINDS[self.kind];
        let holds = ALONE * k.hp / k.takes;
        self.hp -= d * k.takes * holds / tune::within(&format!("shade.{}.health", k.key), holds, 1.0, 1e6);
    }
    /// A moment goes by: `lady` is where she stands, `foes` whom it may go for, `ok` whether it can go from one place to another. Gives whom it has hit, and how hard.
    pub fn step(&mut self, lady: (f64, f64), foes: &[Mark], dt: f64, ok: &dyn Fn((f64, f64), (f64, f64)) -> bool, out: &mut Vec<(Ref, f64)>) {
        let k = &KINDS[self.kind];
        (self.age, self.left, self.run) = (self.age + dt, self.left - dt, false);
        if self.age < 0.45 {
            return;
        }
        let name = |s: &str| format!("shade.{}.{s}", k.key);
        let first = k.blows[0].hits[0].1 * k.hard;
        let hard = tune::get(&name("hit"), first) / first * k.hard * self.more;
        let widest = k.blows.iter().flat_map(|b| b.hits).fold(k.reach, |a, h| a.max(h.2));
        let own = if self.kind == WARLOCK { k.reach + 0.1 } else { widest + 0.25 };
        let far = tune::get(&name("far"), own * 1.36) / 1.36 / own;
        let beat = dt * tune::part(&name("fast")).max(0.05);
        self.rest -= beat;
        let gap = |s: &Shadow, m: &Mark| (m.x - s.x).hypot(m.y - s.y);
        if let Some(mut h) = self.hit.take() {
            let b = &k.blows[h.blow];
            h.t += beat;
            if let Some(q) = foes.iter().find(|m| m.who == h.who) {
                let g = gap(self, q);
                if h.t < b.hits[0].0 {
                    self.f = (q.y - self.y).atan2(q.x - self.x);
                }
                if h.t > b.step.0 && h.t < b.step.1 && g > b.step.2 * far {
                    let d = (g - b.step.2 * far).min(9.0 * beat);
                    let to = (self.x + self.f.cos() * d, self.y + self.f.sin() * d);
                    if ok((self.x, self.y), to) {
                        (self.x, self.y) = to;
                    }
                }
            }
            while let Some((_, d, reach, wide)) = b.hits.get(h.did).filter(|x| h.t >= x.0) {
                h.did += 1;
                if self.kind == WARLOCK {
                    if foes.iter().any(|m| m.who == h.who && gap(self, m) < k.reach * far + 2.0) {
                        out.push((h.who, d * hard));
                    }
                    continue;
                }
                for m in foes {
                    let g = gap(self, m);
                    let off = turn((m.y - self.y).atan2(m.x - self.x) - self.f).abs();
                    if g < (reach + 0.25) * far && off < (wide / 2.0).max(0.35 / g.max(0.3)) {
                        out.push((m.who, d * hard));
                    }
                }
            }
            if h.t < b.end {
                self.hit = Some(h);
            } else {
                self.rest = k.rest;
            }
            return;
        }
        // whom it goes for: the guard whoever is at her first; the rest whoever is nearest, people before shadows, and whoever has little left before the others
        let near = |m: &Mark| {
            let at = (m.x - lady.0).hypot(m.y - lady.1);
            gap(self, m) + if matches!(m.who, Ref::S(..)) { 3.0 } else { 0.0 } + m.left * 0.03 - if self.kind == GREAT && at < ZONE { 50.0 } else { 0.0 }
        };
        let Some(q) = foes.iter().min_by(|a, b| near(a).total_cmp(&near(b))).copied() else { return };
        let g = gap(self, &q);
        if g > k.reach * far {
            let (a0, d) = ((q.y - self.y).atan2(q.x - self.x), k.run * tune::part(&name("run")) * dt);
            for t in [0.0, 0.5, -0.5, 1.0, -1.0, 1.5, -1.5] {
                let a: f64 = a0 + t;
                let to = (self.x + a.cos() * d, self.y + a.sin() * d);
                if ok((self.x, self.y), to) {
                    (self.x, self.y, self.f, self.run) = (to.0, to.1, a, true);
                    break;
                }
            }
            return;
        }
        self.f = (q.y - self.y).atan2(q.x - self.x);
        if self.rest <= 0.0 {
            self.hit = Some(Hit { blow: self.next, t: 0.0, who: q.who, did: 0 });
            self.act = k.blows[self.next].act;
            self.n = self.n.wrapping_add(1);
            self.next = (self.next + 1) % k.blows.len();
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn each_shadow_goes_to_an_enemy_and_strikes_until_it_is_hurt_enough() {
        for kind in 0..4 {
            let mut s = Shadow::new(kind, (0.0, 0.0), 0.0, ALONE, 7.0, 1.0);
            let foe = [Mark { who: Ref::P(7), x: 9.0, y: 0.0, left: 100.0 }];
            let mut out = Vec::new();
            for _ in 0..70 {
                s.step((0.0, 0.0), &foe, 0.1, &|_, _| true, &mut out);
            }
            let sum: f64 = out.iter().map(|o| o.1).sum();
            assert!(sum > 20.0 && sum < 120.0 && s.n > 2 && s.left <= 0.01, "{kind} {sum} {}", s.n);
            assert!(out.iter().all(|o| o.0 == Ref::P(7)));
            let whole = s.hp;
            s.hurt(10.0);
            assert!(s.hp < whole);
            s.hurt(300.0);
            assert!(s.hp <= 0.0);
        }
    }
    #[test]
    fn a_shadow_stays_where_it_may_not_go() {
        let mut s = Shadow::new(SPEAR, (0.0, 0.0), 0.0, ALONE, 7.0, 1.0);
        for _ in 0..40 {
            s.step((0.0, 0.0), &[Mark { who: Ref::P(7), x: 9.0, y: 0.0, left: 100.0 }], 0.1, &|_, to| to.0 < 4.0, &mut Vec::new());
        }
        assert!(s.x < 4.0 && s.n == 0);
    }
}
