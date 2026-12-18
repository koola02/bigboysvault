//! Levels in a battle (the owner, 13 Dec 2026): "Level determines by the xp. Killing an enemy gives xp scaling depends on the
//! killed enemy current kda. Titans give huge xp at the start when killed and raised after 10 mins ... Level 1 all stats is -3.
//! All attacks are available. Level 2 - automatic once after 5 mins. +1 on all stats. If already level 2 before 5 mins - level
//! would automatically turn to level 3. Level 3 - automatic once after 10 mins - previous leveling rule applies ... No max level".
//!
//! (the owner, 15 Dec 2026) "Attacks upgrade do not unlock based on the match clock, they unlock strictly through your Hero Level (earned by gaining EXP from minions, jungle creeps, kills/assists, and objectives), which
//! caps at Level 15. Each hero has 15 total attack points (1 point per hero level) distributed across three active abilities ... level 1 - only 2nd skill is automatically available. Super locked. Level 2 - can upgrade 2nd
//! skill. Level 3 - player can choose to upgrade 2nd or unlock super. Level 4 - choose attack to upgrade". So the five minutes give no level any more (the admins can have them back).
//!
//! (the owner, 19 Dec 2026) "during level ups there should be no need to level up basic attack obviously, it grows automatically (do this perfectly and balanced) while leveling up because only skills are supposed to have manual
//! levelling": the basic attack's six upgrades come half by half, one half with every level from the fourth on; the points are the two skills' alone, nine of them: one at the start (the second attack), at level 2 and at every odd
//! level after it. Both together are exactly as many as before at every odd level, and half a one fewer at the even ones after the second.
//!
//! The server keeps them, one for everybody in a battle, for as long as that battle's war (src/draft_war.rs) lasts. What a level
//! does to the stats is the page's: static/draft-level.js.

use crate::draft_tune::{get, within};
use serde_json::{json, Value};
use std::collections::{HashMap, VecDeque};
use std::time::{Duration, Instant};

/// Minutes after which everybody has a level for nothing: 0, never.
const MARK: f64 = 0.0;
/// The highest level; how often each attack can be upgraded: the basic one (by itself, `basic_at`), the second (its first is had from the start), the super (its first unlocks it). Together they are as many as there are levels.
pub const MOST: u32 = 15;
pub const RANKS: [u8; 3] = [6, 6, 3];
pub type Ranks = [f64; 3];
/// From which level the super can be had, and how many levels lie between that and each further one of the super's.
const SUPER_AT: f64 = 3.0;
const SUPER_MORE: f64 = 4.0;
/// XP for level 2, and how much more for each next one (measured in battles of AI players: the super at 3 to 6 minutes for nearly everybody, the fifteenth level after 15 to 18 for the best).
const NEED: f64 = 80.0;
const NEED_MORE: f64 = 50.0;
/// A tower down: everybody on the side that felled it.
const TOWER: f64 = 100.0;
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
    within("rule.need", NEED, 1.0, 1e6) + within("rule.needmore", NEED_MORE, 0.0, 1e6) * f64::from(level.saturating_sub(1))
}

pub fn most() -> u32 {
    within("rule.levelmost", f64::from(MOST), 1.0, 100.0) as u32
}

/// How far the basic attack has grown by itself at this level, in its upgrades: half of one with every level from the fourth on (when it could first be upgraded by hand), all six at the fifteenth.
pub fn basic_at(level: u32) -> f64 {
    f64::from(RANKS[0]) * f64::from(level.clamp(BASIC_FROM, MOST) - BASIC_FROM) / f64::from(MOST - BASIC_FROM)
}
/// Up to this level the points are the skills' alone, as they were.
const BASIC_FROM: u32 = 3;
/// How many points there have been for the two skills by this level: the one that is the second attack itself, one at level 2, one at every odd level.
pub fn points(level: u32) -> u32 {
    1 + u32::from(level >= 2) + level.saturating_sub(1) / 2
}

struct Lv {
    level: u32,
    /// How often the second attack and the super have been upgraded.
    ranks: [u8; 2],
    into: f64,
    since: Instant,
    marks: u32,
    /// The last things that gave something: their number, what (0 a kill, 1 help, 2 a titan, 3 the minutes, 4 somebody who isn't a player, 5 a creep, 6 a tower, 7 the Ape Titan), how much.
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
        if l.level >= most() {
            return;
        }
        l.into += xp;
        while l.level < most() && l.into >= need(l.level) {
            l.into -= need(l.level);
            l.level += 1;
        }
        if l.level >= most() {
            l.into = 0.0;
        }
        l.gains.push_back((id, why, xp.round() as u32));
        while l.gains.len() > 5 {
            l.gains.pop_front();
        }
    }

    /// Time goes by for whoever is there. (Where the admins say so, every so many minutes a level, whichever they have by then.)
    pub fn step(&mut self, there: impl Iterator<Item = u32>, now: Instant) {
        if self.began.is_none() {
            self.began = Some(now);
            self.seed = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map_or(1, |d| d.subsec_nanos() ^ d.as_secs() as u32) % 1_000_000 + 1;
        }
        for k in there {
            let l = self.of.entry(k).or_insert_with(|| Lv { level: 1, ranks: [1, u8::from(within("rule.superopen", 0.0, 0.0, 1.0) >= 0.5)], into: 0.0, since: now, marks: 0, gains: VecDeque::new() });
            let mark = within("rule.mark", MARK, 0.0, 600.0) * 60.0;
            let due = if mark < 1.0 { l.marks } else { (now.saturating_duration_since(l.since).as_secs_f64() / mark) as u32 };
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
    /// The same for everybody who stands near as it falls, whoever struck it last, as its gold is (src/draft_shop.rs): two of them have 30% more between them than one, and so on, as in League of Legends and Mobile Legends.
    pub fn creep_near(&mut self, near: &[u32], xp: f64) {
        let n = near.len().max(1) as f64;
        let each = xp * (1.0 + within("rule.nearmore", 30.0, 0.0, 100.0) / 100.0 * (n - 1.0)) / n;
        for k in near {
            self.creep(*k, each);
        }
    }

    /// A titan: a great deal from the start, twice that from ten minutes on.
    pub fn titan(&mut self, by: u32, now: Instant) {
        self.titan_part(by, 1.0, now);
    }
    /// A part of it: for those of that side who stood near (src/draft_war.rs `beat`).
    pub fn titan_part(&mut self, k: u32, part: f64, now: Instant) {
        let late = self.began.is_some_and(|b| now.saturating_duration_since(b) >= Duration::from_secs_f64(within("rule.late", LATE.as_secs_f64() / 60.0, 0.0, 600.0) * 60.0));
        self.gain(k, part * if late { get("rule.titanlate", TITAN_LATE) } else { get("rule.titan", TITAN) }, 2);
    }

    /// The Ape Titan (src/draft_ape.rs): for everybody on the side that won him; more for a side that is behind.
    pub fn ape(&mut self, side: impl Iterator<Item = u32>, more: f64) {
        for k in side {
            self.gain(k, get("ape.xp", crate::draft_ape::XP) * more, 7);
        }
    }

    /// (for tests: the battle has gone on so much longer already)
    #[cfg(test)]
    pub fn older(&mut self, secs: u64) {
        self.began = self.began.map(|b| b - Duration::from_secs(secs));
    }
    /// A tower is down: for everybody on the side that felled it.
    pub fn tower(&mut self, side: impl Iterator<Item = u32>) {
        for k in side {
            self.gain(k, get("rule.tower", TOWER), 6);
        }
    }

    /// Can this attack (1 second, 2 super) be upgraded now? (0, the basic one: never by hand)
    fn may(l: &Lv, i: usize) -> bool {
        let spent: u32 = l.ranks.iter().map(|r| u32::from(*r)).sum();
        let at = match i {
            1 => 1.0,
            2 => within("rule.superat", SUPER_AT, 1.0, 100.0) + within("rule.supermore", SUPER_MORE, 0.0, 100.0) * f64::from(l.ranks[1]),
            _ => return false,
        };
        spent < points(l.level) && l.ranks[i - 1] < RANKS[i] && f64::from(l.level) >= at
    }
    /// A point of theirs for one of their skills, which is to be at `to` then: asked twice, it is done once.
    pub fn raise(&mut self, k: u32, i: usize, to: u8) {
        if let Some(l) = self.of.get_mut(&k).filter(|l| (1..3).contains(&i) && l.ranks[i - 1] + 1 == to && Self::may(l, i)) {
            l.ranks[i - 1] = to;
        }
    }
    /// An AI player spends its own: the super whenever it can, then its second attack.
    pub fn choose(&mut self, k: u32) {
        if let Some(l) = self.of.get_mut(&k) {
            while let Some(i) = [2, 1].into_iter().find(|i| Self::may(l, *i)) {
                l.ranks[i - 1] += 1;
            }
        }
    }
    /// How often each attack of theirs has been upgraded: the basic one by itself (a part of an upgrade counts as that part), the second, the super.
    pub fn ranks(&self) -> HashMap<u32, Ranks> {
        self.of.iter().map(|(k, l)| (*k, [basic_at(l.level), f64::from(l.ranks[0]), f64::from(l.ranks[1])])).collect()
    }

    /// How many seconds the battle has gone on.
    pub fn secs(&self, now: Instant) -> u64 {
        self.began.map_or(0, |b| now.saturating_duration_since(b).as_secs())
    }

    pub fn level(&self, k: u32) -> u32 {
        self.of.get(&k).map_or(1, |l| l.level)
    }

    /// For the page of `me`: everybody's level (who, level, how far into it, how much it takes: 0 at the highest, and how often each attack has been upgraded), and what has given this player something lately.
    /// `now`: and how many seconds the battle has gone on, and its number: the titans grow, come back and live by them (static/draft-titans.js).
    pub fn told(&self, there: impl Iterator<Item = u32>, me: u32, now: Instant) -> Value {
        let all: Vec<Value> = there.filter_map(|k| self.of.get(&k).map(|l| json!([k, l.level, l.into.round(), if l.level >= most() { 0.0 } else { need(l.level) }, (basic_at(l.level) * 1000.0).round() / 1000.0, l.ranks[0], l.ranks[1]]))).collect();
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
    fn a_level_comes_from_xp_alone_and_there_are_fifteen() {
        let (mut l, t) = (Levels::default(), Instant::now());
        at(&mut l, t, 0);
        assert_eq!((l.level(1), l.level(2)), (1, 1));
        for m in 1..=40u64 {
            at(&mut l, t, 300 * m);
        }
        assert_eq!(l.level(1), 1, "the clock gives nobody anything");
        l.creep(1, 79.0);
        assert_eq!(l.level(1), 1);
        l.creep(1, 11.0);
        assert_eq!(l.told([1].into_iter(), 1, t)["all"][0], json!([1, 2, 10.0, 130.0, 0.0, 1, 0]), "what is over counts for the next one");
        // all of it: 5670 to the fifteenth, and no further
        assert_eq!((1..MOST).map(need).sum::<f64>(), 5670.0);
        l.creep(1, 5579.0);
        assert_eq!(l.level(1), 14);
        l.creep(1, 1.0);
        assert_eq!(l.level(1), 15);
        l.creep(1, 5000.0);
        assert_eq!(l.told([1].into_iter(), 1, t)["all"][0], json!([1, 15, 0.0, 0.0, 6.0, 1, 0]));
        let j = l.told([1].into_iter(), 1, t + Duration::from_secs(12000));
        assert!(j["t"].as_u64() == Some(12000) && j["seed"].as_u64().is_some_and(|s| s > 0));
    }

    #[test]
    fn the_basic_attack_grows_by_itself_and_the_points_are_the_skills() {
        let (mut l, t) = (Levels::default(), Instant::now());
        at(&mut l, t, 0);
        let to = |l: &mut Levels, level: u32| while l.level(1) < level {
            l.creep(1, 10.0);
        };
        let can = |l: &Levels| [0, 1, 2].map(|i| Levels::may(&l.of[&1], i));
        let skills = |l: &Levels| (l.ranks()[&1][1], l.ranks()[&1][2]);
        // level 1: the second attack is there, the super isn't, and there is nothing to spend
        assert_eq!((l.ranks()[&1], can(&l)), ([0.0, 1.0, 0.0], [false; 3]));
        l.raise(1, 1, 2);
        assert_eq!(skills(&l), (1.0, 0.0));
        // 2: the second only. 3: that or the super. 4: nothing new but a stronger basic attack. 5: the second (the super again at 7)
        to(&mut l, 2);
        assert_eq!(can(&l), [false, true, false]);
        l.raise(1, 0, 1);
        l.raise(1, 2, 1);
        l.raise(1, 1, 2);
        l.raise(1, 1, 2);
        assert_eq!((skills(&l), can(&l)), ((2.0, 0.0), [false; 3]), "asked twice, done once; the basic one and a locked super not at all");
        to(&mut l, 3);
        assert_eq!(can(&l), [false, true, true]);
        l.raise(1, 2, 1);
        to(&mut l, 4);
        assert_eq!((skills(&l), can(&l)), ((2.0, 1.0), [false; 3]));
        // what isn't spent is kept
        to(&mut l, 7);
        assert_eq!(can(&l), [false, true, true]);
        // an AI player spends what it has at once; at the end everybody has everything
        l.choose(1);
        assert_eq!(skills(&l), (3.0, 2.0));
        to(&mut l, 15);
        l.choose(1);
        assert_eq!((l.ranks()[&1], can(&l)), (RANKS.map(f64::from), [false; 3]));
        // as much as before (one for each level) at the odd levels, half of one less at the even ones from the fourth on, and all of it at the fifteenth
        for level in 1..=MOST {
            let all = basic_at(level) + f64::from(points(level));
            assert_eq!(all, f64::from(level) - if level > 2 && level % 2 == 0 { 0.5 } else { 0.0 }, "{level}");
            assert!(level < 4 || basic_at(level) > basic_at(level - 1));
        }
        assert_eq!((points(MOST), RANKS[1] + RANKS[2], basic_at(MOST), basic_at(40)), (9, 9, 6.0, 6.0));
    }

    #[test]
    fn a_kill_is_worth_more_the_better_they_were() {
        let (mut l, t) = (Levels::default(), Instant::now());
        at(&mut l, t, 0);
        l.kill(1, &[2], 1, 0.0, 1.0);
        let g = l.told([1, 2].into_iter(), 2, t);
        assert_eq!((g["all"][0][2].as_f64(), g["all"][1][2].as_f64(), g["gains"][0][1].as_u64()), (Some(20.0), Some(40.0), Some(1)), "whoever helped gets some of it");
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
