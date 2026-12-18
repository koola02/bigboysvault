//! Gold, the shop and the battle spells (the owner, 14 Dec 2026: "gold being earned on moba games, to buy items", "different type of
//! boots, attack item, magic item, defense items, mana item, with combination of each other", "battle spells").
//!
//! As in League of Legends, Dota 2 and Mobile Legends: gold comes by itself all the time, and more of it for creeps, players, titans and
//! shields, all of it whoever's blow was the last (the owner, 15 Dec 2026: "last hit only get the gold coins", and "shadow characters also
//! give small gold coins if killed before vanish"); but a creep's (the owner, later the same day) is shared evenly by everybody of that
//! side who stands near it, all of it if one of them struck last, 60% if one of their creeps did (80% until 18 Dec 2026, "Mechanics: 11"); whoever is on a streak is worth more, whoever keeps falling less; an item is an
//! upgrade of smaller ones, and takes off what those in the bag cost. The shop is open anywhere, as Mobile Legends' is. The server keeps the gold and the
//! bags and works out every blow with them, for people and AI players alike; what is sold is in static/draft-items.js, one list for both.

use crate::draft_kits::{self as kits, BASIC};
use crate::draft_tune::{get, within};
use serde::Deserialize;
use serde_json::{json, Value};
use std::collections::{HashMap, VecDeque};
use std::sync::{LazyLock, RwLock};
use std::time::{Duration, Instant};

pub const SLOTS: usize = 6;
const START: f64 = 300.0;
const EACH_SECOND: f64 = 1.0;
const KILL: f64 = 200.0;
/// So much more for every kill since their last fall, so much less for every fall in a row.
const STREAK: f64 = 40.0;
/// Whoever helped gets this much of it (%), each of them, on top.
const HELP: f64 = 40.0;
const LEAST: f64 = 100.0;
const HIGHEST: f64 = 500.0;
const TITAN: f64 = 300.0;
/// One of Emisari's shadows, beaten before it goes by itself.
const SHADOW: f64 = 30.0;
const SHIELD: f64 = 150.0;
/// The three kinds of creep, in the first wave; and so much more with each wave (%).
const CREEP: [f64; 3] = [35.0, 45.0, 90.0];
const CREEP_MORE: f64 = 15.0;
/// How near to a falling creep one must stand for a share of its gold, in metres, and how much of it there is when a creep strikes last.
const NEAR: f64 = 14.0;
const NOT_LAST: f64 = 60.0;
/// Whoever of a side stands this near to a titan as it falls (metres) gets this much (%) of what its last blow gets (the owner, 18 Dec 2026: "Mechanics: 4").
const TITAN_NEAR: f64 = 25.0;
const TITAN_SHARE: f64 = 70.0;
/// For everybody of a side that is far behind, as it takes a tower or a titan ("Mechanics: 13").
const COMEBACK: f64 = 100.0;
/// From this worth on, what beating somebody gives is shown over them ("Mechanics: 1").
const SHOWN: f64 = 300.0;
/// How long a buy can be taken back ("Shop: 6").
const UNDO: f64 = 10.0;
pub fn titan_near() -> f64 {
    within("gold.titannear", TITAN_NEAR, 0.0, 400.0) / 1.36
}
pub fn titan_share() -> f64 {
    within("gold.titanshare", TITAN_SHARE, 0.0, 1000.0) / 100.0
}
/// The same in map squares, as everybody's places are.
pub fn near() -> f64 {
    within("gold.near", NEAR, 0.0, 400.0) / 1.36
}
const BACK: f64 = 60.0;

#[derive(Deserialize, Clone, Copy, Default, Debug, PartialEq)]
#[serde(default)]
pub struct Stats {
    pub atk: f64,
    pub mag: f64,
    pub spd: f64,
    pub def: f64,
    pub mdef: f64,
    pub hp: f64,
    #[serde(rename = "move")]
    pub go: f64,
    pub mana: f64,
    pub regen: f64,
    pub cd: f64,
    pub steal: f64,
    pub crit: f64,
    pub vamp: f64,
}
#[derive(Deserialize)]
struct Item {
    id: String,
    tier: u8,
    kind: String,
    cost: f64,
    from: Vec<String>,
    stats: Stats,
    #[serde(default)]
    fx: HashMap<String, f64>,
    #[serde(default)]
    group: String,
}
#[derive(Deserialize)]
struct Spell {
    id: String,
    wait: f64,
    secs: f64,
    power: f64,
    #[serde(default)]
    fx: HashMap<String, f64>,
}
#[derive(Deserialize)]
struct Data {
    items: Vec<Item>,
    spells: Vec<Spell>,
    best: HashMap<String, Vec<String>>,
}
static DATA: LazyLock<Data> = LazyLock::new(|| {
    let t = include_str!("../static/draft-items.js");
    let t = t.split_once("/*{*/").and_then(|x| x.1.split_once("/*}*/")).map_or("", |x| x.0);
    serde_json::from_str(t).expect("static/draft-items.js is plain JSON between its marks")
});
fn item(id: &str) -> usize {
    DATA.items.iter().position(|i| i.id == id).unwrap_or(0)
}
fn cost(i: usize) -> f64 {
    within(&format!("item.{}.cost", DATA.items[i].id), DATA.items[i].cost, 1.0, 1e6).round()
}
/// What an item gives, as the admins have it. (Asked for at every blow and every step of everybody: worked out once for each round of changes.)
fn gives(i: usize) -> Stats {
    static NOW: RwLock<(Option<u32>, Vec<Stats>)> = RwLock::new((None, Vec::new()));
    let turn = crate::draft_tune::turn();
    if let Ok(n) = NOW.read() {
        if n.0 == Some(turn) {
            return n.1[i];
        }
    }
    let all: Vec<Stats> = DATA.items.iter().map(tuned).collect();
    let mine = all[i];
    if let Ok(mut n) = NOW.write() {
        *n = (Some(turn), all);
    }
    mine
}
fn tuned(i: &Item) -> Stats {
    let (s, n) = (i.stats, |k: &str, own: f64| within(&format!("item.{}.{k}", i.id), own, 0.0, 10_000.0));
    Stats {
        atk: n("atk", s.atk),
        mag: n("mag", s.mag),
        spd: n("spd", s.spd),
        def: n("def", s.def),
        mdef: n("mdef", s.mdef),
        hp: n("hp", s.hp),
        go: n("move", s.go),
        mana: n("mana", s.mana),
        regen: n("regen", s.regen),
        cd: n("cd", s.cd),
        steal: n("steal", s.steal),
        crit: n("crit", s.crit),
        vamp: n("vamp", s.vamp),
    }
}
/// One of the numbers in what an item does.
pub fn fx(id: &str, what: &str) -> f64 {
    within(&format!("item.{id}.{what}"), DATA.items[item(id)].fx.get(what).copied().unwrap_or(0.0), 0.0, 10_000.0)
}
/// The same as a part of one, and never more than all of it.
fn share(id: &str, what: &str) -> f64 {
    (fx(id, what) / 100.0).min(1.0)
}
pub fn spells() -> usize {
    DATA.spells.len()
}
/// One of a spell's numbers: wait, secs, power, or one of what it does besides.
pub fn spell(id: &str, what: &str) -> f64 {
    let s = DATA.spells.iter().find(|s| s.id == id);
    let own = s.map_or(0.0, |s| match what {
        "wait" => s.wait,
        "secs" => s.secs,
        "power" => s.power,
        _ => s.fx.get(what).copied().unwrap_or(0.0),
    });
    within(&format!("spell.{id}.{what}"), own, 0.0, 10_000.0)
}

/// The battle spell that is on somebody now, as their game says it.
pub const INSPIRED: u8 = 1;
pub const VENGEFUL: u8 = 2;
pub const SHIELDED: u8 = 4;
pub const FREED: u8 = 16;
pub const FLASHED: u8 = 32;
/// Two charms as they are on somebody: frozen in gold, nothing hurts them; and nothing physical does.
pub const GOLDEN: u8 = 64;
pub const WINDY: u8 = 128;

#[derive(Default)]
struct Purse {
    gold: f64,
    bag: Vec<usize>,
    /// Kills since the last fall; falls since the last kill.
    streak: u32,
    falls: u32,
    /// The last things that gave gold: their number, what (0 a kill, 1 a shadow, 2 a titan, 3 a shield, 4 somebody who isn't a player, 5 a creep, 6 something sold, 7 a creep somebody else beat, 8 help with a kill), how much.
    gains: VecDeque<(u32, u8, u32)>,
    /// The Storm Bow's count, the Sage Blade's next blow, the Thunder Rod's last, the last skill that hit them.
    hits: u32,
    sage: bool,
    thunder: Option<Instant>,
    skilled: Option<Instant>,
    /// What somebody's attacks have left on them (static/draft-kits.js): so much less Defense, so much less Magic Defense, hitting so much softer (parts of one), till when.
    broken: (f64, Option<Instant>),
    mbroken: (f64, Option<Instant>),
    weak: (f64, Option<Instant>),
    /// Heals so much less (a part of one), till when (the family `wound`).
    wound: (f64, Option<Instant>),
    /// The Hex Blade's shield: what is left of it and till when; and when it last came.
    hex: (f64, Option<Instant>),
    hexed: Option<Instant>,
    /// The Relentless Axe: whom its blows go to, how many in a row, when the last one was.
    ramp: (u32, f64, Option<Instant>),
    /// What the lantern has gathered (%).
    soul: f64,
    /// When the charm was last used; the last buy, as it can still be taken back: when, the bag before it, what it cost.
    charmed: Option<Instant>,
    undo: Option<(Instant, Vec<usize>, f64)>,
}
/// Two of the same kind don't add up: the stronger one counts, and a new one as strong begins again.
fn lay(on: &mut (f64, Option<Instant>), part: f64, secs: f64, now: Instant) {
    let till = now + Duration::from_secs_f64(secs);
    if part > 0.0 && secs > 0.0 && (still(*on, now) <= part) {
        *on = (part, Some(till));
    }
}
fn still(on: (f64, Option<Instant>), now: Instant) -> f64 {
    if on.1.is_some_and(|t| t > now) { on.0 } else { 0.0 }
}

/// Who strikes and who is struck, as whom, and how much their level is for the one who is struck (src/draft_bot.rs `hardy`).
#[derive(Clone, Copy)]
pub struct Pair<'a> {
    pub by: u32,
    pub mine: &'a str,
    pub who: u32,
    pub his: &'a str,
    pub plus: f64,
}

/// What a blow comes to: for whoever is struck, back to whoever struck, healing for them, how much slower (%) it makes them and for how long, and whether it was a critical one.
#[derive(Default, Debug, PartialEq, Clone, Copy)]
pub struct Blow {
    pub hurt: f64,
    pub back: f64,
    pub mend: f64,
    pub slow: (f64, f64),
    pub crit: bool,
}

#[derive(Default)]
pub struct Shop {
    of: HashMap<u32, Purse>,
    last: u32,
    at: Option<Instant>,
    dice: u64,
    /// How often each player's attacks have been upgraded (src/draft_level.rs), for what their blows come to.
    pub ranks: HashMap<u32, crate::draft_level::Ranks>,
    /// Those who have the Ape Titan's blessing (src/draft_ape.rs): they hit harder, and take less.
    pub blessed: Vec<u32>,
    /// Streaks that were ended: their number, by whom, whose, for how much.
    downs: VecDeque<(u32, u32, u32, u32)>,
}

impl Shop {
    fn gain(&mut self, k: u32, gold: f64, why: u8) {
        if gold < 0.5 {
            return;
        }
        self.last = self.last.wrapping_add(1);
        let id = self.last;
        let p = self.purse(k);
        p.gold += gold.round();
        p.gains.push_back((id, why, gold.round() as u32));
        while p.gains.len() > 5 {
            p.gains.pop_front();
        }
    }
    fn purse(&mut self, k: u32) -> &mut Purse {
        self.of.entry(k).or_insert_with(|| Purse { gold: within("gold.start", START, 0.0, 1e6), ..Default::default() })
    }
    /// Time goes by for whoever is there.
    pub fn step(&mut self, there: impl Iterator<Item = u32>, now: Instant) {
        let dt = self.at.map_or(0.0, |t| now.saturating_duration_since(t).as_secs_f64()).min(10.0);
        self.at = Some(now);
        let each = within("gold.second", EACH_SECOND, 0.0, 10_000.0) * dt;
        for k in there {
            self.purse(k).gold += each;
        }
    }
    /// `by` has beaten `who`, and `helped` had a part in it: they get a part as well, on top, and nothing is taken from `by` (the owner, 15 Dec 2026: "I'd give helpers 40% extra, without taking any from the killer"). `more`: as many times as much, for a side that is behind.
    pub fn kill(&mut self, by: u32, helped: &[u32], who: u32, more: f64) {
        let worth = self.worth(who);
        let w = self.purse(who);
        (w.streak, w.falls) = (0, w.falls + 1);
        w.soul = (w.soul / 2.0).floor();
        let p = self.purse(by);
        (p.streak, p.falls) = (p.streak + 1, 0);
        self.gain(by, worth * more, 0);
        self.gather(by, "kill");
        for k in helped {
            self.gather(*k, "help");
        }
        if worth > get("gold.shown", SHOWN) {
            let id = self.downs.back().map_or(1, |d| d.0.wrapping_add(1));
            self.downs.push_back((id, by, who, (worth * more).round() as u32));
            while self.downs.len() > 3 {
                self.downs.pop_front();
            }
        }
        for k in helped {
            self.gain(*k, worth * more * within("gold.help", HELP, 0.0, 10_000.0) / 100.0, 8);
        }
    }
    /// What beating somebody gives now.
    pub fn worth(&self, who: u32) -> f64 {
        let (s, f) = self.of.get(&who).map_or((0, 0), |p| (p.streak, p.falls));
        (get("gold.kill", KILL) + get("gold.streak", STREAK) * (f64::from(s) - f64::from(f))).clamp(LEAST.min(get("gold.kill", KILL)), HIGHEST.max(get("gold.kill", KILL)))
    }
    /// The lantern of somebody's, if they carry one: a little more for a kill or for help with one.
    fn gather(&mut self, k: u32, what: &str) {
        let Some(id) = ["glory", "lantern"].into_iter().find(|i| self.has(k, i)) else { return };
        let p = self.purse(k);
        p.soul = (p.soul + fx(id, what)).min(fx(id, "top")).max(0.0);
    }
    /// Somebody fell, and it was no player's doing: their streak is over.
    pub fn fell(&mut self, who: u32) {
        let w = self.purse(who);
        (w.streak, w.soul) = (0, (w.soul / 2.0).floor());
    }
    pub fn other(&mut self, by: u32) {
        self.gain(by, get("gold.kill", KILL), 4);
    }
    pub fn titan(&mut self, by: u32) {
        self.gain(by, get("gold.titan", TITAN), 2);
    }
    /// The others of its side who stood near.
    pub fn titan_near(&mut self, k: u32) {
        self.gain(k, get("gold.titan", TITAN) * titan_share(), 2);
    }
    /// For each of a side that is far behind and has just taken a tower or a titan.
    pub fn comeback(&mut self, k: u32) {
        self.gain(k, get("gold.comeback", COMEBACK), 9);
    }
    /// A tower is down: for the last blow on it.
    pub fn tower(&mut self, by: u32) {
        self.gain(by, get("gold.shield", SHIELD), 3);
    }
    /// The Ape Titan is won: for everybody of that side; and more for the last blow.
    pub fn ape(&mut self, side: &[u32], last: u32) {
        for k in side {
            self.gain(*k, get("ape.gold", crate::draft_ape::GOLD), 10);
        }
        self.gain(last, get("ape.last", crate::draft_ape::LAST), 11);
    }
    /// How much of a blow reaches them, beside what they carry.
    pub fn less(&self, k: u32) -> f64 {
        if self.blessed.contains(&k) { crate::draft_ape::less() } else { 1.0 }
    }
    /// One of Emisari's shadows, beaten before its time was up.
    pub fn shadow(&mut self, by: u32) {
        self.gain(by, get("gold.shadow", SHADOW), 1);
    }
    /// A creep is beaten, `near` it are these of the other side (whoever struck last with them, if it was a player): its gold is split among them. Demon Boots' mana, for the last blow, is the page's.
    pub fn creep(&mut self, near: &[u32], last: Option<u32>, kind: usize, stronger: f64) {
        let own = CREEP[kind.min(2)];
        let first = get(["gold.melee", "gold.caster", "gold.siege"][kind.min(2)], own);
        let part = if last.is_some() { 1.0 } else { within("gold.notlast", NOT_LAST, 0.0, 100.0) / 100.0 };
        let all = first * (1.0 + stronger * get("gold.creepmore", CREEP_MORE) / 100.0) * part;
        for k in near {
            self.gain(*k, all / near.len() as f64, if last == Some(*k) { 5 } else { 7 });
        }
    }

    // ------------------------------------------------------------ buying and selling
    /// What is left to pay for `i`, and what the bag is then: the pieces it is made of, and theirs, come out of it.
    fn price(bag: &[usize], i: usize) -> (f64, Vec<usize>) {
        fn take(bag: &mut Vec<usize>, i: usize) -> f64 {
            let mut left = cost(i);
            for f in &DATA.items[i].from {
                let f = item(f);
                left -= match bag.iter().position(|x| *x == f) {
                    Some(at) => {
                        bag.remove(at);
                        cost(f)
                    }
                    None => cost(f) - take(bag, f),
                };
            }
            left.max(0.0)
        }
        let mut b = bag.to_vec();
        let pay = take(&mut b, i);
        b.push(i);
        (pay, b)
    }
    /// May this bag be carried? Six places, one pair of boots, one of each upgraded item, one of the families that don't go together; and one charm beside all that, on finished boots.
    fn fits(bag: &[usize]) -> bool {
        let of = |i: &usize| &DATA.items[*i];
        let count = |f: &dyn Fn(&Item) -> bool| bag.iter().filter(|i| f(of(i))).count();
        let charms = count(&|i| i.kind == "charm");
        bag.len() - charms <= SLOTS
            && charms <= count(&|i| i.kind == "boots" && i.tier == 3).min(1)
            && count(&|i| i.kind == "boots") <= 1
            && count(&|i| i.group == "lifeline") <= 1
            && count(&|i| i.group == "glory") <= 1
            && bag.iter().enumerate().all(|(n, i)| of(i).tier < 2 || !bag[..n].contains(i))
    }
    pub fn buy(&mut self, k: u32, i: usize) -> bool {
        if i >= DATA.items.len() {
            return false;
        }
        let p = self.purse(k);
        let (pay, bag) = Shop::price(&p.bag, i);
        if pay > p.gold || !Shop::fits(&bag) {
            return false;
        }
        p.gold -= pay;
        p.undo = Some((Instant::now(), std::mem::replace(&mut p.bag, bag), pay));
        true
    }
    /// The last buy is taken back, all of its gold: soon after it, and if they have neither struck nor been struck by anybody since.
    pub fn undo(&mut self, k: u32, now: Instant) -> bool {
        let p = self.purse(k);
        let Some((at, bag, pay)) = p.undo.take() else { return false };
        if now.saturating_duration_since(at).as_secs_f64() > within("gold.undo", UNDO, 0.0, 600.0) {
            return false;
        }
        (p.bag, p.gold) = (bag, p.gold + pay);
        true
    }
    pub fn sell(&mut self, k: u32, at: usize) -> bool {
        let p = self.purse(k);
        if at >= p.bag.len() {
            return false;
        }
        let i = p.bag.remove(at);
        p.undo = None;
        let mut gone = vec![i];
        // (no charm without its boots: it goes with them)
        if !Shop::fits(&p.bag) {
            if let Some(c) = p.bag.iter().position(|i| DATA.items[*i].kind == "charm") {
                gone.push(p.bag.remove(c));
            }
        }
        if !p.bag.iter().any(|i| DATA.items[*i].group == "glory") {
            p.soul = 0.0;
        }
        for i in gone {
            self.gain(k, cost(i) * within("gold.back", BACK, 0.0, 100.0) / 100.0, 6);
        }
        true
    }
    /// What suits this character against these enemies: its own list, with whatever keeps harm off turned to the kind of harm they do (`magic`: how much of it is magic, 0 to 1): Warrior Boots and Thorn
    /// Armor against steel, Tough Boots and the Guardian Shield against magic; with both in the list, the one that helps more comes first. What is in the bag already stays. (The owner, 16 Dec 2026: "they are able to buy proper items suitable to their characters".)
    fn suited(list: &[String], bag: &[usize], magic: f64) -> Vec<String> {
        let mut l = list.to_vec();
        for (steel, spell) in [("warrior", "tough"), ("thorn", "guard")] {
            let has = |i: &str| bag.contains(&item(i));
            let (good, bad) = match (has(steel), has(spell)) {
                (true, true) => continue,
                (true, false) => (steel, spell),
                (false, true) => (spell, steel),
                _ if (0.4..=0.6).contains(&magic) => continue,
                _ if magic > 0.5 => (spell, steel),
                _ => (steel, spell),
            };
            let at = |l: &[String], i: &str| l.iter().position(|x| x == i);
            match (at(&l, good), at(&l, bad)) {
                (Some(g), Some(b)) if g > b => l.swap(g, b),
                (None, Some(b)) => l[b] = good.into(),
                _ => {}
            }
        }
        l
    }
    /// An AI player spends what it has: the next thing on its list, or a piece of it.
    pub fn spend(&mut self, k: u32, c: &str, magic: f64) {
        let Some(list) = DATA.best.get(c).or_else(|| DATA.best.get("kaede")) else { return };
        for id in &Shop::suited(list, &self.purse(k).bag, magic) {
            let i = item(id);
            let bag = &self.purse(k).bag;
            if bag.contains(&i) {
                continue;
            }
            // the whole of it, or the dearest piece still missing there is money for
            fn missing(bag: &mut Vec<usize>, i: usize, out: &mut Vec<usize>) {
                for f in &DATA.items[i].from {
                    let f = item(f);
                    if let Some(at) = bag.iter().position(|x| *x == f) {
                        bag.remove(at);
                    } else {
                        out.push(f);
                        missing(bag, f, out);
                    }
                }
            }
            let mut want = vec![i];
            missing(&mut bag.clone(), i, &mut want);
            want.sort_by(|a, b| cost(*b).total_cmp(&cost(*a)));
            for w in want {
                if self.buy(k, w) {
                    break;
                }
            }
            return;
        }
    }

    // ------------------------------------------------------------ what the bag does
    pub fn has(&self, k: u32, id: &str) -> bool {
        let i = item(id);
        self.of.get(&k).is_some_and(|p| p.bag.contains(&i))
    }
    /// (for tests: they carry just this)
    #[cfg(test)]
    pub fn wear(&mut self, k: u32, ids: &[&str]) {
        self.purse(k).bag = ids.iter().map(|i| item(i)).collect();
    }
    /// Which charm they carry.
    pub fn charm(&self, k: u32) -> Option<&'static str> {
        self.of.get(&k)?.bag.iter().map(|i| &DATA.items[*i]).find(|i| i.kind == "charm").map(|i| i.id.as_str())
    }
    /// They use it, if it is ready: which one it was.
    pub fn charm_use(&mut self, k: u32, now: Instant) -> Option<&'static str> {
        let id = self.charm(k)?;
        let p = self.purse(k);
        // (half a second early is the way there and back between their game and here)
        if p.charmed.is_some_and(|t| now.saturating_duration_since(t).as_secs_f64() + 0.5 < fx(id, "wait")) {
            return None;
        }
        p.charmed = Some(now);
        Some(id)
    }
    /// How many seconds until somebody's charm is ready again.
    pub fn charm_left(&self, k: u32, now: Instant) -> f64 {
        let Some((id, t)) = self.charm(k).zip(self.of.get(&k).and_then(|p| p.charmed)) else { return 0.0 };
        (fx(id, "wait") - now.saturating_duration_since(t).as_secs_f64()).max(0.0)
    }
    /// How much harder (as a part more) their heals and shields on teammates are.
    pub fn kinder(&self, k: u32) -> f64 {
        1.0 + if self.has(k, "shepherd") { fx("shepherd", "more") / 100.0 } else { 0.0 }
    }
    /// How much less they heal now, as a part of one.
    pub fn wounded(&self, k: u32, now: Instant) -> f64 {
        self.of.get(&k).map_or(0.0, |p| still(p.wound, now))
    }
    /// What all of it has cost.
    #[cfg(test)]
    pub fn worth_of(&self, k: u32) -> f64 {
        self.of.get(&k).map_or(0.0, |p| p.bag.iter().map(|i| cost(*i)).sum())
    }
    pub fn stats(&self, k: u32) -> Stats {
        let mut s = Stats::default();
        for i in self.of.get(&k).map(|p| p.bag.as_slice()).unwrap_or_default() {
            let t = gives(*i);
            s.atk += t.atk;
            s.mag += t.mag;
            s.spd += t.spd;
            s.def += t.def;
            s.mdef += t.mdef;
            s.hp += t.hp;
            s.go += t.go;
            s.mana += t.mana;
            s.regen += t.regen;
            s.cd += t.cd;
            s.steal += t.steal;
            s.crit += t.crit;
            s.vamp += t.vamp;
        }
        // (the lantern: what it has gathered, and quicker with enough of it)
        let soul = self.of.get(&k).map_or(0.0, |p| p.soul);
        if soul > 0.0 {
            s.mag += soul;
            if self.has(k, "glory") && soul >= fx("glory", "at") {
                s.go += fx("glory", "fast");
            }
        }
        // (the waits are never more than 40 % shorter)
        s.cd = s.cd.min(40.0);
        s
    }
    /// How much harder a blow of `k`'s is for what they carry, as whom they play: physical power for physical harm, magic power for magic (src/draft_kits.rs).
    pub fn harder(&self, k: u32, id: &str, kind: u8) -> f64 {
        let s = self.stats(k);
        // (the Archmage Orb: more of all their magic power, so of all the magic harm there is)
        let orb = if self.has(k, "orb") { 1.0 + kits::of(id, kind).magic / 100.0 * fx("orb", "all") / 100.0 } else { 1.0 };
        let won = if self.blessed.contains(&k) { crate::draft_ape::harder() } else { 1.0 };
        kits::stronger(id, kind, s.atk, s.mag) * orb * won * self.ranks.get(&k).map_or(1.0, |r| kits::grown(kind, *r))
    }
    /// (for the long measurements: with luck, as in the game)
    #[cfg(test)]
    pub fn luck(&mut self, seed: u64) {
        self.dice = seed.wrapping_mul(0x9E37_79B9_7F4A_7C15) | 1;
    }
    /// Is this one critical? Then so many times as hard.
    pub fn lucky(&mut self, k: u32, id: &str, kind: u8) -> Option<f64> {
        let chance = kits::chance(id, kind, self.stats(k).crit);
        if chance <= 0.0 {
            return None;
        }
        if self.dice == 0 && cfg!(test) {
            // (a test that is about something else goes by plain hits; the one about luck gives it a number to start from)
            return None;
        }
        if self.dice == 0 {
            self.dice = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map_or(1, |d| d.as_nanos() as u64) | 1;
        }
        self.dice ^= self.dice << 13;
        self.dice ^= self.dice >> 7;
        self.dice ^= self.dice << 17;
        let more = if self.has(k, "fury") { fx("fury", "harder") } else { 0.0 };
        ((self.dice % 10_000) as f64 / 100.0 < chance).then(|| kits::crit_hit(kind, more))
    }
    /// How much of a blow gets through so much defense.
    pub fn through(def: f64) -> f64 {
        100.0 / (100.0 + def.max(0.0))
    }
    /// `by` strikes `who` (another player), this hard before anybody's items. `hp`: what is left of them; `on`, `theirs`: the battle spells on each.
    pub fn blow(&mut self, p: Pair, d: f64, kind: u8, hp: f64, on: u8, theirs: u8, now: Instant) -> Blow {
        let Pair { by, mine: me, who, his: him, plus } = p;
        let (skill, kit) = (kind != BASIC, kits::of(me, kind));
        if d <= 0.0 || theirs & GOLDEN != 0 || on & GOLDEN != 0 {
            return Blow::default();
        }
        (self.purse(by).undo, self.purse(who).undo) = (None, None);
        let (mine, his) = (self.stats(by), self.stats(who));
        let mut d = d * self.harder(by, me, kind) * self.less(who);
        let mut out = Blow::default();
        if let Some(more) = self.lucky(by, me, kind) {
            d *= more;
            out.crit = true;
            if self.has(who, "bulwark") {
                d *= 1.0 - share("bulwark", "less");
            }
        }
        if !skill && self.has(by, "relentless") {
            let (secs, top, more) = (fx("relentless", "secs"), fx("relentless", "top"), fx("relentless", "more"));
            let r = &mut self.purse(by).ramp;
            let on = r.0 == who && r.2.is_some_and(|t| now.saturating_duration_since(t).as_secs_f64() <= secs);
            *r = (who, if on { (r.1 + 1.0).min(top) } else { 0.0 }, Some(now));
            d *= 1.0 + more * r.1 / 100.0;
        }
        let (storm, sage, thunder) = (self.has(by, "storm"), self.has(by, "sage"), self.has(by, "thunder"));
        let p = self.purse(by);
        // (somebody has made them hit softer)
        d *= 1.0 - still(p.weak, now);
        if skill {
            p.sage = sage;
            if thunder && p.thunder.is_none_or(|t| now.saturating_duration_since(t) >= Duration::from_secs_f64(fx("thunder", "each"))) {
                p.thunder = Some(now);
                d += fx("thunder", "bolt");
            }
        } else {
            p.hits = p.hits.wrapping_add(1);
            if storm && p.hits % (fx("storm", "every").round().max(1.0) as u32) == 0 {
                d *= 2.0;
            }
            if std::mem::take(&mut p.sage) && sage {
                d *= 1.0 + fx("sage", "next") / 100.0;
            }
        }
        if self.has(by, "ruin") && hp < fx("ruin", "below") {
            d *= 1.0 + fx("ruin", "more") / 100.0;
        }
        if hp < kit.under {
            d *= 1.0 + kit.finish / 100.0;
        }
        // how much of their Defense and of their Magic Defense counts: what the attack goes past, what has been broken of it, what the striker carries against it; and what they carry themselves, on either side
        let w = self.purse(who);
        let (mut keep, mut mkeep) = ((1.0 - kit.pen / 100.0) * (1.0 - still(w.broken, now)), (1.0 - kit.mpen / 100.0) * (1.0 - still(w.mbroken, now)));
        if self.has(by, "breaker") {
            keep *= 1.0 - share("breaker", "skip");
        }
        if self.has(by, "pierce") {
            mkeep *= 1.0 - share("pierce", "skip");
        }
        if !skill && on & INSPIRED != 0 {
            let part = 1.0 - (spell("inspire", "skip") / 100.0).min(1.0);
            (keep, mkeep) = (keep * part, mkeep * part);
            out.mend += spell("inspire", "heal");
        }
        let flash = if theirs & FLASHED != 0 { spell("flicker", "guard") } else { 0.0 };
        let (phys, magic) = kits::sides(him, plus, 1.0 - keep, 1.0 - mkeep);
        let m = kit.magic / 100.0;
        let (steel, mut spell1) = (d * (1.0 - m) * phys * Shop::through(his.def * keep + flash), d * m * magic * Shop::through(his.mdef * mkeep + flash));
        // (the Wind Charm: nothing physical gets through)
        let steel = if theirs & WINDY != 0 { 0.0 } else { steel };
        // the Hex Blade: as magic takes them so low, a shield against magic
        if spell1 > 0.0 && self.has(who, "hexblade") {
            let w = self.purse(who);
            if hp - steel - spell1 < fx("hexblade", "below") && w.hexed.is_none_or(|t| now.saturating_duration_since(t).as_secs_f64() >= fx("hexblade", "each")) {
                (w.hexed, w.hex) = (Some(now), (fx("hexblade", "shield"), Some(now + Duration::from_secs_f64(fx("hexblade", "secs")))));
            }
            if still(w.hex, now) > 0.0 {
                let kept = spell1.min(w.hex.0);
                w.hex.0 -= kept;
                spell1 -= kept;
            }
        }
        d = steel + spell1;
        // less healing, for whoever is hit by such an item; and for whoever lays hands on one who wears it
        let cut = |s: &Shop, k: u32, l: &[&str]| l.iter().filter(|i| s.has(k, i)).map(|i| (share(i, "cut"), fx(i, "secs"))).fold((0.0, 0.0), |a: (f64, f64), b| if b.0 > a.0 { b } else { a });
        let (a, b) = (if steel > 0.0 { cut(self, by, &["mortal", "woundknife"]) } else { (0.0, 0.0) }, if spell1 > 0.0 { cut(self, by, &["plague", "cursedorb"]) } else { (0.0, 0.0) });
        let c = if skill { (0.0, 0.0) } else { cut(self, who, &["thorn", "thornvest"]) };
        let a = if b.0 > a.0 { b } else { a };
        lay(&mut self.purse(who).wound, a.0, a.1, now);
        lay(&mut self.purse(by).wound, c.0, c.1, now);
        // what it leaves on them
        let w = self.purse(who);
        lay(&mut w.broken, kit.breaks / 100.0, kit.lasts, now);
        lay(&mut w.mbroken, kit.mbreaks / 100.0, kit.lasts, now);
        lay(&mut w.weak, kit.weak / 100.0, kit.lasts, now);
        if skill {
            let guard = self.has(who, "guard");
            let w = self.purse(who);
            if guard && w.skilled.is_some_and(|t| now.saturating_duration_since(t) < Duration::from_secs_f64(fx("guard", "secs"))) {
                d *= 1.0 - share("guard", "less");
            }
            w.skilled = Some(now);
        }
        if theirs & VENGEFUL != 0 {
            let part = (spell("vengeance", "power") / 100.0).min(0.9);
            out.back += d * part;
            d *= 1.0 - part;
        }
        if !skill && self.has(who, "thorn") {
            out.back += d * share("thorn", "thorns");
        }
        out.back *= Shop::through(mine.mdef);
        if !skill {
            out.mend += d * mine.steal / 100.0;
        } else {
            out.mend += d * mine.vamp / 100.0;
        }
        if kit.secs > 0.0 {
            out.slow = (kit.slow, kit.secs);
        }
        if skill && self.has(by, "frost") && fx("frost", "slow") >= out.slow.0 {
            out.slow = (fx("frost", "slow"), fx("frost", "secs"));
        }
        out.hurt = d;
        out
    }

    /// For the page of `me`: its gold and what has given it some; everybody's bag.
    pub fn told(&self, there: impl Iterator<Item = u32>, me: u32, now: Instant) -> Value {
        let there: Vec<u32> = there.collect();
        let all: Vec<Value> = there.iter().filter_map(|k| self.of.get(k).map(|p| json!([k, p.bag]))).collect();
        // (what beating somebody on a streak gives; whose healing is cut; whose charm is not ready, and for how long)
        let worth: Vec<Value> = there.iter().map(|k| (k, self.worth(*k))).filter(|w| w.1 > get("gold.shown", SHOWN)).map(|w| json!([w.0, w.1.round()])).collect();
        let cut: Vec<Value> = there.iter().map(|k| (k, self.wounded(*k, now))).filter(|w| w.1 > 0.0).map(|w| json!([w.0, w.1])).collect();
        let charms: Vec<Value> = there.iter().map(|k| (k, self.charm_left(*k, now))).filter(|w| w.1 > 0.0).map(|w| json!([w.0, w.1.ceil()])).collect();
        let p = self.of.get(&me);
        let back = p.and_then(|p| p.undo.as_ref()).map_or(0.0, |u| (within("gold.undo", UNDO, 0.0, 600.0) - now.saturating_duration_since(u.0).as_secs_f64()).max(0.0));
        json!({ "g": p.map_or(0.0, |p| p.gold.floor()), "gains": p.map(|p| p.gains.clone()).unwrap_or_default(), "all": all, "bo": worth, "cut": cut, "ch": charms, "un": (back * 10.0).round() / 10.0, "soul": p.map_or(0.0, |p| p.soul), "sd": self.downs })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn rich(k: u32, gold: f64) -> Shop {
        let mut s = Shop::default();
        s.purse(k).gold = gold;
        s
    }

    #[test]
    fn an_item_takes_off_what_its_pieces_cost() {
        let mut s = rich(1, 2100.0);
        assert!(s.buy(1, item("sword")));
        assert_eq!(s.of[&1].gold, 1800.0);
        // a Blade of Ruin is a Hunter Bow and two Short Swords: the one in the bag counts
        assert!(s.buy(1, item("ruin")));
        assert_eq!((s.of[&1].gold, s.of[&1].bag.clone()), (0.0, vec![item("ruin")]));
        assert!(!s.buy(1, item("leaf")), "nothing left");
        assert!(s.sell(1, 0) && !s.sell(1, 0));
        assert_eq!(s.of[&1].gold, 1260.0);
    }

    #[test]
    fn six_places_one_pair_of_boots_one_of_each_finished_item() {
        let mut s = rich(1, 1e6);
        assert!(s.buy(1, item("boots")) && !s.buy(1, item("boots")));
        assert!(s.buy(1, item("rapid")) && !s.buy(1, item("swift")), "another pair");
        assert!(s.buy(1, item("orb")) && !s.buy(1, item("orb")));
        for _ in 0..4 {
            assert!(s.buy(1, item("ruby")));
        }
        assert!(!s.buy(1, item("leaf")), "full");
        assert!(s.buy(1, item("belt")), "but what is made of two of them makes room");
        assert_eq!(s.of[&1].bag.len(), 5);
    }

    fn give(s: &mut Shop, k: u32, ids: &[&str]) {
        s.purse(k).bag = ids.iter().map(|i| item(i)).collect();
        assert!(ids.iter().all(|i| s.has(k, i)));
    }
    fn lands(s: &mut Shop, by: (u32, &str), who: (u32, &str), d: f64, kind: u8, hp: f64, theirs: u8, now: Instant) -> Blow {
        s.blow(Pair { by: by.0, mine: by.1, who: who.0, his: who.1, plus: 0.0 }, d, kind, hp, 0, theirs, now)
    }

    #[test]
    fn no_upgraded_item_twice_and_one_of_each_family() {
        let mut s = rich(1, 1e6);
        assert!(s.buy(1, item("keen")) && !s.buy(1, item("keen")), "upgraded ones once");
        assert!(s.buy(1, item("sword")) && s.buy(1, item("sword")), "parts as often as one likes");
        assert!(s.buy(1, item("phoenix")) && !s.buy(1, item("hexblade")), "one that saves at the last moment");
        let mut s = rich(1, 1e6);
        assert!(s.buy(1, item("lantern")) && !s.buy(1, item("lantern")) && s.buy(1, item("glory")) && !s.buy(1, item("lantern")));
        // an orb is made of two staffs, which nobody can carry at once: one counts, the rest is paid
        let mut s = rich(1, 1e6);
        assert!(s.buy(1, item("staff")) && s.buy(1, item("orb")) && s.of[&1].bag == vec![item("orb")]);
    }

    #[test]
    fn a_charm_goes_on_finished_boots_beside_the_six_and_away_with_them() {
        let mut s = rich(1, 1e6);
        assert!(!s.buy(1, item("rush")) && s.buy(1, item("boots")) && !s.buy(1, item("rush")), "not on plain boots");
        assert!(s.buy(1, item("rapid")) && s.buy(1, item("rush")) && !s.buy(1, item("wind")), "one");
        for i in ["ruin", "storm", "breaker", "crimson", "thorn"] {
            assert!(s.buy(1, item(i)), "{i} beside the charm");
        }
        assert!(!s.buy(1, item("leaf")));
        let t = Instant::now();
        assert_eq!((s.charm_use(1, t), s.charm_use(1, t + Duration::from_secs(50))), (Some("rush"), None));
        assert_eq!(s.charm_use(1, t + Duration::from_secs(60)), Some("rush"));
        let (at, gold) = (s.of[&1].bag.iter().position(|i| *i == item("rapid")).unwrap(), s.of[&1].gold);
        assert!(s.sell(1, at) && s.charm(1).is_none());
        assert_eq!(s.of[&1].gold - gold, (700.0 + 500.0) * 0.6);
    }

    #[test]
    fn a_buy_can_be_taken_back_for_ten_seconds_unless_they_fight() {
        let mut s = rich(1, 1000.0);
        assert!(s.buy(1, item("sword")) && s.buy(1, item("knight")));
        let now = Instant::now();
        assert!(s.undo(1, now) && s.of[&1].bag == vec![item("sword")] && s.of[&1].gold == 700.0 && !s.undo(1, now), "the last one, all of it, once");
        assert!(s.buy(1, item("knight")) && !s.undo(1, Instant::now() + Duration::from_secs(11)));
        assert!(s.buy(1, item("leaf")));
        lands(&mut s, (2, "kaede"), (1, "yuna"), 5.0, BASIC, 100.0, 0, now);
        assert!(!s.undo(1, Instant::now()));
    }

    #[test]
    fn healing_is_cut_by_the_right_harm_and_never_more_than_once() {
        let (mut s, t) = (Shop::default(), Instant::now());
        give(&mut s, 1, &["woundknife", "mortal"]);
        lands(&mut s, (1, "russguy"), (2, "yuna"), 5.0, BASIC, 100.0, 0, t);
        assert!((s.wounded(2, t) - 0.4).abs() < 1e-9 && s.wounded(1, t) == 0.0 && s.wounded(2, t + Duration::from_secs(4)) == 0.0);
        // whoever strikes a Thorn Vest by hand; not with a skill
        give(&mut s, 3, &["thornvest"]);
        lands(&mut s, (4, "ray"), (3, "yuna"), 5.0, 1, 100.0, 0, t);
        assert_eq!(s.wounded(4, t), 0.0);
        lands(&mut s, (4, "ray"), (3, "yuna"), 5.0, BASIC, 100.0, 0, t);
        assert!(s.wounded(4, t) > 0.0 && s.wounded(3, t) == 0.0);
    }

    #[test]
    fn the_charms_on_somebody_keep_harm_off() {
        let (mut s, t) = (Shop::default(), Instant::now());
        assert_eq!(lands(&mut s, (1, "russguy"), (2, "yuna"), 10.0, BASIC, 100.0, GOLDEN, t), Blow::default());
        let (plain, wind) = (lands(&mut s, (1, "russguy"), (2, "yuna"), 10.0, BASIC, 100.0, 0, t).hurt, lands(&mut s, (1, "russguy"), (2, "yuna"), 10.0, BASIC, 100.0, WINDY, t).hurt);
        assert!(plain > 0.0 && wind < plain * (kits::of("russguy", BASIC).magic / 100.0 + 0.01), "{plain} {wind}");
    }

    #[test]
    fn the_relentless_axe_hits_harder_and_harder_on_the_same_one() {
        let (mut s, t) = (Shop::default(), Instant::now());
        give(&mut s, 1, &["relentless"]);
        let l: Vec<f64> = (0..8).map(|i| lands(&mut s, (1, "taurion"), (2, "yuna"), 10.0, BASIC, 100.0, 0, t + Duration::from_secs(i)).hurt).collect();
        assert!((l[1] / l[0] - 1.04).abs() < 1e-6 && (l[5] / l[0] - 1.20).abs() < 1e-6 && (l[7] - l[5]).abs() < 1e-9, "{l:?}");
        assert!((lands(&mut s, (1, "taurion"), (3, "yuna"), 10.0, BASIC, 100.0, 0, t + Duration::from_secs(8)).hurt - l[0]).abs() < 1e-9, "another one: from the beginning");
    }

    #[test]
    fn a_hex_blade_takes_magic_alone_and_only_once_a_minute() {
        let (mut s, t) = (Shop::default(), Instant::now());
        let bare = lands(&mut s, (1, "ray"), (2, "russguy"), 10.0, 1, 100.0, 0, t).hurt;
        give(&mut s, 2, &["hexblade"]);
        let high = lands(&mut s, (1, "ray"), (2, "russguy"), 10.0, 1, 100.0, 0, t).hurt;
        assert!(high > 0.0 && high < bare, "only its Magic Defense so far");
        let low = lands(&mut s, (1, "ray"), (2, "russguy"), 10.0, 1, 25.0, 0, t).hurt;
        assert!(low < high * (1.0 - kits::of("ray", 1).magic / 100.0 + 0.01), "{low} {high}");
        // (by then what Kairi's blow breaks of their Magic Defense is whole again: as the very first one on somebody)
        let mut fresh = Shop::default();
        give(&mut fresh, 2, &["hexblade"]);
        let first = lands(&mut fresh, (1, "ray"), (2, "russguy"), 10.0, 1, 100.0, 0, t).hurt;
        assert!((lands(&mut s, (1, "ray"), (2, "russguy"), 10.0, 1, 25.0, 0, t + Duration::from_secs(9)).hurt - first).abs() < 1e-9, "gone, and not back yet");
        assert!(lands(&mut s, (1, "ray"), (2, "russguy"), 10.0, 1, 25.0, 0, t + Duration::from_secs(61)).hurt < first * 0.9, "back after a minute");
    }

    #[test]
    fn a_lantern_grows_with_kills_and_loses_half_with_a_fall() {
        let mut s = Shop::default();
        give(&mut s, 1, &["glory"]);
        for _ in 0..12 {
            s.kill(1, &[3], 2, 1.0);
        }
        assert_eq!((s.stats(1).mag, s.stats(1).go, s.stats(3).mag), (20.0 + 24.0, 8.0, 0.0));
        s.kill(2, &[], 1, 1.0);
        assert_eq!((s.stats(1).mag, s.stats(1).go), (20.0 + 12.0, 0.0));
    }

    #[test]
    fn a_streak_shows_what_it_is_worth_and_its_end_is_told() {
        let (mut s, t) = (Shop::default(), Instant::now());
        for _ in 0..4 {
            s.kill(1, &[], 2, 1.0);
        }
        assert_eq!(s.worth(1), 360.0);
        assert_eq!(s.told([1, 2].into_iter(), 2, t)["bo"], json!([[1, 360.0]]));
        s.kill(2, &[], 1, 1.0);
        let n = s.told([1, 2].into_iter(), 2, t);
        assert_eq!((n["bo"].clone(), n["sd"].clone()), (json!([]), json!([[1, 2, 1, 360]])));
    }

    #[test]
    fn every_finished_item_is_worth_its_price_and_dearer_than_its_pieces() {
        for (n, i) in DATA.items.iter().enumerate() {
            let parts: f64 = i.from.iter().map(|f| cost(item(f))).sum();
            assert!(cost(n) > parts && i.from.iter().all(|f| DATA.items[item(f)].id == *f), "{}", i.id);
            assert_eq!(i.from.is_empty(), i.tier == 1 || i.kind == "charm", "{}", i.id);
        }
        assert_eq!(spells(), 6);
        for l in DATA.best.values() {
            let bag: Vec<usize> = l.iter().map(|f| item(f)).collect();
            assert!(bag.iter().zip(l).all(|(i, f)| DATA.items[*i].id == *f) && bag.len() == SLOTS + 1 && Shop::fits(&bag), "{l:?}");
        }
    }

    #[test]
    fn every_number_in_what_an_item_or_a_spell_does_has_a_name() {
        let t = include_str!("../static/draft-items.js");
        let v: Value = serde_json::from_str(t.split_once("/*{*/").unwrap().1.split_once("/*}*/").unwrap().0).unwrap();
        for list in ["items", "spells"] {
            for i in v[list].as_array().unwrap() {
                let (does, none) = (i["does"].as_str().unwrap(), serde_json::Map::new());
                let fx = i["fx"].as_object().unwrap_or(&none);
                let said: Vec<&str> = does.split('{').skip(1).map(|x| x.split('}').next().unwrap()).collect();
                assert!(said.iter().all(|k| fx.contains_key(*k) || (list == "spells" && ["wait", "secs", "power"].contains(k))), "{does}");
                // (a charm's wait: the shop says it of every charm in the same words)
                assert!(fx.keys().all(|k| (said.contains(&k.as_str()) || (i["kind"] == "charm" && k == "wait")) && i["stats"].get(k).is_none() && k != "cost"), "{does}");
                // (a number written out would go on saying the old one)
                let plain: String = does.split('{').enumerate().map(|(n, x)| if n == 0 { x } else { x.split_once('}').unwrap().1 }).collect();
                assert!(!plain.bytes().any(|b| b.is_ascii_digit()), "{does}");
            }
        }
        assert_eq!((fx("storm", "every"), fx("phoenix", "each"), spell("aegis", "more"), fx("sword", "every")), (4.0, 60.0, 2.0, 0.0));
        assert_eq!(gives(item("storm")), DATA.items[item("storm")].stats);
    }

    /// Two whose own Defense stands at nought here, so that only what is being looked at counts: nobody's attack (all physical, never critical), on nobody.
    fn hit(s: &mut Shop, d: f64, kind: u8, hp: f64, theirs: u8, t: Instant) -> Blow {
        s.blow(Pair { by: 1, mine: "nobody", who: 2, his: "nobody", plus: 0.0 }, d, kind, hp, 0, theirs, t)
    }

    #[test]
    fn attack_defense_and_what_they_do_to_a_blow() {
        let (mut s, t) = (rich(1, 1e6), Instant::now());
        s.purse(2).gold = 1e6;
        assert_eq!(hit(&mut s, 10.0, 0, 100.0, 0, t), Blow { hurt: 10.0, ..Default::default() });
        s.buy(1, item("crimson"));
        let b = hit(&mut s, 10.0, 0, 100.0, 0, t);
        assert!((b.hurt - 13.0).abs() < 1e-9 && (b.mend - 1.95).abs() < 1e-9);
        assert!((hit(&mut s, 10.0, 1, 100.0, 0, t).hurt - 11.5).abs() < 1e-9, "half of it for a skill");
        s.buy(2, item("thorn"));
        let c = hit(&mut s, 10.0, 0, 100.0, 0, t);
        assert!((c.hurt - 13.0 / 1.5).abs() < 1e-9 && (c.back - 13.0 / 7.5).abs() < 1e-9);
        let v = hit(&mut s, 10.0, 1, 100.0, VENGEFUL, t);
        assert!((v.hurt - 11.5 / 1.5 * 0.65).abs() < 1e-9 && (v.back - 11.5 / 1.5 * 0.35).abs() < 1e-9);
        s.buy(1, item("breaker"));
        assert!(hit(&mut s, 10.0, 0, 100.0, 0, t).hurt > 12.5, "harder, and through a third of the armour");
    }

    #[test]
    fn magic_meets_magic_defense_and_steel_meets_defense() {
        let t = Instant::now();
        let mut on = |mine: &str, kind: u8, worn: Option<&str>| {
            let mut s = rich(2, 1e6);
            if let Some(i) = worn {
                s.buy(2, item(i));
            }
            // (no critical ones in this)
            let d = s.blow(Pair { by: 1, mine, who: 2, his: "taurion", plus: 0.0 }, 10.0, kind, 100.0, 0, 0, t);
            if d.crit { d.hurt / 1.75 } else { d.hurt }
        };
        // the mage's balls are stopped by a Guardian Shield, not by a Thorn Armor; the marksman's bubbles the other way round
        assert!(on("ray", 1, Some("guard")) < on("ray", 1, None) * 0.72 && (on("ray", 1, Some("thorn")) - on("ray", 1, None)).abs() < 1e-9);
        assert!(on("kaede", 0, Some("thorn")) < on("kaede", 0, None) * 0.7 && (on("kaede", 0, Some("guard")) - on("kaede", 0, None)).abs() < 1e-9);
        // and an assassin's are stopped a little by either
        let (bare, a, b) = (on("reaper", 1, None), on("reaper", 1, Some("thorn")), on("reaper", 1, Some("guard")));
        assert!(a < bare && b < bare && a > bare * 0.6 && b > bare * 0.7);
    }

    #[test]
    fn what_an_attack_leaves_on_somebody_lasts_so_long() {
        let (mut s, t) = (rich(2, 1e6), Instant::now());
        s.buy(2, item("thorn"));
        let cut = |s: &mut Shop, kind: u8, hp: f64, t: Instant| s.blow(Pair { by: 1, mine: "russguy", who: 2, his: "taurion", plus: 0.0 }, 10.0, kind, hp, 0, 0, t).hurt;
        // six slashes, and their armour is worth less for three seconds
        let (first, next) = (cut(&mut s, 1, 100.0, t), cut(&mut s, 1, 100.0, t));
        assert!(next > first * 1.05, "{first} {next}");
        assert!((cut(&mut s, 1, 100.0, t + Duration::from_secs(4)) - first).abs() < 1e-9, "over");
        // the support's shears: whoever they touch hits softer for a while
        let mut s = Shop::default();
        let back = |s: &mut Shop, t: Instant| s.blow(Pair { by: 2, mine: "ray", who: 1, his: "yuna", plus: 0.0 }, 10.0, 0, 100.0, 0, 0, t).hurt;
        let was = back(&mut s, t);
        s.blow(Pair { by: 1, mine: "yuna", who: 2, his: "ray", plus: 0.0 }, 5.0, 0, 100.0, 0, 0, t);
        assert!((back(&mut s, t) - was * 0.9).abs() < 1e-9 && (back(&mut s, t + Duration::from_secs(3)) - was).abs() < 1e-9);
        // Sora's claws on somebody nearly done; Kaede's blossom slows
        let claw = |s: &mut Shop, hp: f64| (0..60).map(|_| s.blow(Pair { by: 1, mine: "felis", who: 2, his: "ray", plus: 0.0 }, 10.0, 1, hp, 0, 0, t).hurt).fold(f64::MAX, f64::min);
        assert!((claw(&mut s, 30.0) / claw(&mut s, 80.0) - 1.25).abs() < 1e-9);
        assert_eq!(s.blow(Pair { by: 1, mine: "kaede", who: 2, his: "ray", plus: 0.0 }, 10.0, 2, 100.0, 0, 0, t).slow, (30.0, 1.5));
    }

    #[test]
    fn critical_hits_come_as_often_as_they_say() {
        let t = Instant::now();
        let mut part = |mine: &str, bag: &[&str], kind: u8| {
            let mut s = rich(1, 1e6);
            s.dice = 88172645463325252;
            for i in bag {
                s.buy(1, item(i));
            }
            let l: Vec<Blow> = (0..20_000).map(|_| s.blow(Pair { by: 1, mine, who: 2, his: "nobody", plus: 0.0 }, 10.0, kind, 100.0, 0, 0, t)).collect();
            let (c, n): (Vec<&Blow>, Vec<&Blow>) = l.iter().partition(|b| b.crit);
            (c.len() as f64 / 200.0, if c.is_empty() || n.is_empty() { 1.0 } else { c[0].hurt / n[0].hurt })
        };
        let (often, more) = part("kaede", &[], 0);
        assert!((often - 30.0).abs() < 1.5 && (more - 1.75).abs() < 1e-9, "{often} {more}");
        assert!((part("ray", &[], 0).0 - 5.0).abs() < 0.8);
        assert_eq!(part("yuna", &[], 2).0, 0.0, "an attack that harms nobody has none");
        let (often, more) = part("kaede", &[], 1);
        assert!((often - 12.0).abs() < 1.0 && (more - 1.5).abs() < 0.04, "seldom, and not so hard, for a skill: {often} {more}");
        assert!((part("kaede", &["fury"], 2).0 - 22.0).abs() < 1.5, "half of what items give");
        assert!((part("felis", &[], 1).0 - 20.0).abs() < 1.5);
        let (often, more) = part("kaede", &["fury"], 0);
        assert!((often - 58.0).abs() < 1.5 && (more - 2.0).abs() < 1e-9, "{often} {more}");
    }

    #[test]
    fn gold_comes_by_itself_and_for_what_is_done() {
        let (mut s, t) = (Shop::default(), Instant::now());
        s.step([1, 2, 3].into_iter(), t);
        for i in 1..=10 {
            s.step([1, 2, 3].into_iter(), t + Duration::from_secs(i));
        }
        assert_eq!(s.of[&1].gold, START + 10.0);
        s.kill(1, &[], 3, 1.0);
        assert_eq!((s.of[&1].gold, s.of[&2].gold, s.of[&3].gold), (510.0, 310.0, 310.0));
        // the next one to beat the winner gets more for it; the beaten one is worth less
        s.kill(3, &[], 1, 1.0);
        assert_eq!(s.of[&3].gold, 310.0 + 240.0);
        s.kill(1, &[], 3, 1.0);
        s.kill(1, &[], 3, 1.0);
        assert_eq!(s.of[&3].falls, 2);
        s.creep(&[2], Some(2), 2, 0.0);
        s.creep(&[2], Some(2), 2, 2.0);
        assert_eq!(s.of[&2].gold, 310.0 + 90.0 + 117.0);
        // a creep of theirs struck last: 60%; two of them near: half each, whoever struck; nobody near: nobody gets it
        s.creep(&[2], None, 2, 0.0);
        assert_eq!(s.of[&2].gold, 517.0 + 54.0);
        let was = s.of[&3].gold;
        s.creep(&[3, 2], Some(2), 2, 0.0);
        assert_eq!((s.of[&2].gold, s.of[&3].gold), (571.0 + 45.0, was + 45.0));
        assert_eq!((s.of[&2].gains.back().map(|g| g.1), s.of[&3].gains.back().map(|g| g.1)), (Some(5), Some(7)));
        s.creep(&[], None, 2, 0.0);
        assert_eq!(s.of[&2].gold, 616.0);
    }

    #[test]
    fn an_ai_player_buys_against_the_harm_its_enemies_do() {
        let has = |c: &str, magic: f64, n: usize| {
            let mut s = rich(1, 0.0);
            for _ in 0..n {
                s.purse(1).gold += 120.0;
                s.spend(1, c, magic);
            }
            assert!(n < 200 || s.of[&1].bag.len() == SLOTS + 1, "{c}: it goes on to the end of its list");
            move |i: &str| s.has(1, i)
        };
        // the tank: against magic the Guardian Shield first, against steel Warrior Boots and Thorn Armor
        let (m, p) = (has("taurion", 0.9, 24), has("taurion", 0.1, 24));
        assert!(m("tough") && m("guard") && !m("thorn"));
        assert!(p("warrior") && p("thorn") && !p("guard"));
        // Yuna's one shield is the one that helps
        assert!(has("yuna", 0.0, 200)("thorn") && has("yuna", 1.0, 200)("guard"));
        // the enemies change on the way: it doesn't buy a second pair of boots, nor get stuck
        let mut s = rich(1, 0.0);
        for i in 0..220 {
            s.purse(1).gold += 120.0;
            s.spend(1, "taurion", if i < 10 { 0.0 } else { 1.0 });
        }
        assert_eq!(s.of[&1].bag.len(), SLOTS + 1);
    }
    #[test]
    fn an_ai_player_ends_up_with_everything_on_its_list() {
        for c in crate::draft_bot::cast() {
            let mut s = rich(1, 0.0);
            for _ in 0..200 {
                s.purse(1).gold += 120.0;
                s.spend(1, c, 0.5);
            }
            let b = &s.of[&1].bag;
            assert!(b.len() == SLOTS + 1 && s.charm(1).is_some() && b.iter().all(|i| DATA.items[*i].tier == 3), "{c}: {:?}", b.iter().map(|i| &DATA.items[*i].id).collect::<Vec<_>>());
        }
    }
}
