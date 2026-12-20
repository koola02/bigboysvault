//! What kind of harm each attack does, and what else it does to whoever it strikes (the owner, 15 Dec 2026: "Mage support magic damage,
//! Marksman fighter physical damage, Assassin tank etc could have magic and physical damage"). The list, what each number is, and where
//! they come from: static/draft-kits.js, one for both; every one of them can be set by the admins (src/draft_tune.rs).

use crate::draft_tune::{stat, turn, within};
use serde::Deserialize;
use std::collections::HashMap;
use std::sync::{LazyLock, RwLock};

/// Which attack a blow is: its basic one, its second, its super, or one of Emisari's shadows (3 and up).
pub const BASIC: u8 = 0;
pub const SECOND: u8 = 1;
pub const SUPER: u8 = 2;
pub const SHADE: u8 = 3;

#[derive(Deserialize, Clone, Copy, Default, Debug, PartialEq)]
#[serde(default, deny_unknown_fields)]
pub struct Kit {
    pub magic: f64,
    pub pen: f64,
    pub mpen: f64,
    pub slow: f64,
    pub secs: f64,
    pub breaks: f64,
    pub mbreaks: f64,
    pub weak: f64,
    pub lasts: f64,
    pub finish: f64,
    pub under: f64,
    pub crits: f64,
}
#[derive(Deserialize, Default)]
struct Person {
    mdef: f64,
    crit: f64,
    basic: Kit,
    second: Kit,
    power: Kit,
}
#[derive(Deserialize)]
struct Data {
    rules: HashMap<String, f64>,
    people: HashMap<String, Person>,
    shades: Vec<(String, Kit)>,
}
static DATA: LazyLock<Data> = LazyLock::new(|| {
    let t = include_str!("../static/draft-kits.js");
    let t = t.split_once("/*{*/").and_then(|x| x.1.split_once("/*}*/")).map_or("", |x| x.0);
    serde_json::from_str(t).expect("static/draft-kits.js is plain JSON between its marks")
});

fn tuned(name: &str, k: &Kit) -> Kit {
    let n = |f: &str, own: f64, most: f64| within(&format!("{name}.{f}"), own, 0.0, most);
    Kit {
        magic: n("magic", k.magic, 100.0),
        pen: n("pen", k.pen, 100.0),
        mpen: n("mpen", k.mpen, 100.0),
        slow: n("slow", k.slow, 95.0),
        secs: n("secs", k.secs, 60.0),
        breaks: n("breaks", k.breaks, 100.0),
        mbreaks: n("mbreaks", k.mbreaks, 100.0),
        weak: n("weak", k.weak, 95.0),
        lasts: n("lasts", k.lasts, 60.0),
        finish: n("finish", k.finish, 1000.0),
        under: n("under", k.under, 100.0),
        crits: n("crits", k.crits, 100.0),
    }
}
/// One of somebody's attacks, as the admins have it. (Asked for at every blow: worked out once for each round of changes.)
pub fn of(id: &str, kind: u8) -> Kit {
    type All = HashMap<(String, u8), Kit>;
    static NOW: LazyLock<RwLock<(Option<u32>, All)>> = LazyLock::new(|| RwLock::new((None, HashMap::new())));
    let key = if kind >= SHADE { (String::new(), kind) } else { (id.to_string(), kind) };
    let now = turn();
    if let Ok(n) = NOW.read() {
        if n.0 == Some(now) {
            return n.1.get(&key).copied().unwrap_or_default();
        }
    }
    let mut all = All::new();
    for (id, p) in &DATA.people {
        for (i, (part, k)) in [("basic", &p.basic), ("second", &p.second), ("power", &p.power)].into_iter().enumerate() {
            all.insert((id.clone(), i as u8), tuned(&format!("kit.{id}.{part}"), k));
        }
    }
    for (i, (id, k)) in DATA.shades.iter().enumerate() {
        all.insert((String::new(), SHADE + i as u8), tuned(&format!("kit.{id}"), k));
    }
    let mine = all.get(&key).copied().unwrap_or_default();
    if let Ok(mut n) = NOW.write() {
        *n = (Some(now), all);
    }
    mine
}
pub fn rule(k: &str) -> f64 {
    within(&format!("rule.{k}"), DATA.rules.get(k).copied().unwrap_or(0.0), 0.0, 10_000.0)
}
/// How many of somebody's basic hits in a hundred are critical, before what they carry.
pub fn crit(id: &str) -> f64 {
    within(&format!("c.{id}.crit"), DATA.people.get(id).map_or(0.0, |p| p.crit), 0.0, 100.0)
}
/// How many of this attack's blows in a hundred are critical, with so much more chance from items: the page's `chanceOf`.
pub fn chance(id: &str, kind: u8, items: f64) -> f64 {
    match (kind, of(id, kind).crits) {
        (BASIC, _) => crit(id) + items,
        (_, c) if c > 0.0 => c + items * rule("crititems") / 100.0,
        _ => 0.0,
    }
}
/// How much of a plain blow a critical one is.
pub fn crit_hit(kind: u8, more: f64) -> f64 {
    (rule(if kind == BASIC { "critdamage" } else { "critskill" }) + more) / 100.0
}
/// How much harder an attack upgraded so often is (src/draft_level.rs): the basic one's first upgrade is one (it grows by itself, a part of an upgrade at each level), the second's and the super's first is the attack itself. Her shadows go by Emisari's second and her super: the page's `grown`.
pub fn grown(kind: u8, ranks: crate::draft_level::Ranks) -> f64 {
    let up = |r: f64, free: f64, k: &str| 1.0 + (r - free).max(0.0) * rule(k) / 100.0;
    match kind {
        BASIC => up(ranks[0], 0.0, "upbasic"),
        2 => up(ranks[2], 1.0, "upsuper"),
        SECOND => up(ranks[1], 1.0, "upsecond"),
        _ => up(ranks[1], 1.0, "upsecond") * up(ranks[2], 1.0, "upsuper"),
    }
}
/// And how much of its wait is left: the page's `sooner`. One that doesn't hurt (Titan Form, the string, the angel, the shadows) gets twice as much off.
pub fn sooner(id: &str, kind: u8, ranks: crate::draft_level::Ranks) -> f64 {
    let (r, k) = if kind == SECOND { (ranks[1], "coolsecond") } else { (ranks[2], "coolsuper") };
    let quiet = matches!((id, kind), ("taurion", SECOND) | ("yuna" | "emissary", _));
    (1.0 - (r - 1.0).max(0.0) * rule(k) * if quiet { 2.0 } else { 1.0 } / 100.0).max(0.2)
}
/// How much harder a blow is for so much more physical and magic power (%): the page's `stronger`.
pub fn stronger(id: &str, kind: u8, atk: f64, mag: f64) -> f64 {
    let (m, skill) = (of(id, kind).magic / 100.0, kind != BASIC);
    let (a, b) = if skill { (rule("physskill") / 100.0, 1.0) } else { (1.0, rule("magbasic") / 100.0) };
    1.0 + ((1.0 - m) * atk * a + m * mag * b) / 100.0
}
/// How much of a blow somebody's own Defense lets through, where so much of it doesn't count: the physical and the magic side, beside what their own game takes off for the Defense stat alone
/// (static/draft-stats.js `taken`, src/draft_bot.rs the same: their game knows nothing of the kind of harm, so what is different about it is put right here). `plus`: their level's.
pub fn sides(who: &str, plus: f64, skip: f64, mskip: f64) -> (f64, f64) {
    let left = |d: f64| (1.2 - 0.04 * d).max(0.2);
    let d = stat(who, "defense").unwrap_or_else(|| crate::draft_bot::defense(who));
    let m = within(&format!("c.{who}.mdefense"), DATA.people.get(who).map_or(d, |p| p.mdef), 0.0, 100.0);
    let theirs = left(d + plus);
    let past = |d: f64, skip: f64| left((d + plus).max(0.0) * (1.0 - skip) + (d + plus).min(0.0)) / theirs;
    (past(d, skip), past(m, mskip))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn everybody_has_a_kit_and_the_roles_have_their_kind_of_harm() {
        for id in crate::draft_bot::cast() {
            assert!(DATA.people.contains_key(id), "{id}");
        }
        // a mage's and a support's is magic, a marksman's and a fighter's physical, an assassin has both
        for id in ["ray", "emissary", "yuna"] {
            assert_eq!(of(id, BASIC).magic, 100.0, "{id}");
        }
        for id in ["kaede", "russguy", "nerea"] {
            assert!(of(id, BASIC).magic == 0.0 && of(id, SECOND).magic < 50.0, "{id}");
        }
        for id in ["felis", "reaper"] {
            let all: f64 = (0..3).map(|k| of(id, k).magic).sum();
            assert!(all > 60.0 && all < 240.0 && crit(id) >= 20.0, "{id}");
        }
        assert!(crit("kaede") > crit("nerea") && crit("nerea") > crit("russguy") && crit("ray") == 5.0);
        // every attack that does harm can be critical, a second attack and a super seldom
        for (id, p) in &DATA.people {
            for (k, a) in [(SECOND, &p.second), (2, &p.power)] {
                assert!(a.crits <= 20.0 && (a.magic + a.pen + a.breaks + a.slow == 0.0 || a.crits >= 5.0), "{id} {k}");
            }
        }
        assert_eq!(DATA.shades.len(), 4);
        assert_eq!(of("", SHADE + 2).magic, 100.0, "the Warlock's bolt");
    }

    #[test]
    fn power_counts_for_its_own_kind_of_harm() {
        // a mage's skills take all of their magic power, the basic attack half of it, and physical power does nothing for either
        assert_eq!((stronger("ray", SECOND, 0.0, 50.0), stronger("ray", BASIC, 0.0, 50.0), stronger("ray", SECOND, 50.0, 0.0)), (1.5, 1.25, 1.0));
        assert_eq!((stronger("kaede", BASIC, 50.0, 50.0), stronger("russguy", SECOND, 50.0, 50.0)), (1.5, 1.25));
        // an assassin's both, by shares
        assert!((stronger("felis", BASIC, 40.0, 40.0) - 1.3).abs() < 1e-9);
    }

    #[test]
    fn defense_is_for_physical_harm_and_magic_defense_for_magic() {
        // nothing skipped, the same on both sides of him: the tank
        let (p, m) = sides("taurion", 0.0, 0.0, 0.0);
        assert!((p - 1.0).abs() < 1e-9 && (m - 1.0).abs() < 1e-9);
        // the mage is harder to hurt with magic than with steel
        let (p, m) = sides("ray", 0.0, 0.0, 0.0);
        assert!((p - 1.0).abs() < 1e-9 && m < 1.0);
        // what is skipped gets through, and more so on the tank
        assert!(sides("taurion", 0.0, 0.5, 0.0).0 > sides("ray", 0.0, 0.5, 0.0).0);
        assert!(sides("ray", -6.0, 0.5, 0.5).0 >= 1.0, "below nothing there is nothing to skip");
    }
}
