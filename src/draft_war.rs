//! Vault War's war for the bases (the owner, 13 Dec 2026): each side has a base at its end of the map (static/draft-bases.js),
//! closed off by a shield on each of its three stairs, with a fountain in the middle. "The fountains in the middle should have a
//! health bar of 2000 and they dont heal. If zero health, the winning team is the one who manage to keep their base alive";
//! "each stair has 1000 health bar and does not heal"; "once the shield effect is broken, enemy can enter your base"; "enemy cant hit
//! the fountain outside the base"; "the power sends powerful attack to the enemy one at a time. The enemy who touches the base first. If
//! that enemy went out, it will then proceed to target the enemy who touched the base 2nd".
//!
//! One `War` is kept for each battle, only while somebody is in it (src/draft_live.rs). The page shows it: static/draft-war.js.
//! In the casual game whoever comes in goes to the smaller of the two teams (src/draft_live.rs, camp).

use crate::draft_tune as tune;
use serde_json::{json, Value};
use std::collections::{HashMap, VecDeque};
use std::time::{Duration, Instant};

pub const STAIR: f64 = 1000.0;
pub const FOUNTAIN: f64 = 2000.0;
/// The bases' middles on the map, and which way their front looks along it (as in static/draft-bases.js): side 0 blue, side 1 dark.
pub const AT: [(f64, f64, f64); 2] = [(28.0, 147.0, -1.0), (28.0, -91.0, 1.0)];
/// The stairs, left, middle and right as whoever comes from the field sees them: from which angle to which (degrees).
pub const STAIRS: [[(f64, f64); 3]; 2] = [[(173.0, 200.0), (229.5, 256.5), (283.5, 310.5)], [(223.8, 254.0), (288.0, 321.4), (350.8, 373.5)]];
/// How far from the middle the floor goes, and the stairs.
pub const FLOOR: f64 = 12.7;
pub const FOOT: f64 = 17.0;
/// Nobody strikes further than this (the longest reach is 38).
const REACH: f64 = 44.0;
/// The base's own power: how often, how hard, how long its light is on its way.
const EVERY: Duration = Duration::from_millis(1700);
const FLIGHT: Duration = Duration::from_millis(520);
/// At the start; so much more with every minute of the battle; and at most (the owner, 15 Dec 2026).
const BLOW: f64 = 15.0;
const BLOW_MORE: f64 = 1.0;
const BLOW_MOST: f64 = 35.0;
/// Whoever hurt somebody this short a time before they fell had a part in it (the owner, 14 Dec 2026: "Only count to the opposing teams kill count if they contributed a damage within 5 secs").
const PART: Duration = Duration::from_secs(5);
fn part() -> Duration {
    Duration::from_secs_f64(tune::within("rule.part", PART.as_secs_f64(), 0.5, 120.0))
}
/// A side that is behind gets more for each kill (the owner, 15 Dec 2026: "A way for the losing team to come back. A team that is far behind gets a little more XP and gold for each kill"):
/// from so many levels behind, all its players taken together; so much for each of those levels (%); and at most.
const BEHIND: f64 = 1.0;
const BEHIND_MORE: f64 = 20.0;
const BEHIND_MOST: f64 = 60.0;
/// A signal to one's own side (the owner, the same day: "Quick team signals. One tap"): how many kinds there are (attack, help, retreat, a titan, an enemy missing), how long a page is told of one, and how soon the next may come.
pub const SIGNALS: u8 = 5;
const TOLD: Duration = Duration::from_secs(8);
const SIGNAL: f64 = 2.0;
/// A side nobody has been in for this long has lost.
const ALONE: Duration = Duration::from_secs(15);
/// The casual game's war begins again this long after it was won.
const AGAIN: Duration = Duration::from_secs(16);

/// What the admins set instead (src/draft_tune.rs): a stair's shield and a fountain whole, the power's blow, how often it comes.
fn whole() -> [f64; 2] {
    [tune::within("base.stair", STAIR, 1.0, 1e6), tune::within("base.fountain", FOUNTAIN, 1.0, 1e6)]
}
fn blow(secs: u64) -> f64 {
    let own = tune::get("base.blow", BLOW);
    own.max((own + tune::get("base.blowmore", BLOW_MORE) * (secs / 60) as f64).min(tune::get("base.blowmost", BLOW_MOST)))
}
fn every() -> Duration {
    Duration::from_secs_f64(tune::within("base.every", EVERY.as_secs_f64(), 0.2, 600.0))
}

/// Somebody in the battle, as the war needs to know them.
#[derive(Clone, Copy, Debug)]
pub struct One {
    pub k: u32,
    pub side: u8,
    pub x: f64,
    pub y: f64,
    pub alive: bool,
}

#[derive(Default, Clone, Copy)]
pub struct Count {
    pub kills: u32,
    pub deaths: u32,
    pub assists: u32,
    /// How hard it has struck, people and bases together.
    pub dealt: f64,
}

pub struct War {
    /// What a shield and a fountain have when nothing has struck them yet.
    full: [f64; 2],
    pub stairs: [[f64; 3]; 2],
    pub fountain: [f64; 2],
    /// How many blows each has had (the three stairs, then the fountain), and whose the last was: so that everybody sees them land.
    blows: [[(u32, u32); 4]; 2],
    /// Who is in an enemy base, in the order they touched it.
    order: [Vec<u32>; 2],
    ready: [Option<Instant>; 2],
    /// A light on its way: whose base, to whom, when it is there.
    flying: Vec<(u8, u32, Instant)>,
    shots: VecDeque<(u32, u8, u32)>,
    shot: u32,
    pub won: Option<(u8, Instant)>,
    /// Which war this is, in the casual game: one more each time it begins again.
    pub round: u32,
    /// Are there sides, and so bases to fight for? (Without, only the counts.)
    bases: bool,
    pub counts: HashMap<u32, Count>,
    pub score: [u32; 2],
    hurts: HashMap<u32, Vec<(u32, Instant)>>,
    /// Who has done something for or against somebody without hurting anybody: healed them, slowed them, pulled them. It counts as help until then (the owner, 15 Dec 2026: helpers are paid; Yuna's kind above all).
    aids: HashMap<u32, Vec<(u32, Instant)>>,
    /// The sides' signals: their number, who, which side, what, where, when.
    signals: VecDeque<(u32, u32, u8, u8, f64, f64, Instant)>,
    /// Whom an enemy base's power has struck, and when last: that is the other side's doing too.
    burnt: HashMap<u32, Instant>,
    last_signal: u32,
    down: Vec<u32>,
    /// Everybody's level (src/draft_level.rs), as long as this war lasts.
    pub levels: crate::draft_level::Levels,
    /// The jungle's titans (src/draft_titan.rs), the same for everybody in it.
    pub titans: crate::draft_titan::Titans,
    /// Each side's creeps (src/draft_creep.rs).
    pub creeps: crate::draft_creep::Creeps,
    /// Everybody's gold and what they have bought (src/draft_shop.rs).
    pub shop: crate::draft_shop::Shop,
    /// Who is on which side, as of the last moment.
    who: Vec<(u32, u8)>,
    /// Everybody as they stood a moment ago.
    there: Vec<One>,
    /// When anybody was last in it.
    pub heard: Instant,
    /// Who wants to give up (src/draft_surrender.rs); and how it ended, when nobody's fountain fell: "gave" (the beaten side gave up), "left" (there was nobody left in it).
    pub polls: crate::draft_surrender::Polls,
    pub why: &'static str,
    /// A side with nobody in it, since when.
    empty: Option<(u8, Instant)>,
    /// Which sides anybody has been in: one that was empty from the start (somebody practises alone) loses nothing.
    manned: [bool; 2],
}

/// Where somebody is, seen from the middle of a base: how far, and at which angle (0 to 360, as the bases' builder counts).
pub fn seen(base: usize, x: f64, y: f64) -> (f64, f64) {
    let (bx, by, way) = AT[base];
    let (dx, dy) = ((x - bx) * way, -(y - by) * way);
    (dx.hypot(dy), dy.atan2(dx).to_degrees().rem_euclid(360.0))
}

/// Which of a base's stairs this is on, if any.
pub fn stair(base: usize, x: f64, y: f64) -> Option<usize> {
    let (r, a) = seen(base, x, y);
    if r > FOOT || r < FLOOR {
        return None;
    }
    STAIRS[base].iter().position(|(from, to)| (a >= *from && a <= *to) || (a + 360.0 >= *from && a + 360.0 <= *to))
}

fn inside(base: usize, x: f64, y: f64) -> bool {
    seen(base, x, y).0 < FLOOR
}

impl War {
    pub fn new(round: u32, bases: bool) -> War {
        let full = whole();
        War {
            full,
            stairs: [[full[0]; 3]; 2],
            fountain: [full[1]; 2],
            blows: [[(0, 0); 4]; 2],
            order: [Vec::new(), Vec::new()],
            ready: [None, None],
            flying: Vec::new(),
            shots: VecDeque::new(),
            shot: 0,
            won: None,
            round,
            bases,
            counts: HashMap::new(),
            score: [0, 0],
            hurts: HashMap::new(),
            burnt: HashMap::new(),
            aids: HashMap::new(),
            signals: VecDeque::new(),
            down: Vec::new(),
            levels: crate::draft_level::Levels::default(),
            last_signal: 0,
            titans: crate::draft_titan::Titans::new(Instant::now()),
            creeps: Default::default(),
            shop: Default::default(),
            who: Vec::new(),
            there: Vec::new(),
            heard: Instant::now(),
            polls: Default::default(),
            why: "",
            empty: None,
            manned: [false; 2],
        }
    }

    /// `by` strikes part `part` of the other side's base: a stair (0 to 2) or the fountain (3).
    pub fn strike(&mut self, by: &One, part: u8, d: f64, now: Instant) {
        let (b, i) = (usize::from(1 - by.side.min(1)), usize::from(part));
        if !self.bases || self.won.is_some() || !by.alive || d <= 0.0 || seen(b, by.x, by.y).0 > REACH {
            return;
        }
        if i < 3 {
            if self.stairs[b][i] <= 0.0 {
                return;
            }
            self.stairs[b][i] = (self.stairs[b][i] - d).max(0.0);
            if self.stairs[b][i] <= 0.0 {
                self.shop.shield(by.k);
            }
        } else if i == 3 && inside(b, by.x, by.y) {
            self.fountain[b] = (self.fountain[b] - d).max(0.0);
            if self.fountain[b] <= 0.0 {
                self.won = Some((by.side.min(1), now));
                self.flying.clear();
            }
        } else {
            return;
        }
        self.counts.entry(by.k).or_default().dealt += d;
        let w = &mut self.blows[b][i];
        *w = (w.0.wrapping_add(1), by.k);
    }

    /// `by` strikes a creep of the other side. Beaten, it gives whoever struck last its XP, and no kill to anybody (the owner, 14 Dec 2026).
    pub fn strike_creep(&mut self, by: &One, k: u32, d: f64) {
        if self.won.is_some() {
            return;
        }
        if let Some((xp, kind, more, at)) = self.creeps.hit(by, k, d) {
            self.levels.creep(by.k, xp);
            let near = self.near(by.side, at, Some(by.k));
            self.shop.creep(&near, Some(by.k), kind, more);
        }
    }
    /// Those of a side who stand near a creep as it falls, and whoever struck it last, from wherever that was.
    fn near(&self, side: u8, at: (f64, f64), last: Option<u32>) -> Vec<u32> {
        let far = crate::draft_shop::near();
        let mut l: Vec<u32> = self.there.iter().filter(|o| o.side == side && o.alive && Some(o.k) != last && (o.x - at.0).hypot(o.y - at.1) <= far).map(|o| o.k).collect();
        l.extend(last);
        l
    }

    /// The creeps go on a moment. Gives the players they have struck, and how hard: that is never told to `hurt`, so a fall by them alone is a death and nobody's kill.
    pub fn creeps(&mut self, all: &[One], now: Instant) -> Vec<(u32, f64)> {
        if !self.bases || self.won.is_some() {
            return Vec::new();
        }
        self.there = all.to_vec();
        let did = self.creeps.step(all, self.levels.secs(now), &self.stairs, now);
        for (side, kind, more, at) in did.beaten {
            let near = self.near(1 - side.min(1), at, None);
            self.shop.creep(&near, None, kind, more);
        }
        for (side, part, d) in did.base {
            let (b, i) = (usize::from(1 - side.min(1)), usize::from(part).min(3));
            let left = if i < 3 { &mut self.stairs[b][i] } else { &mut self.fountain[b] };
            if *left <= 0.0 {
                continue;
            }
            *left = (*left - d).max(0.0);
            let w = &mut self.blows[b][i];
            *w = (w.0.wrapping_add(1), 0);
            if i == 3 && self.fountain[b] <= 0.0 {
                self.won = Some((side.min(1), now));
                self.flying.clear();
            }
        }
        // (what they carry against basic attacks helps against creeps too)
        did.hurt.into_iter().map(|(k, d)| (k, d * crate::draft_shop::Shop::through(self.shop.stats(k).def))).collect()
    }

    /// `side` gives up, or there is nobody left in it: the other one has won.
    pub fn give(&mut self, side: u8, why: &'static str, now: Instant) {
        if self.won.is_none() && self.bases {
            self.won = Some((1 - side.min(1), now));
            self.why = why;
            self.flying.clear();
        }
    }

    /// How many are still in each side of a match. One that is empty this long has lost: the others aren't kept in a battle against nobody.
    pub fn there(&mut self, n: [usize; 2], now: Instant) {
        self.manned = [self.manned[0] || n[0] > 0, self.manned[1] || n[1] > 0];
        let side = match n {
            [0, b] if b > 0 && self.manned[0] => 0,
            [a, 0] if a > 0 && self.manned[1] => 1,
            _ => {
                self.empty = None;
                return;
            }
        };
        let since = *self.empty.filter(|e| e.0 == side).get_or_insert((side, now));
        self.empty = Some(since);
        if now.saturating_duration_since(since.1) >= ALONE {
            self.give(side, "left", now);
        }
    }

    /// `by` has hurt `who`: remembered, for when they fall.
    pub fn hurt(&mut self, by: u32, who: u32, d: f64, now: Instant) {
        if self.won.is_some() {
            return;
        }
        self.counts.entry(by).or_default().dealt += d;
        let l = self.hurts.entry(who).or_default();
        l.retain(|x| x.0 != by && now.saturating_duration_since(x.1) < part());
        l.push((by, now));
    }
    /// Was somebody in it, the last time anybody was?
    pub fn had(&self, k: u32) -> bool {
        self.who.iter().any(|w| w.0 == k)
    }
    /// `by` has healed, slowed, pulled or held `who`, and what that does goes on for `secs`.
    pub fn aid(&mut self, by: u32, who: u32, secs: f64, now: Instant) {
        if self.won.is_some() || by == who {
            return;
        }
        let l = self.aids.entry(who).or_default();
        l.retain(|x| x.0 != by && x.1 > now);
        l.push((by, now + part() + Duration::from_secs_f64(secs.clamp(0.0, 600.0))));
    }
    /// `by` says something to its own side with one tap. False: too soon after their last.
    pub fn signal(&mut self, by: u32, side: u8, what: u8, at: (f64, f64), now: Instant) -> bool {
        let wait = Duration::from_secs_f64(tune::within("rule.signal", SIGNAL, 0.0, 600.0));
        if what >= SIGNALS || self.won.is_some() || self.signals.iter().any(|s| s.1 == by && now.saturating_duration_since(s.6) < wait) {
            return false;
        }
        self.last_signal = self.last_signal.wrapping_add(1);
        self.signals.push_back((self.last_signal, by, side, what, at.0, at.1, now));
        while self.signals.len() > 24 {
            self.signals.pop_front();
        }
        true
    }
    /// What a side is told of its signals: never the other side's.
    pub fn signals(&self, side: u8, now: Instant) -> Value {
        json!(self.signals.iter().filter(|s| s.2 == side && now.saturating_duration_since(s.6) < TOLD).map(|s| json!([s.0, s.1, s.3, s.4, s.5])).collect::<Vec<_>>())
    }
    /// How much more (%) each side gets for a kill, for being behind: by the levels of those who are in it.
    pub fn behind(&self) -> [f64; 2] {
        let of = |t: u8| {
            let l: Vec<f64> = self.who.iter().filter(|w| w.1 == t).map(|w| f64::from(self.levels.level(w.0))).collect();
            (!l.is_empty()).then(|| l.iter().sum::<f64>() / l.len() as f64)
        };
        let (Some(a), Some(b)) = (of(0), of(1)) else { return [0.0; 2] };
        let more = |gap: f64| {
            if !self.bases || gap <= 0.0 || gap + 1e-9 < tune::within("rule.behind", BEHIND, 0.0, 1000.0) {
                return 0.0;
            }
            (gap * tune::within("rule.behindmore", BEHIND_MORE, 0.0, 10_000.0)).min(tune::within("rule.behindmost", BEHIND_MOST, 0.0, 10_000.0))
        };
        [more(b - a), more(a - b)]
    }

    /// `who` has beaten `n` of those who aren't players (the practice enemy, or a titan by the last blow on it); `titans` of them are titans.
    pub fn beat(&mut self, who: &One, n: u32, titans: u32, now: Instant) {
        if self.won.is_some() {
            return;
        }
        for i in 0..n {
            if i < titans {
                self.levels.titan(who.k, now);
                self.shop.titan(who.k);
            } else {
                self.levels.other(who.k);
                self.shop.other(who.k);
            }
        }
        // (the owner, 14 Dec 2026: "titan kill is still being counted as a kill in the score ... They should not be counted") a titan gives its XP, and no kill to anybody
        let n = n.saturating_sub(titans);
        self.counts.entry(who.k).or_default().kills += n;
        self.score[usize::from(who.side.min(1))] += n;
    }

    fn fell(&mut self, who: &One, all: &[One], now: Instant) {
        // how good they were until now: what beating them is worth
        let was = self.counts.get(&who.k).copied().unwrap_or_default();
        let kda = f64::from(was.kills + was.assists) / f64::from(was.deaths.max(1));
        self.counts.entry(who.k).or_default().deaths += 1;
        let mut l = self.hurts.remove(&who.k).unwrap_or_default();
        // (somebody who struck them and has since come to their side has no part in it)
        let own = |k: u32| self.bases && all.iter().any(|o| o.k == k && o.side == who.side);
        l.retain(|x| now.saturating_duration_since(x.1) < part() && !own(x.0));
        let by = l.last().map(|x| x.0);
        if let Some(by) = by {
            let mut helped = l[..l.len() - 1].iter().map(|x| x.0).collect::<Vec<_>>();
            // whoever slowed, pulled or held the one who fell; and whoever healed the one who beat them
            let mate = |k: u32| self.bases && all.iter().any(|o| o.k == k && o.side != who.side);
            let aids = |k: u32| self.aids.get(&k).into_iter().flatten().filter(|x| x.1 > now).map(|x| x.0).collect::<Vec<_>>();
            for k in aids(who.k).into_iter().filter(|k| !own(*k)).chain(aids(by).into_iter().filter(|k| mate(*k))) {
                if k != by && k != who.k && !helped.contains(&k) {
                    helped.push(k);
                }
            }
            let side = all.iter().find(|o| o.k == by).map_or(1 - who.side.min(1), |o| o.side.min(1));
            let more = 1.0 + self.behind()[usize::from(side)] / 100.0;
            self.levels.kill(by, &helped, self.levels.level(who.k), kda, more);
            self.shop.kill(by, &helped, who.k, more);
            self.counts.entry(by).or_default().kills += 1;
            for k in &helped {
                self.counts.entry(*k).or_default().assists += 1;
            }
        } else {
            self.shop.fell(who.k);
        }
        // the other side's, if one of them had a part in it, or their base: a titan's alone is a death and nobody's kill
        let burnt = self.burnt.remove(&who.k).is_some_and(|t| now.saturating_duration_since(t) < part());
        if burnt || l.iter().any(|x| !all.iter().any(|o| o.k == x.0 && o.side == who.side)) {
            self.score[usize::from(1 - who.side.min(1))] += 1;
        }
    }

    /// A moment goes by, with everybody who is in the battle. Gives whom the bases' powers have just hit, and how hard.
    pub fn step(&mut self, all: &[One], casual: bool, now: Instant) -> Vec<(u32, f64)> {
        if casual && self.won.is_some_and(|w| now.saturating_duration_since(w.1) > AGAIN) {
            *self = War::new(self.round.wrapping_add(1), self.bases);
        }
        // the admins have just made them stronger or weaker: what is left of each goes with it
        let full = whole();
        if full != self.full {
            let k = [full[0] / self.full[0], full[1] / self.full[1]];
            self.stairs.iter_mut().flatten().for_each(|s| *s *= k[0]);
            self.fountain.iter_mut().for_each(|f| *f *= k[1]);
            self.full = full;
        }
        if self.won.is_none() {
            self.levels.step(all.iter().map(|o| o.k), now);
            self.shop.step(all.iter().map(|o| o.k), now);
            self.who = all.iter().map(|o| (o.k, o.side)).collect();
        }
        for o in all {
            let was = self.down.contains(&o.k);
            if !o.alive && !was {
                self.down.push(o.k);
                if self.won.is_none() {
                    self.fell(o, all, now);
                }
            } else if o.alive && was {
                self.down.retain(|k| *k != o.k);
            }
        }
        // (somebody who is away while they lie there, and comes back, hasn't fallen twice)
        let mut hit = Vec::new();
        if self.won.is_some() || !self.bases {
            return hit;
        }
        for b in 0..2 {
            let there = |k: u32| all.iter().any(|o| o.k == k && o.alive && usize::from(o.side) != b && (inside(b, o.x, o.y) || stair(b, o.x, o.y).is_some()));
            self.order[b].retain(|k| there(*k));
            for o in all {
                if !self.order[b].contains(&o.k) && there(o.k) {
                    self.order[b].push(o.k);
                }
            }
            match self.order[b].first() {
                None => self.ready[b] = None,
                Some(k) => {
                    let due = *self.ready[b].get_or_insert(now + Duration::from_millis(500));
                    if now >= due {
                        self.ready[b] = Some(now + every());
                        self.shot = self.shot.wrapping_add(1);
                        self.shots.push_back((self.shot, b as u8, *k));
                        while self.shots.len() > 6 {
                            self.shots.pop_front();
                        }
                        self.flying.push((b as u8, *k, now + FLIGHT));
                    }
                }
            }
        }
        let harm = blow(self.levels.secs(now));
        self.flying.retain(|f| {
            if now < f.2 {
                return true;
            }
            if all.iter().any(|o| o.k == f.1 && o.alive && o.side != f.0) {
                self.burnt.insert(f.1, now);
                hit.push((f.1, harm));
            }
            false
        });
        hit
    }

    /// What every page in the battle is told.
    pub fn told(&self) -> Value {
        let r = |v: f64| (v * 10.0).round() / 10.0;
        let aim: Vec<Option<u32>> = self.order.iter().map(|l| l.first().copied()).collect();
        json!({
            "st": self.stairs.map(|s| s.map(r)), "f": self.fountain.map(r), "full": self.full, "bl": self.blows, "shots": self.shots, "aim": aim,
            "won": self.won.map(|w| w.0), "why": self.why, "bases": self.bases, "round": self.round, "score": self.score, "more": self.behind()
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    /// On the map, this far from a base's middle at this angle.
    fn spot(b: usize, r: f64, a: f64) -> (f64, f64) {
        let (x, y, way) = AT[b];
        (x + way * r * a.to_radians().cos(), y - way * r * a.to_radians().sin())
    }
    fn one(k: u32, side: u8, at: (f64, f64)) -> One {
        One { k, side, x: at.0, y: at.1, alive: true }
    }

    /// The owner, 15 Dec 2026: "Only the last hit gets gold now, so Yuna earns nothing from a kill she made possible. I'd give helpers 40% extra, without taking any from the killer."
    #[test]
    fn whoever_helped_is_paid_too_and_a_side_behind_gets_more() {
        let t = Instant::now();
        let at = (28.0, 30.0);
        let mut all = vec![one(1, 0, at), one(2, 0, at), one(3, 0, at), one(4, 1, at), one(5, 1, at)];
        let mut w = War::new(0, true);
        w.step(&all, false, t);
        let gold = |w: &War, k: u32| w.shop.told([1, 2, 3, 4, 5].into_iter(), k)["g"].as_f64().unwrap();
        let first: Vec<f64> = (1..=5).map(|k| gold(&w, k)).collect();
        // 1 strikes, 2 pulls the enemy, 3 heals 1; and 5 heals the one who falls: no help to the others, nor is 4's slow on 1
        w.hurt(1, 4, 50.0, t);
        (w.aid(2, 4, 2.0, t), w.aid(3, 1, 5.0, t), w.aid(5, 4, 5.0, t), w.aid(4, 1, 0.0, t));
        all[3].alive = false;
        w.step(&all, false, t + Duration::from_secs(4));
        let got: Vec<f64> = (1..=5).map(|k| gold(&w, k) - first[k as usize - 1]).map(|g| (g / 20.0).floor() * 20.0).collect();
        assert_eq!(got, [200.0, 80.0, 80.0, 0.0, 0.0]);
        assert_eq!([1, 2, 3, 4, 5].map(|k| w.counts.get(&k).map_or((0, 0, 0), |c| (c.kills, c.deaths, c.assists))), [(1, 0, 0), (0, 0, 1), (0, 0, 1), (0, 1, 0), (0, 0, 0)]);
        // nobody is far behind yet; with a titan for each of the first side the other one is, and its kills give more
        assert_eq!(War::new(0, true).behind(), [0.0, 0.0]);
        for k in [1, 2, 3, 1, 2, 3] {
            w.levels.titan(k, t);
        }
        let more = w.behind();
        assert!(more[0] == 0.0 && more[1] >= 20.0 && more[1] <= BEHIND_MOST, "{more:?}");
        let was = gold(&w, 5);
        w.hurt(5, 2, 10.0, t + Duration::from_secs(5));
        all[1].alive = false;
        w.step(&all, false, t + Duration::from_secs(5));
        let got = gold(&w, 5) - was;
        assert!((got - 200.0 * (1.0 + more[1] / 100.0)).abs() < 3.0, "{got}");
        // help that is long past counts for nothing
        let mut w = War::new(0, true);
        let mut all = vec![one(1, 0, at), one(2, 0, at), one(4, 1, at)];
        w.step(&all, false, t);
        w.aid(2, 4, 0.0, t);
        w.hurt(1, 4, 9.0, t + Duration::from_secs(9));
        all[2].alive = false;
        w.step(&all, false, t + Duration::from_secs(9));
        assert_eq!((w.counts[&1].kills, w.counts.get(&2).map_or(0, |c| c.assists)), (1, 0));
    }

    #[test]
    fn stairs_first_then_the_fountain_and_nothing_heals() {
        let t = Instant::now();
        let mut w = War::new(0, true);
        let out = one(1, 0, spot(1, 18.0, 239.0));
        for _ in 0..19 {
            w.strike(&out, 0, 50.0, t);
        }
        assert_eq!(w.stairs[1], [50.0, STAIR, STAIR]);
        w.step(std::slice::from_ref(&out), false, t + Duration::from_secs(60));
        assert_eq!(w.stairs[1][0], 50.0);
        // from outside the fountain can't be hurt; from the floor it can
        w.strike(&out, 3, 50.0, t);
        assert_eq!(w.fountain, [FOUNTAIN; 2]);
        let within = one(1, 0, spot(1, 8.0, 270.0));
        for _ in 0..40 {
            assert!(w.won.is_none());
            w.strike(&within, 3, 50.0, t);
        }
        assert_eq!((w.fountain, w.won.map(|x| x.0)), ([FOUNTAIN, 0.0], Some(0)));
        // over: nothing more is hurt
        w.strike(&one(2, 1, spot(0, 18.0, 243.0)), 1, 50.0, t);
        assert_eq!(w.stairs[0], [STAIR; 3]);
        // a custom match stays won; the casual one begins again
        w.step(&[], false, t + Duration::from_secs(99));
        assert!(w.won.is_some());
        w.step(&[], true, t + Duration::from_secs(99));
        assert!(w.won.is_none() && w.round == 1 && w.fountain == [FOUNTAIN; 2]);
    }

    #[test]
    fn the_power_goes_for_whoever_came_first() {
        let t = Instant::now();
        let at = |ms: u64| t + Duration::from_millis(ms);
        let mut w = War::new(0, true);
        let (mut a, b, own) = (one(1, 0, spot(1, 15.0, 239.0)), one(2, 0, spot(1, 9.0, 270.0)), one(3, 1, spot(1, 8.0, 250.0)));
        w.step(&[a.clone(), own.clone()], false, t);
        w.step(&[b.clone(), a.clone(), own.clone()], false, at(400));
        assert_eq!(w.order[1], [1, 2]);
        assert!(w.step(&[b.clone(), a.clone(), own.clone()], false, at(600)).is_empty());
        assert_eq!(w.step(&[b.clone(), a.clone(), own.clone()], false, at(1200)), [(1, BLOW)]);
        // out of the base: the next one's turn; and back again, at the end of the line
        (a.x, a.y) = spot(1, 25.0, 239.0);
        w.step(&[b.clone(), a.clone(), own.clone()], false, at(1300));
        (a.x, a.y) = spot(1, 15.0, 239.0);
        w.step(&[b.clone(), a.clone(), own.clone()], false, at(1400));
        assert_eq!(w.order[1], [2, 1]);
        w.step(&[b.clone(), a.clone(), own.clone()], false, at(2500));
        assert_eq!(w.step(&[b, a, own], false, at(3100)), [(2, BLOW)]);
        assert!(w.order[0].is_empty());
        // by the base but not on a stair isn't in it
        assert!(stair(1, spot(1, 15.0, 270.0).0, spot(1, 15.0, 270.0).1).is_none() && stair(1, spot(1, 15.0, 2.0).0, spot(1, 15.0, 2.0).1) == Some(2));
    }

    #[test]
    fn kills_deaths_and_assists() {
        let t = Instant::now();
        let mut w = War::new(0, true);
        let mut v = one(3, 1, (0.0, 0.0));
        let (a, b) = (one(1, 0, (0.0, 0.0)), one(2, 0, (0.0, 0.0)));
        w.hurt(1, 3, 5.0, t);
        w.hurt(2, 3, 5.0, t);
        w.hurt(1, 3, 5.0, t);
        v.alive = false;
        for _ in 0..3 {
            w.step(&[a.clone(), b.clone(), v.clone()], false, t);
        }
        let c = |w: &War, k: u32| w.counts.get(&k).map_or((0, 0, 0), |c| (c.kills, c.deaths, c.assists));
        assert_eq!((c(&w, 1), c(&w, 2), c(&w, 3), w.score), ((1, 0, 0), (0, 0, 1), (0, 1, 0), [1, 0]));
        // long after the last blow nobody had a part in it: a death, and no kill for the other side (the owner, 14 Dec 2026)
        v.alive = true;
        w.step(std::slice::from_ref(&v), false, t);
        w.hurt(2, 3, 5.0, t);
        v.alive = false;
        w.step(&[a.clone(), b, v.clone()], false, t + Duration::from_secs(30));
        assert_eq!((c(&w, 2).0, c(&w, 3).1, w.score), (0, 2, [1, 0]));
        // whoever struck them and then came to their side: nobody's kill
        let (u, a) = (t + Duration::from_secs(40), One { side: 1, ..a });
        v.alive = true;
        w.step(&[a.clone(), v.clone()], false, u);
        w.hurt(1, 3, 5.0, u);
        v.alive = false;
        w.step(&[a, v], false, u);
        assert_eq!((c(&w, 1), c(&w, 3).1, w.score), ((1, 0, 0), 3, [1, 0]));
    }

    #[test]
    fn a_beaten_titan_is_nobodys_kill() {
        let t = Instant::now();
        let mut w = War::new(0, true);
        w.beat(&one(1, 0, (28.0, 30.0)), 1, 1, t);
        assert_eq!((w.counts[&1].kills, w.score), (0, [0, 0]));
        // the practice enemy still is one
        w.beat(&one(1, 0, (28.0, 30.0)), 2, 1, t);
        assert_eq!((w.counts[&1].kills, w.score), (1, [1, 0]));
    }

    #[test]
    fn a_titans_alone_is_a_death_and_nobodys_kill() {
        let t = Instant::now();
        let all = |alive: bool| [one(1, 0, (28.0, 30.0)), One { alive, ..one(2, 1, (28.0, 28.0)) }];
        let mut w = War::new(0, true);
        // nobody but a titan
        w.step(&all(false), false, t);
        assert_eq!((w.counts[&2].deaths, w.score), (1, [0, 0]));
        // an enemy's blow six seconds before: too long ago; four seconds before: theirs
        for (n, (ago, score, kills)) in [(6, 0, 0), (4, 1, 1)].into_iter().enumerate() {
            let t = t + Duration::from_secs(20 * (n as u64 + 1));
            w.step(&all(true), false, t);
            w.hurt(1, 2, 5.0, t);
            w.step(&all(false), false, t + Duration::from_secs(ago));
            assert_eq!((w.counts[&2].deaths, w.score, w.counts[&1].kills), (2 + n as u32, [score, 0], kills));
        }
    }
}
