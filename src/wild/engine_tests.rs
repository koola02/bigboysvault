//! Tests for the battle engine (src/wild/engine.rs).

use super::*;
use crate::wild::abilities;

fn mon(sp: &str, level: u32, slot: u8, rng: &mut Rng) -> Mon {
    let mut m = Mon::new(sp, level, false, rng);
    m.aslot = Some(slot);
    m.nature = "Hardy".into();
    m.ivs = [15; 6];
    m.hp = m.max_hp();
    m
}

#[test]
fn stats_follow_level_ivs_and_nature() {
    let mut rng = Rng::seeded(1);
    let mut m = mon("machop", 50, 0, &mut rng);
    let neutral = (m.stat(1), m.stat(3));
    m.nature = "Adamant".into();
    assert_eq!(m.stat(1), (f64::from(neutral.0) * 1.1).floor() as u32, "Adamant: +10% Attack");
    assert_eq!(m.stat(3), (f64::from(neutral.1) * 0.9).floor() as u32, "and −10% Sp. Atk");
    // HP: (2·Base + IV)·Level/100 + Level + 10; a nature never changes it.
    assert_eq!(m.max_hp(), (2 * 70 + 15) * 50 / 100 + 60);
    // An older Pokémon (no nature saved) always gets the same one from its number.
    m.nature.clear();
    m.id = 77;
    let n = m.nature().to_string();
    assert!(NATURES.iter().any(|x| x.0 == n));
    assert_eq!(m.nature(), n);
}

#[test]
fn the_type_chart_and_its_words() {
    let t = |v: &[&str]| v.iter().map(|s| s.to_string()).collect::<Vec<_>>();
    assert_eq!(effectiveness("water", &t(&["fire", "rock"])), 4.0);
    assert_eq!(effectiveness("grass", &t(&["fire", "flying"])), 0.25);
    assert_eq!(effectiveness("normal", &t(&["ghost"])), 0.0);
    assert_eq!(effectiveness("fairy", &t(&["dragon"])), 2.0, "all 18 types, Fairy too");
    assert_eq!(DATA.types.len(), 18);
    assert_eq!(eff_text(4.0), Some("It's extremely effective!"));
    assert_eq!(eff_text(2.0), Some("It's super effective!"));
    assert_eq!(eff_text(0.25), Some("It's not very effective…"));
    assert_eq!(eff_text(1.0), None);
    assert_eq!(immune_text(&mon("gastly", 5, 0, &mut Rng::seeded(2)), false), "It doesn't affect the opposing Pokémon!");
}

#[test]
fn the_damage_formula() {
    // Level 50, power 80, A = D: ((2·50/5 + 2)·80·1)/50 + 2 = 37, then the roll: 31 to 37.
    let mut rng = Rng::seeded(3);
    let rolls: Vec<u32> = (0..400).map(|_| raw_damage(50, 80, 100.0, 100.0, &mut rng)).collect();
    assert_eq!((*rolls.iter().min().unwrap(), *rolls.iter().max().unwrap()), (31, 37));
    assert!((crit_chance(0) - 1.0 / 24.0).abs() < 1e-12 && crit_chance(1) == 0.125 && crit_chance(2) == 0.5 && crit_chance(3) == 1.0);
    // Same-type bonus and type: Squirtle's Water Gun into Charmander hits far harder than Tackle.
    let (sq, ch) = (mon("squirtle", 20, 0, &mut rng), mon("charmander", 20, 0, &mut rng));
    let field = Field::default();
    let mut avg = |k: &str, f: &Field| (0..300).map(|_| damage(&sq, &Side::default(), &ch, &Side::default(), f, mv(k).unwrap(), effectiveness(&mv(k).unwrap().kind, &ch.data().types), &mut rng).0).sum::<u32>() / 300;
    let (water, tackle) = (avg("water-gun", &field), avg("tackle", &field));
    assert!(water > tackle * 2, "Water Gun {water} vs Tackle {tackle}");
    // Rain makes it stronger still.
    let in_rain = avg("water-gun", &Field { weather: "rain".into(), turns: 5, ..Field::default() });
    assert!(f64::from(in_rain) > f64::from(water) * 1.35, "rain {in_rain} vs {water}");
}

#[test]
fn hp_stays_between_zero_and_full() {
    let mut rng = Rng::seeded(4);
    let mut big = mon("machop", 60, 0, &mut rng);
    let mut small = mon("pidgey", 2, 0, &mut rng);
    let (mut a, mut b, mut f) = (Side::default(), Side::default(), Field::default());
    let mut ev = vec![];
    use_move(&mut big, &mut a, &mut small, &mut b, &mut f, "tackle", true, true, Foe::Wild, &mut rng, &mut ev);
    assert_eq!(small.hp, 0, "never below zero");
    assert!(ev.iter().any(|e| e["t"] == "hit" && e["hp"] == 0));
    let max = big.max_hp();
    end_of_turn(&mut big, &mut a, &mut small, &f, true, Foe::Wild, &mut rng, &mut vec![]);
    assert_eq!(big.hp, max, "never above full");
}

#[test]
fn conditions() {
    let mut rng = Rng::seeded(5);
    let mut m = mon("rattata", 30, 0, &mut rng);
    let mut other = mon("pidgey", 30, 0, &mut rng);
    let (mut side, f) = (Side::default(), Field::default());
    let max = m.max_hp();
    // Badly poisoned: 1/16, then 2/16, then 3/16.
    assert!(inflict(&mut m, &mut side, "tox", "poison", &f, "Rattata", "me", true, &mut rng, &mut vec![]));
    let mut lost = vec![];
    for _ in 0..3 {
        let before = m.hp;
        end_of_turn(&mut m, &mut side, &mut other, &f, true, Foe::Wild, &mut rng, &mut vec![]);
        lost.push(before - m.hp);
    }
    assert_eq!(lost, vec![max / 16, max * 2 / 16, max * 3 / 16]);
    // One major condition at a time.
    assert!(!inflict(&mut m, &mut side, "par", "electric", &f, "Rattata", "me", true, &mut rng, &mut vec![]));
    // Burn: 1/16 a turn.
    let mut b = mon("rattata", 30, 0, &mut rng);
    let mut bs = Side::default();
    inflict(&mut b, &mut bs, "brn", "fire", &f, "Rattata", "me", true, &mut rng, &mut vec![]);
    let before = b.hp;
    end_of_turn(&mut b, &mut bs, &mut other, &f, true, Foe::Wild, &mut rng, &mut vec![]);
    assert_eq!(before - b.hp, b.max_hp() / 16);
    // Types that can't have one: Fire can't be burned; Ground can't be paralysed by an Electric move.
    let mut ch = mon("charmander", 10, 0, &mut rng);
    assert!(!inflict(&mut ch, &mut Side::default(), "brn", "fire", &f, "Charmander", "me", false, &mut rng, &mut vec![]));
    let mut ge = mon("geodude", 10, 0, &mut rng);
    assert!(!inflict(&mut ge, &mut Side::default(), "par", "electric", &f, "Geodude", "me", false, &mut rng, &mut vec![]));
    // Sleep stops moves for 1–3 turns, then it wakes up.
    let mut s = mon("pidgey", 10, 0, &mut rng);
    let mut ss = Side::default();
    inflict(&mut s, &mut ss, "slp", "psychic", &f, "Pidgey", "me", true, &mut rng, &mut vec![]);
    let mut turns = 0;
    while !can_act(&mut s, &mut ss, "me", "Pidgey", &mut rng, &mut vec![]) {
        turns += 1;
    }
    assert!((1..=3).contains(&turns) && s.status.is_empty(), "{turns}");
    // Confusion lasts 2–5 turns.
    let mut cs = Side::default();
    inflict(&mut s, &mut cs, "conf", "normal", &f, "Pidgey", "me", true, &mut rng, &mut vec![]);
    assert!((2..=5).contains(&cs.confused));
}

#[test]
fn turn_order() {
    let mut rng = Rng::seeded(6);
    let slow = mon("geodude", 20, 0, &mut rng);
    let fast = mon("pidgey", 20, 0, &mut rng);
    let (s, f) = (Side::default(), Field::default());
    assert!(goes_first(&fast, &s, "tackle", &slow, &s, "tackle", &f, &mut rng), "the faster one");
    assert!(goes_first(&slow, &s, "quick-attack", &fast, &s, "tackle", &f, &mut rng), "priority beats Speed");
    // A tie is a coin toss.
    let twin = fast.clone();
    let wins = (0..200).filter(|_| goes_first(&fast, &s, "tackle", &twin, &s, "tackle", &f, &mut rng)).count();
    assert!((60..140).contains(&wins), "{wins}");
}

#[test]
fn abilities_play_their_part() {
    let mut rng = Rng::seeded(7);
    let f = &mut Field::default();
    // Levitate: Ground moves do nothing.
    let mut digger = mon("geodude", 30, 0, &mut rng);
    let mut ghost = mon("gastly", 30, 0, &mut rng);
    let hp = ghost.hp;
    let mut ev = vec![];
    use_move(&mut digger, &mut Side::default(), &mut ghost, &mut Side::default(), f, "earthquake", true, true, Foe::Wild, &mut rng, &mut ev);
    assert_eq!(ghost.hp, hp, "{ev:?}");
    // Sturdy: a hit that would knock it out from full leaves 1 HP.
    let mut rock = mon("geodude", 5, 1, &mut rng);
    let mut strong = mon("squirtle", 60, 0, &mut rng);
    use_move(&mut strong, &mut Side::default(), &mut rock, &mut Side::default(), f, "water-gun", true, true, Foe::Wild, &mut rng, &mut vec![]);
    assert_eq!(rock.hp, 1);
    // Water Absorb: Water moves heal it.
    let mut pol = mon("poliwag", 20, 0, &mut rng);
    pol.hp = 5;
    use_move(&mut strong, &mut Side::default(), &mut pol, &mut Side::default(), f, "water-gun", true, true, Foe::Wild, &mut rng, &mut vec![]);
    assert_eq!(pol.hp, 5 + pol.max_hp() / 4);
    // Intimidate on entering.
    let dog = mon("growlithe", 20, 0, &mut rng);
    let (mut them, mut ev) = (Side::default(), vec![]);
    abilities::on_enter(&dog, false, &strong, &mut them, f, Foe::Wild, &mut ev);
    assert_eq!(them.stages[0], -1, "{ev:?}");
    assert!(ev[0]["text"].as_str().unwrap().contains("Intimidate"));
    // Every ability the engine plays has a name.
    for a in abilities::PLAYED {
        assert!(!abilities::title(a).is_empty());
    }
}

#[test]
fn weather_lasts_five_turns() {
    let mut rng = Rng::seeded(8);
    let (mut a, mut b) = (mon("squirtle", 20, 0, &mut rng), mon("charmander", 20, 0, &mut rng));
    let (mut sa, mut sb, mut f) = (Side::default(), Side::default(), Field::default());
    let mut ev = vec![];
    use_move(&mut a, &mut sa, &mut b, &mut sb, &mut f, "rain-dance", true, true, Foe::Wild, &mut rng, &mut ev);
    assert_eq!(f.weather, "rain");
    for _ in 0..4 {
        weather_tick(&mut f, &mut ev);
    }
    assert_eq!(f.weather, "rain");
    weather_tick(&mut f, &mut ev);
    assert_eq!(f.weather, "");
    assert_eq!(ev.last().unwrap()["text"], "The rain stopped.");
}

#[test]
fn the_wild_side_picks_a_sensible_move() {
    let mut rng = Rng::seeded(9);
    let mut sq = mon("squirtle", 20, 0, &mut rng);
    sq.moves = vec![("tackle".into(), 35), ("water-gun".into(), 200), ("growl".into(), 40)];
    let ch = mon("charmander", 20, 0, &mut rng);
    let picks: Vec<String> = (0..100).map(|_| pick_move(&mut sq, &Side::default(), &ch, &Side::default(), &Field::default(), &mut rng)).collect();
    let water = picks.iter().filter(|k| *k == "water-gun").count();
    assert!(water > 60, "mostly Water Gun against a Fire type: {water}");
    assert!(picks.iter().any(|k| k != "water-gun"), "but not always");
}

#[test]
fn the_new_moves_of_release_11b() {
    let mut rng = Rng::seeded(11);
    let field0 = Field::default();
    // Protect: the other side's attack stops; a second Protect in a row usually fails.
    let (mut a, mut b) = (mon("machop", 30, 0, &mut rng), mon("rattata", 30, 0, &mut rng));
    let (mut sa, mut sb) = (Side::default(), Side::default());
    let mut f = field0.clone();
    let mut ev = vec![];
    use_move(&mut a, &mut sa, &mut b, &mut sb, &mut f, "protect", true, true, Foe::Trainer, &mut rng, &mut ev);
    assert!(sa.protect);
    let hp = a.hp;
    use_move(&mut b, &mut sb, &mut a, &mut sa, &mut f, "tackle", false, false, Foe::Trainer, &mut rng, &mut ev);
    assert_eq!(a.hp, hp, "protected");
    // Reflect halves physical hits on the side that set it.
    let mut hits = |f: &Field, rng: &mut Rng| (0..400).map(|_| damage_to(&b, &Side::default(), &a, &Side::default(), f, mv("tackle").unwrap(), 1.0, 0, rng).0).sum::<u32>();
    let plain = hits(&field0, &mut rng);
    let mut fr = field0.clone();
    fr.reflect[0] = 5;
    let screened = hits(&fr, &mut rng);
    assert!(f64::from(screened) < f64::from(plain) * 0.6, "{plain} vs {screened}");
    // Traps: Stealth Rock hurts by type on the way in; a Flying type ignores Spikes but not the rocks.
    let mut ft = field0.clone();
    ft.rocks[0] = true;
    ft.spikes[0] = 1;
    let mut charizard = mon("charizard", 40, 0, &mut rng);
    let mut ev = vec![];
    let full = charizard.hp;
    on_entry(&mut charizard, &mut Side::default(), &mut ft, 0, true, Foe::Trainer, &mut ev);
    assert_eq!(charizard.hp, full - full / 2, "Fire/Flying: 4× from the rocks, no spikes");
    // A one-hit knockout never works on a higher level.
    let (mut lo, mut hi) = (mon("krabby", 20, 0, &mut rng), mon("rattata", 25, 0, &mut rng));
    let mut ev = vec![];
    use_move(&mut lo, &mut Side::default(), &mut hi, &mut Side::default(), &mut field0.clone(), "guillotine", true, true, Foe::Trainer, &mut rng, &mut ev);
    assert!(hi.hp > 0);
    // Trick Room: the slower first.
    let (fast, slow) = (mon("rattata", 30, 0, &mut rng), mon("geodude", 30, 0, &mut rng));
    let mut tr = field0.clone();
    assert!(goes_first(&fast, &Side::default(), "tackle", &slow, &Side::default(), "tackle", &field0, &mut rng));
    tr.trick_room = 3;
    assert!(!goes_first(&fast, &Side::default(), "tackle", &slow, &Side::default(), "tackle", &tr, &mut rng));
    // Counter returns twice the physical damage taken this turn.
    let (mut c, mut d) = (mon("machop", 30, 0, &mut rng), mon("rattata", 30, 0, &mut rng));
    let (mut sc, mut sd) = (Side::default(), Side::default());
    let mut ev = vec![];
    use_move(&mut d, &mut sd, &mut c, &mut sc, &mut field0.clone(), "tackle", false, true, Foe::Trainer, &mut rng, &mut ev);
    let taken = sc.hurt_phys;
    let before = d.hp;
    use_move(&mut c, &mut sc, &mut d, &mut sd, &mut field0.clone(), "counter", true, false, Foe::Trainer, &mut rng, &mut ev);
    assert!(taken == 0 || before - d.hp == (taken * 2).min(before), "{taken} {before} {}", d.hp);
    // Low Kick: heavier targets take more.
    let geo = mon("geodude", 30, 0, &mut rng);
    let pid = mon("pidgey", 30, 0, &mut rng);
    assert!(varied_power("weight", &c, &Side::default(), &geo, &Side::default(), &field0) > varied_power("weight", &c, &Side::default(), &pid, &Side::default(), &field0));
}
