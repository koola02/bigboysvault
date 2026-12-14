//! Vault War's AI players (the owner, 14 Dec 2026): "Could you add or fill the enemy slots with ai so i can still play even if no active
//! players", "I mean fill per slot. Either with a team mate or enemy slot. One at a time. Not automatically".
//!
//! Whoever makes a match puts them in an empty place, one at a time. The server plays them, so that everybody sees the same: they are players like the
//! others in src/draft_live.rs, known by their number (`AI` and up). They run round rocks and up the stairs by src/draft_walk.bin (made by
//! tests/browser/walkmap.mjs), fight whoever is near, take the enemy's stairs and fountain, and go home to heal when they are badly hurt.

use crate::draft_live::Live;
use crate::draft_tune as tune;
use crate::draft_war::{seen, stair, One, AT, FLOOR, FOOT, STAIRS};
use std::collections::VecDeque;
use std::time::{Duration, Instant};

/// Their numbers begin here: nobody else gets this far.
pub const AI: u32 = 3_000_000_000;
pub fn is(k: u32) -> bool {
    k >= AI
}

const W: usize = 140;
const N: usize = W * 280;
const X0: f64 = -42.0;
const Y0: f64 = -112.0;
static WALK: &[u8; N * 2] = include_bytes!("draft_walk.bin");
const WAYS: [(i32, i32); 8] = [(1, 0), (1, 1), (0, 1), (-1, 1), (-1, 0), (-1, -1), (0, -1), (1, -1)];

/// How long they lie there, as a player does.
const AWAY: Duration = Duration::from_secs(10);
/// How far off they see somebody to fight, and when they go home to heal.
const SEE: f64 = 17.0;
const WEAK: f64 = 28.0;
/// Their blows on a base, beside those on people: many of them shouldn't win it by themselves.
const ON_BASE: f64 = 0.8;

/// A character as an AI plays it: the moves of its basic attack, how hard, how far, how long between them; its super's (how hard, how far), if it has a
/// plain one; what a point of damage takes from it, and how fast it runs (static/draft-stats.js: taken, pace).
struct Kit {
    id: &'static str,
    name: &'static str,
    basic: &'static [&'static str],
    hit: f64,
    far: f64,
    rest: f64,
    sup: Option<(f64, f64)>,
    taken: f64,
    speed: f64,
    /// Its stats as the page has them (static/draft-stats.js): attack (the middle of both), defense, health, speed. A level is one more of each.
    stats: [f64; 4],
}
/// What its first basic blow and its super take on the page (static/draft-stats.js ownOf): the admins' numbers are beside these.
const SAID: [(&str, f64, f64); 7] = [("kaede", 4.0, 37.0), ("russguy", 9.0, 37.0), ("felis", 9.0, 10.0), ("reaper", 4.0, 39.0), ("taurion", 9.0, 37.0), ("yuna", 5.0, 35.0), ("ray", 5.0, 12.0)];
impl Kit {
    /// What the admins changed of this character (src/draft_tune.rs), as the AI plays it: how much harder its basic blows and its super are, how much more it takes, how much faster it runs, and strikes.
    fn set(&self) -> [f64; 5] {
        let said = SAID.iter().find(|s| s.0 == self.id).map_or((1.0, 1.0), |s| (s.1, s.2));
        let of = |key: &str, own: f64| tune::stat(self.id, key).unwrap_or(own);
        let [_, d, h, s] = self.stats;
        let taken = |d: f64, h: f64| (1.2 - 0.04 * d).max(0.2) * 100.0 / (70.0 + 6.0 * h);
        let pace = |s: f64| 1.0 + 0.06 * (s / 2.0 - 2.0);
        let (hit, health) = (tune::part("ai.hit"), tune::within("ai.health", 100.0, 1.0, 10_000.0) / 100.0);
        [
            of("basic", said.0) / said.0 * hit,
            of("power", said.1) / said.1 * hit,
            taken(of("defense", d), of("health", h)) / taken(d, h) / health,
            pace(of("speed", s)) / pace(s) * tune::part("ai.run") * tune::part(&format!("c.{}.run", self.id)),
            (tune::part("ai.fast") * tune::part(&format!("c.{}.fast", self.id))).max(0.05),
        ]
    }
    /// So much harder it hits, so much more it takes, so much faster it runs, `plus` stats above or below its own: the page's `harder`, `taken`, `pace`.
    fn levelled(&self, plus: f64) -> (f64, f64, f64) {
        let [a, d, h, s] = self.stats;
        let taken = |p: f64| (1.2 - 0.04 * (d + p)).max(0.2) * 100.0 / (70.0 + 6.0 * (h + p));
        let pace = |p: f64| (1.0 + 0.06 * ((s + p) / 2.0 - 2.0)).min(1.5);
        ((0.75 + 0.05 * (a + plus)) / (0.75 + 0.05 * a), taken(plus) / taken(0.0), pace(plus) / pace(0.0))
    }
}
const KITS: [Kit; 7] = [
    Kit { id: "kaede", name: "AI Kaede", basic: &["attack_aim"], hit: 4.0, far: 15.0, rest: 0.6, sup: Some((37.0, 13.0)), taken: 1.0, speed: 5.0, stats: [6.0, 5.0, 5.0, 5.0] },
    Kit { id: "russguy", name: "AI Uzuke", basic: &["attack_cut1", "attack_cut2", "attack_cut3"], hit: 9.0, far: 1.4, rest: 0.8, sup: Some((37.0, 9.0)), taken: 0.91, speed: 5.4, stats: [5.5, 6.0, 6.0, 5.0] },
    Kit { id: "felis", name: "AI Sora", basic: &["attack_throw1", "attack_throw2"], hit: 9.0, far: 13.0, rest: 1.15, sup: None, taken: 1.11, speed: 5.4, stats: [6.0, 4.0, 4.0, 7.0] },
    Kit { id: "reaper", name: "AI Kurohime", basic: &["attack_swing1", "attack_swing2"], hit: 6.0, far: 1.5, rest: 0.55, sup: Some((38.0, 12.0)), taken: 1.11, speed: 5.5, stats: [6.0, 4.0, 4.0, 7.0] },
    Kit { id: "taurion", name: "AI Taurion", basic: &["attack_cut1", "attack_cut2", "attack_cut3"], hit: 10.0, far: 1.9, rest: 1.0, sup: None, taken: 0.91, speed: 5.4, stats: [6.0, 6.0, 6.0, 5.0] },
    Kit { id: "yuna", name: "AI Yuna", basic: &["attack_shear1"], hit: 8.0, far: 12.0, rest: 1.3, sup: None, taken: 0.86, speed: 4.8, stats: [4.0, 6.0, 7.0, 4.0] },
    Kit { id: "ray", name: "AI Kairi", basic: &["attack_volt"], hit: 9.0, far: 13.0, rest: 1.1, sup: None, taken: 1.04, speed: 5.0, stats: [5.5, 4.0, 5.0, 5.0] },
];
/// Who an AI can be (Emisari's shadows are moved by her player's own game, so not her).
pub fn cast() -> impl Iterator<Item = &'static str> {
    KITS.iter().map(|k| k.id)
}
pub fn name(id: &str) -> &'static str {
    KITS.iter().find(|k| k.id == id).map_or("AI Player", |k| k.name)
}

/// What is on its way: when it lands, on whom (or which part of the base), how hard, where they were then.
struct Shot {
    at: Instant,
    who: Result<u32, u8>,
    d: f64,
    spot: (f64, f64),
    wide: f64,
}
/// What its blows have done this moment.
#[derive(Default)]
pub struct Out {
    pub hits: Vec<(u32, f64)>,
    pub base: Vec<(u8, f64)>,
}

/// What it stands in: its number and side, everybody there, the stairs' shields, whether there are sides at all, and whether the battle is on.
pub struct Scene<'a> {
    pub k: u32,
    pub side: u8,
    pub all: &'a [One],
    pub stairs: [[f64; 3]; 2],
    pub sides: bool,
    pub fight: bool,
    /// Its level's: how much every stat of its is above or below its own (src/draft_level.rs: the first level is three below).
    pub plus: f64,
}

pub struct Brain {
    /// In the casual game: whose AI player it is. It leaves with them.
    pub owner: u32,
    hp: f64,
    hurt: f64,
    slow: u32,
    push: u32,
    slowed: Option<Instant>,
    thrown: (f64, f64),
    down: Option<Instant>,
    weak: bool,
    placed: bool,
    last: Option<Instant>,
    ready: Option<Instant>,
    sup: Option<Instant>,
    still: Option<Instant>,
    n: usize,
    path: VecDeque<usize>,
    goal: usize,
    look: Option<Instant>,
    shots: Vec<Shot>,
    dice: u32,
    turn: f64,
}

fn cell(x: f64, y: f64) -> usize {
    let i = ((x - X0).floor().clamp(1.0, W as f64 - 2.0)) as usize;
    let j = ((y - Y0).floor().clamp(1.0, 278.0)) as usize;
    j * W + i
}
fn middle(c: usize) -> (f64, f64) {
    ((c % W) as f64 + X0 + 0.5, (c / W) as f64 + Y0 + 0.5)
}
fn high(x: f64, y: f64) -> f64 {
    f64::from(WALK[cell(x, y)]) / 10.0
}
fn open(c: usize) -> u8 {
    WALK[N + c]
}
/// Is there nothing tall between the two?
fn clear(a: (f64, f64), b: (f64, f64)) -> bool {
    let (from, to, l) = (high(a.0, a.1) + 1.1, high(b.0, b.1) + 0.9, (b.0 - a.0).hypot(b.1 - a.1));
    let n = l.ceil().max(1.0) as usize;
    (1..n).all(|i| {
        let u = i as f64 / n as f64;
        high(a.0 + (b.0 - a.0) * u, a.1 + (b.1 - a.1) * u) < from + (to - from) * u
    })
}

/// May somebody of `side` stand there? Not in the other side's base but by a stair whose shield is broken.
fn may(side: u8, stairs: &[[f64; 3]; 2], c: usize) -> bool {
    let (b, (x, y)) = (usize::from(1 - side.min(1)), middle(c));
    let (r, _) = seen(b, x, y);
    if r > FOOT + 0.8 {
        return true;
    }
    if r < FLOOR {
        return stairs[b].iter().any(|s| *s <= 0.0);
    }
    // (the squares beside a stair count as it: nobody cuts a corner through a shield)
    [-0.7, 0.0, 0.7].iter().all(|d| stair(b, x + d, y).is_none_or(|i| stairs[b][i] <= 0.0))
}

/// The shortest way from one square to another, without the first. Empty: there is none.
fn way(from: usize, to: usize, free: &dyn Fn(usize) -> bool) -> VecDeque<usize> {
    let mut back = vec![u32::MAX; N];
    let mut cost = vec![u32::MAX; N];
    let mut heap = std::collections::BinaryHeap::new();
    let left = |c: usize| {
        let (a, b) = ((c % W).abs_diff(to % W) as u32, (c / W).abs_diff(to / W) as u32);
        10 * a.max(b) + 4 * a.min(b)
    };
    cost[from] = 0;
    heap.push((std::cmp::Reverse(left(from)), from));
    while let Some((_, c)) = heap.pop() {
        if c == to {
            break;
        }
        for (n, (dx, dy)) in WAYS.iter().enumerate() {
            if (open(c) >> n) & 1 == 0 {
                continue;
            }
            let t = (c as i32 + dx + dy * W as i32) as usize;
            let g = cost[c] + if n % 2 == 1 { 14 } else { 10 } + if open(t) == 255 { 0 } else { 6 };
            if g < cost[t] && free(t) {
                cost[t] = g;
                back[t] = c as u32;
                heap.push((std::cmp::Reverse(g + left(t)), t));
            }
        }
    }
    let mut l = VecDeque::new();
    let mut c = to;
    while c != from {
        if back[c] == u32::MAX {
            return VecDeque::new();
        }
        l.push_front(c);
        c = back[c] as usize;
    }
    l
}

impl Brain {
    pub fn new(owner: u32, k: u32) -> Brain {
        Brain {
            owner,
            hp: 100.0,
            hurt: 0.0,
            slow: 0,
            push: 0,
            slowed: None,
            thrown: (0.0, 0.0),
            down: None,
            weak: false,
            placed: false,
            last: None,
            ready: None,
            sup: None,
            still: None,
            n: 0,
            path: VecDeque::new(),
            goal: 0,
            look: None,
            shots: Vec::new(),
            dice: k.wrapping_mul(2_654_435_761) | 1,
            turn: 1.0,
        }
    }
    fn chance(&mut self) -> f64 {
        self.dice ^= self.dice << 13;
        self.dice ^= self.dice >> 17;
        self.dice ^= self.dice << 5;
        f64::from(self.dice) / f64::from(u32::MAX)
    }
    /// Back at its own base, whole.
    fn home(&mut self, me: &mut Live, k: u32, side: u8) {
        let (bx, by, way) = AT[usize::from(side.min(1))];
        let a = f64::from(k % 5) * 0.22 - 0.44;
        (me.x, me.y, me.f, me.m) = (bx + a.sin() * 9.3, by + way * a.cos() * 9.3, way * std::f64::consts::FRAC_PI_2, "stand".into());
        (self.hp, self.weak, self.down, self.thrown) = (100.0, false, None, (0.0, 0.0));
        self.path.clear();
        self.shots.clear();
    }
    /// The battle begins again: everybody from their own base.
    pub fn again(&mut self) {
        self.placed = false;
    }
    /// `d` further on the way to a square.
    fn walk(&mut self, me: &mut Live, to: usize, d: f64, now: Instant, free: &dyn Fn(usize) -> bool) {
        let here = cell(me.x, me.y);
        if here != to && (self.path.is_empty() || self.goal != to) && self.look.is_none_or(|t| now >= t) {
            self.path = way(here, to, free);
            self.goal = to;
            self.look = Some(now + Duration::from_millis(700));
        }
        let mut left = d;
        while left > 1e-6 {
            // straight on over open ground, rather than from square to square
            while self.path.len() > 1 {
                let (x, y) = middle(self.path[1]);
                let (mx, my) = (me.x, me.y);
                if (x - mx).hypot(y - my) < 4.0 && (0..=6).all(|i| open(cell(mx + (x - mx) * f64::from(i) / 6.0, my + (y - my) * f64::from(i) / 6.0)) == 255) {
                    self.path.pop_front();
                } else {
                    break;
                }
            }
            let Some(c) = self.path.front().copied() else { break };
            if !free(c) {
                self.path.clear();
                break;
            }
            let (x, y) = middle(c);
            let l = (x - me.x).hypot(y - me.y);
            me.m = "run".into();
            if l > 0.05 {
                me.f = (y - me.y).atan2(x - me.x);
            }
            if l <= left {
                (me.x, me.y) = (x, y);
                left -= l;
                self.path.pop_front();
            } else {
                me.x += (x - me.x) / l * left;
                me.y += (y - me.y) / l * left;
                break;
            }
        }
    }
    /// A moment goes by. `told`: how much it has been hurt, slowed and thrown back, all told (src/draft_live.rs Player).
    pub fn step(&mut self, me: &mut Live, s: &Scene, told: (f64, u32, (u32, f64, f64)), now: Instant) -> Out {
        let mut out = Out::default();
        let (k, side, all, stairs, sides) = (s.k, s.side.min(1), s.all, s.stairs, s.sides);
        let kit = KITS.iter().find(|x| x.id == me.c).unwrap_or(&KITS[0]);
        let dt = self.last.map_or(0.0, |t| now.saturating_duration_since(t).as_secs_f64()).min(0.4);
        self.last = Some(now);
        let hurt = (told.0 - self.hurt).max(0.0);
        self.hurt = told.0;
        if !self.placed {
            self.placed = true;
            self.home(me, k, side);
            self.ready = Some(now + Duration::from_millis(1500));
            self.sup = Some(now + Duration::from_secs(12 + u64::from(k % 5) * 2));
        }
        if told.1 != self.slow {
            self.slow = told.1;
            self.slowed = Some(now + Duration::from_secs(3));
        }
        if told.2 .0 != self.push {
            self.push = told.2 .0;
            self.thrown = (told.2 .1, told.2 .2);
        }
        me.m = "stand".into();
        // fallen: it lies there, and comes back at its own base
        if let Some(t) = self.down {
            me.h = Some(0.0);
            if now.saturating_duration_since(t) >= Duration::from_secs_f64(tune::within("base.away", AWAY.as_secs_f64(), 0.0, 600.0)) {
                self.home(me, k, side);
                me.h = Some(100.0);
            }
            return out;
        }
        let (hard, frail, fast) = kit.levelled(s.plus);
        let [_, _, soft, quick, _] = kit.set();
        let (frail, fast) = (frail * soft, fast * quick);
        self.hp -= hurt * kit.taken * frail;
        let own = seen(usize::from(side), me.x, me.y).0;
        if sides && own < FLOOR && self.hp > 0.0 {
            self.hp = (self.hp + tune::get("base.mend", 10.0) * dt).min(100.0);
        }
        if self.hp <= 0.0 {
            self.down = Some(now);
            me.h = Some(0.0);
            self.shots.clear();
            return out;
        }
        me.h = Some(self.hp.ceil());
        // what it has thrown lands, unless they are out of the way by then
        let (landed, flying) = std::mem::take(&mut self.shots).into_iter().partition(|x| now >= x.at);
        self.shots = flying;
        let landed: Vec<Shot> = landed;
        for x in landed {
            match x.who {
                Ok(q) if all.iter().any(|o| o.k == q && o.alive && (!sides || o.side != side) && (o.x - x.spot.0).hypot(o.y - x.spot.1) <= x.wide) => out.hits.push((q, x.d * hard)),
                Err(p) => out.base.push((p, x.d * hard * tune::get("ai.base", ON_BASE * 100.0) / 100.0)),
                _ => {}
            }
        }
        if !s.fight {
            return out;
        }
        let free = move |c: usize| !sides || may(side, &stairs, c);
        // thrown back, as far as the land lets it
        if self.thrown.0.hypot(self.thrown.1) > 0.03 {
            let u = 1.0 - (-7.0 * dt).exp();
            let (x, y) = (me.x + self.thrown.0 * u, me.y + self.thrown.1 * u);
            if open(cell(x, y)) != 0 && free(cell(x, y)) && (high(x, y) - high(me.x, me.y)).abs() < 0.5 {
                (me.x, me.y) = (x, y);
            }
            self.thrown = (self.thrown.0 * (1.0 - u), self.thrown.1 * (1.0 - u));
            self.path.clear();
            return out;
        }
        // in the middle of a blow it stands
        if self.still.is_some_and(|t| now < t) {
            return out;
        }
        let go = dt * kit.speed * fast * if self.slowed.is_some_and(|t| now < t) { 0.5 } else { 1.0 };
        self.weak = if self.weak { self.hp < 90.0 } else { self.hp < WEAK && sides };
        let foe = usize::from(1 - side);
        let inside = stairs[foe].iter().any(|s| *s <= 0.0);
        let from = (me.x, me.y);
        let far = |o: &One| (o.x - from.0).hypot(o.y - from.1);
        // whoever is safe in their own base, its stairs still shut, is let be
        let there = |o: &One| !sides || inside || seen(foe, o.x, o.y).0 > FOOT;
        let nearest = |most: f64| all.iter().filter(|o| o.k != k && o.alive && (!sides || o.side != side) && far(o) < most && there(o)).min_by(|a, b| far(a).total_cmp(&far(b))).cloned();
        let near = nearest(SEE);
        if self.weak && near.as_ref().is_none_or(|o| own > 9.5 || far(o) > kit.far) {
            let (x, y, _) = AT[usize::from(side)];
            let a = (me.y - y).atan2(me.x - x);
            if own > 9.0 {
                self.walk(me, cell(x + a.cos() * 8.5, y + a.sin() * 8.5), go, now, &free);
            }
            return out;
        }
        if let Some(o) = near {
            let (d, at) = (far(&o), (o.x, o.y));
            if d <= kit.far + 0.3 && (kit.far < 3.0 || clear(from, at)) {
                me.f = (at.1 - me.y).atan2(at.0 - me.x);
                self.strike(me, kit, Ok(o.k), at, d, now);
                // between its throws it doesn't stand still to be hit
                if kit.far > 3.0 && self.still.is_none_or(|t| now >= t) {
                    if self.chance() < dt * 0.8 {
                        self.turn = -self.turn;
                    }
                    let a = me.f + self.turn * if d < 5.0 { 2.3 } else { 1.5 };
                    let (x, y) = (me.x + a.cos() * go * 0.8, me.y + a.sin() * go * 0.8);
                    let c = cell(x, y);
                    if open(c) == 255 && open(cell(me.x, me.y)) == 255 && free(c) {
                        (me.x, me.y, me.f, me.m) = (x, y, a, "run".into());
                    } else {
                        self.turn = -self.turn;
                    }
                    self.path.clear();
                }
            } else {
                self.walk(me, cell(o.x, o.y), go, now, &free);
            }
            return out;
        }
        if !sides {
            // everybody for themselves: to whoever is nearest, however far
            if let Some(o) = nearest(f64::MAX) {
                self.walk(me, cell(o.x, o.y), go, now, &free);
            }
            return out;
        }
        // the enemy's base: in by a broken stair to the fountain, or else a stair's shield, each AI its own
        let (bx, by, way) = AT[foe];
        let part = if inside { 3 } else { (k % 3) as usize };
        let (x, y) = if inside {
            let a = f64::from(k % 5) * 0.5 - 1.0;
            (bx + a.sin() * 7.3, by + way * a.cos() * 7.3)
        } else {
            let (p, q) = STAIRS[foe][part];
            let (a, r) = (((p + q) / 2.0 + f64::from(k % 3) * 4.0 - 4.0).to_radians(), FOOT + kit.far.clamp(1.6, 5.0));
            (bx + way * a.cos() * r, by - way * a.sin() * r)
        };
        if (x - me.x).hypot(y - me.y) < 1.6 {
            me.f = (by - me.y).atan2(bx - me.x);
            self.strike(me, kit, Err(part as u8), (bx, by), 4.0, now);
        } else {
            self.walk(me, cell(x, y), go, now, &free);
        }
        out
    }
    fn strike(&mut self, me: &mut Live, kit: &Kit, who: Result<u32, u8>, at: (f64, f64), d: f64, now: Instant) {
        if self.ready.is_some_and(|t| now < t) {
            return;
        }
        let after = |s: f64| now + Duration::from_secs_f64(s);
        let [basic, power, _, _, quick] = kit.set();
        me.g = me.g.wrapping_add(1);
        if let Some((hit, _)) = kit.sup.filter(|s| who.is_ok() && d <= s.1 && self.sup.is_none_or(|t| now >= t)) {
            me.emo = "attack_power".into();
            self.shots.push(Shot { at: after(1.1), who, d: hit * power, spot: at, wide: 2.6 });
            (self.sup, self.still, self.ready) = (Some(after(24.0)), Some(after(1.3)), Some(after(1.9)));
            return;
        }
        me.emo = kit.basic[self.n % kit.basic.len()].into();
        self.n += 1;
        let melee = kit.far < 3.0;
        self.shots.push(Shot { at: after(if melee { 0.28 } else { 0.22 + d * 0.03 }), who, d: kit.hit * basic, spot: at, wide: if melee { 1.1 } else { 1.5 } });
        let more = 1.0 + 0.5 * self.chance();
        (self.still, self.ready) = (Some(after(if melee { 0.45 } else { 0.3 } / quick.max(1.0))), Some(after(kit.rest * more / quick)));
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    const QUIET: (f64, u32, (u32, f64, f64)) = (0.0, 0, (0, 0.0, 0.0));

    #[test]
    fn a_level_counts_for_them_as_for_everybody() {
        for k in &KITS {
            assert!(k.levelled(0.0) == (1.0, 1.0, 1.0));
            let ((hard, frail, fast), up) = (k.levelled(-3.0), k.levelled(3.0));
            // (the page's own numbers for the first level: static/draft-stats.js)
            assert!((0.84..0.86).contains(&hard) && (1.33..1.39).contains(&frail) && fast < 1.0, "{} {hard} {frail} {fast}", k.id);
            assert!(up.0 > 1.0 && up.1 < 1.0 && up.2 > 1.0);
        }
    }

    #[test]
    fn the_way_goes_through_a_broken_stair_only() {
        let shut = [[1000.0; 3]; 2];
        let (from, to) = (cell(28.0, 137.7), cell(28.0, -83.0));
        assert!(way(from, to, &|c| may(0, &shut, c)).is_empty(), "the enemy's base is shut");
        for i in 0..3 {
            let mut one = shut;
            one[1][i] = 0.0;
            let l = way(from, to, &|c| may(0, &one, c));
            assert!(l.len() > 200, "stair {i}");
            for c in &l {
                let (x, y) = middle(*c);
                assert!(stair(1, x, y).is_none_or(|q| q == i));
            }
        }
    }

    #[test]
    fn an_ai_takes_a_stair_then_the_fountain_fights_falls_and_comes_back() {
        for (i, c) in cast().enumerate() {
            let k = AI + 1 + i as u32;
            let (mut now, mut b, mut base) = (Instant::now(), Brain::new(1, k), [0.0; 4]);
            let mut me = Live { c: c.into(), ..Default::default() };
            let mut s = Scene { k, side: 0, all: &[], stairs: [[1000.0; 3]; 2], sides: true, fight: true, plus: 0.0 };
            for _ in 0..5000 {
                now += Duration::from_millis(100);
                for (p, d) in b.step(&mut me, &s, QUIET, now).base {
                    base[usize::from(p)] += d;
                    if p < 3 {
                        s.stairs[1][usize::from(p)] -= d;
                    }
                }
            }
            assert!(s.stairs[1].iter().any(|s| *s <= 0.0) && base[3] > 100.0, "{c} {:?} {base:?}", s.stairs);
            assert!(seen(1, me.x, me.y).0 < FLOOR);
            // somebody near: it fights them, not its own
            let there = [One { k: 1, side: 1, x: me.x + 1.0, y: me.y, alive: true }, One { k: 2, side: 0, x: me.x + 0.5, y: me.y, alive: true }];
            s.all = &there;
            let mut hit = 0.0;
            for _ in 0..60 {
                now += Duration::from_millis(100);
                for (q, d) in b.step(&mut me, &s, QUIET, now).hits {
                    assert_eq!(q, 1);
                    hit += d;
                }
            }
            assert!(hit > 10.0, "{c} {hit}");
            let (dead, none) = ((500.0, 0, (0, 0.0, 0.0)), Scene { all: &[], ..s });
            b.step(&mut me, &none, dead, now);
            assert_eq!(me.h, Some(0.0));
            for _ in 0..101 {
                now += Duration::from_millis(100);
                b.step(&mut me, &none, dead, now);
            }
            assert!(me.h == Some(100.0) && seen(0, me.x, me.y).0 < FLOOR);
        }
    }
}
