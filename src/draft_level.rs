//! Levels in a battle (the owner, 13 Dec 2026): "Level determines by the xp. Killing an enemy gives xp scaling depends on the
//! killed enemy current kda. Titans give huge xp at the start when killed and raised after 10 mins ... Level 1 all stats is -3.
//! All attacks are available. Level 2 - automatic once after 5 mins. +1 on all stats. If already level 2 before 5 mins - level
//! would automatically turn to level 3. Level 3 - automatic once after 10 mins - previous leveling rule applies ... No max level".
//!
//! The server keeps them, one for everybody in a battle, for as long as that battle's war (src/draft_war.rs) lasts. What a level
//! does to the stats is the page's: static/draft-level.js.

use crate::draft_tune::{get, within};
use serde_json::{json, Value};
use std::collections::{HashMap, VecDeque};
use std::time::{Duration, Instant};

/// One level is everybody's after every five minutes in the battle.
pub const MARK: Duration = Duration::from_secs(300);
/// What a kill gives, when whoever fell had done nothing yet; how much more of it for every point of their KDA, and the most that counts.
const KILL: f64 = 100.0;
/// More of it for every level of theirs after the first.
const KILL_LEVEL: f64 = 15.0;
const KDA: f64 = 0.25;
const KDA_MOST: f64 = 12.0;
/// How much of a kill whoever helped gets.
const HELP: f64 = 0.4;
/// A titan, and from when on it gives more.
const TITAN: f64 = 300.0;
const TITAN_LATE: f64 = 600.0;
const LATE: Duration = Duration::from_secs(600);

/// How much it takes from this level to the next.
pub fn need(level: u32) -> f64 {
    within("rule.need", 100.0, 1.0, 1e6) + within("rule.needmore", 50.0, 0.0, 1e6) * f64::from(level.saturating_sub(1))
}

struct Lv {
    level: u32,
    into: f64,
    since: Instant,
    marks: u32,
    /// The last things that gave something: their number, what (0 a kill, 1 help, 2 a titan, 3 the five minutes, 4 somebody who isn't a player, 5 a creep), how much.
    gains: VecDeque<(u32, u8, u32)>,
}

#[derive(Default)]
pub struct Levels {
    of: HashMap<u32, Lv>,
    began: Option<Instant>,
    /// The same number for everybody in the battle, another one for each battle: where its titans live goes by it.
    seed: u32,
    last: u32,
}

impl Levels {
    fn gain(&mut self, k: u32, xp: f64, why: u8) {
        self.last = self.last.wrapping_add(1);
        let id = self.last;
        let Some(l) = self.of.get_mut(&k) else { return };
        l.into += xp;
        while l.into >= need(l.level) {
            l.into -= need(l.level);
            l.level += 1;
        }
        l.gains.push_back((id, why, xp.round() as u32));
        while l.gains.len() > 5 {
            l.gains.pop_front();
        }
    }

    /// Time goes by for whoever is there: every five minutes a level, whichever they have by then.
    pub fn step(&mut self, there: impl Iterator<Item = u32>, now: Instant) {
        if self.began.is_none() {
            self.began = Some(now);
            self.seed = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map_or(1, |d| d.subsec_nanos() ^ d.as_secs() as u32) % 1_000_000 + 1;
        }
        for k in there {
            let l = self.of.entry(k).or_insert_with(|| Lv { level: 1, into: 0.0, since: now, marks: 0, gains: VecDeque::new() });
            let due = (now.saturating_duration_since(l.since).as_secs_f64() / (within("rule.mark", MARK.as_secs_f64() / 60.0, 0.5, 600.0) * 60.0)) as u32;
            if l.marks < due {
                l.marks += 1;
                let xp = need(l.level);
                self.gain(k, xp, 3);
            }
        }
    }

    /// Somebody has fallen, who had this KDA: the one who beat them, and whoever helped. `more`: as many times as much, for a side that is behind (src/draft_war.rs).
    pub fn kill(&mut self, by: u32, helped: &[u32], level: u32, kda: f64, more: f64) {
        let xp = (get("rule.kill", KILL) + get("rule.killlevel", KILL_LEVEL) * f64::from(level.saturating_sub(1))) * (1.0 + within("rule.killkda", KDA * 100.0, 0.0, 10_000.0) / 100.0 * kda.clamp(0.0, KDA_MOST)) * more;
        self.gain(by, xp, 0);
        for h in helped {
            self.gain(*h, xp * get("rule.help", HELP * 100.0) / 100.0, 1);
        }
    }

    /// Somebody who isn't a player (the practice enemy).
    pub fn other(&mut self, by: u32) {
        self.gain(by, get("rule.kill", KILL), 4);
    }

    /// A creep (src/draft_creep.rs says how much).
    pub fn creep(&mut self, by: u32, xp: f64) {
        self.gain(by, xp, 5);
    }

    /// A titan: a great deal from the start, twice that from ten minutes on.
    pub fn titan(&mut self, by: u32, now: Instant) {
        let late = self.began.is_some_and(|b| now.saturating_duration_since(b) >= Duration::from_secs_f64(within("rule.late", LATE.as_secs_f64() / 60.0, 0.0, 600.0) * 60.0));
        self.gain(by, if late { get("rule.titanlate", TITAN_LATE) } else { get("rule.titan", TITAN) }, 2);
    }

    /// How many seconds the battle has gone on.
    pub fn secs(&self, now: Instant) -> u64 {
        self.began.map_or(0, |b| now.saturating_duration_since(b).as_secs())
    }

    pub fn level(&self, k: u32) -> u32 {
        self.of.get(&k).map_or(1, |l| l.level)
    }

    /// For the page of `me`: everybody's level (who, level, how far into it, how much it takes), and what has given this player something lately.
    /// `now`: and how many seconds the battle has gone on, and its number: the titans grow, come back and live by them (static/draft-titans.js).
    pub fn told(&self, there: impl Iterator<Item = u32>, me: u32, now: Instant) -> Value {
        let all: Vec<Value> = there.filter_map(|k| self.of.get(&k).map(|l| json!([k, l.level, l.into.round(), need(l.level)]))).collect();
        json!({ "t": self.secs(now), "seed": self.seed, "all": all, "gains": self.of.get(&me).map(|l| l.gains.clone()).unwrap_or_default() })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn at(l: &mut Levels, t: Instant, secs: u64) {
        l.step([1, 2].into_iter(), t + Duration::from_secs(secs));
    }

    #[test]
    fn a_level_comes_every_five_minutes_on_top_of_what_was_earned() {
        let (mut l, t) = (Levels::default(), Instant::now());
        at(&mut l, t, 0);
        assert_eq!((l.level(1), l.level(2)), (1, 1));
        at(&mut l, t, 299);
        assert_eq!(l.level(1), 1);
        // Ana is level 2 before the five minutes are over: they make her level 3, and Ben level 2
        l.kill(1, &[], 1, 1.0, 1.0);
        assert_eq!(l.level(1), 2);
        at(&mut l, t, 300);
        assert_eq!((l.level(1), l.level(2)), (3, 2));
        at(&mut l, t, 301);
        assert_eq!((l.level(1), l.level(2)), (3, 2), "once");
        at(&mut l, t, 600);
        assert_eq!((l.level(1), l.level(2)), (4, 3));
        // what they had on the way to the next one stays
        assert_eq!(l.told([1].into_iter(), 1, t)["all"][0], json!([1, 4, 25.0, 250.0]));
        // and so on, as long as it lasts
        for m in 3..=40u64 {
            at(&mut l, t, 300 * m);
        }
        assert_eq!(l.level(2), 41);
        let j = l.told([1].into_iter(), 1, t + Duration::from_secs(12000));
        assert!(j["t"].as_u64() == Some(12000) && j["seed"].as_u64().is_some_and(|s| s > 0));
    }

    #[test]
    fn a_kill_is_worth_more_the_better_they_were() {
        let (mut l, t) = (Levels::default(), Instant::now());
        at(&mut l, t, 0);
        l.kill(1, &[2], 1, 0.0, 1.0);
        let g = l.told([1, 2].into_iter(), 2, t);
        assert_eq!((g["all"][0][2].as_f64(), g["all"][1][2].as_f64(), g["gains"][0][1].as_u64()), (Some(0.0), Some(40.0), Some(1)), "whoever helped gets some of it");
        l.kill(2, &[], 3, 4.0, 1.0);
        assert_eq!(l.told([2].into_iter(), 2, t)["gains"][1][2].as_u64(), Some(260));
        let (a, mut b) = (l.level(2), Levels::default());
        assert_eq!(a, 3);
        b.kill(9, &[], 1, 1.0, 1.0);
        assert_eq!(b.level(9), 1, "nobody who isn't there");
    }

    #[test]
    fn a_titan_gives_a_great_deal_and_more_after_ten_minutes() {
        let (mut l, t) = (Levels::default(), Instant::now());
        at(&mut l, t, 0);
        l.titan(1, t + Duration::from_secs(30));
        assert_eq!(l.level(1), 3, "300: from 1 to 3 at once");
        l.titan(2, t + LATE);
        assert_eq!((l.level(2), l.told([2].into_iter(), 2, t)["gains"][0][2].as_u64()), (4, Some(600)));
    }
}
