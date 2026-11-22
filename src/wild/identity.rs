//! Who a Pokémon is (release 13b): gender, size, personality, its original trainer. (Split out of src/wild.rs in release 18l; nothing in it changed.)

use super::*;

// ---------------------------------------------------------------- who a Pokémon is (release 13b)

/// Hidden abilities in the wild: 1 in this many (the owner, 22 Nov 2026).
pub const HIDDEN_ABILITY_ODDS: u32 = 150;
/// The personalities a Pokémon can have, and the title it goes by ("Pikachu the Joyful"), after the games' marks.
pub const PERSONALITIES: [(&str, &str); 28] = [
    ("rowdy", "the Rowdy"), ("absent-minded", "the Spacey"), ("jittery", "the Anxious"), ("excited", "the Giddy"), ("charismatic", "the Radiant"),
    ("calm", "the Serene"), ("intense", "the Feisty"), ("zoned-out", "the Daydreamer"), ("joyful", "the Joyful"), ("angry", "the Furious"),
    ("smiley", "the Beaming"), ("teary", "the Teary-Eyed"), ("upbeat", "the Chipper"), ("peeved", "the Grumpy"), ("intellectual", "the Scholar"),
    ("ferocious", "the Rampaging"), ("crafty", "the Opportunist"), ("scowling", "the Stern"), ("kindly", "the Kindhearted"), ("flustered", "the Easily Flustered"),
    ("pumped-up", "the Driven"), ("zero-energy", "the Apathetic"), ("prideful", "the Arrogant"), ("unsure", "the Reluctant"), ("humble", "the Humble"),
    ("thorny", "the Pompous"), ("vigor", "the Lively"), ("slump", "the Worn-Out"),
];
pub(crate) const CHARACTERISTICS: [[&str; 5]; 6] = [
    ["Loves to eat", "Takes plenty of siestas", "Nods off a lot", "Scatters things often", "Likes to relax"],
    ["Proud of its power", "Likes to thrash about", "A little quick tempered", "Likes to fight", "Quick tempered"],
    ["Sturdy body", "Capable of taking hits", "Highly persistent", "Good endurance", "Good perseverance"],
    ["Highly curious", "Mischievous", "Thoroughly cunning", "Often lost in thought", "Very finicky"],
    ["Strong willed", "Somewhat vain", "Strongly defiant", "Hates to lose", "Somewhat stubborn"],
    ["Likes to run", "Alert to sounds", "Impetuous and silly", "Somewhat of a clown", "Quick to flee"],
];
pub(crate) fn mid() -> u8 {
    128
}
/// "f" for the first `rate` eighths, "m" for the rest, "" for a genderless kind (rate −1).
pub(crate) fn roll_gender(rate: i32, eighth: u32) -> &'static str {
    match rate {
        r if r < 0 => "",
        r if (eighth as i32) < r => "f",
        _ => "m",
    }
}
pub(crate) fn scaled(base: u32, by: u8) -> u32 {
    (f64::from(base) * (0.8 + 0.4 * f64::from(by) / 255.0)).round() as u32
}
/// XXS to XXL, as the games show sizes.
pub fn size_class(size: u8) -> &'static str {
    match size {
        0 => "XXS",
        1..=30 => "XS",
        31..=95 => "S",
        96..=160 => "M",
        161..=224 => "L",
        225..=254 => "XL",
        255 => "XXL",
    }
}
/// The characteristic, from the highest hidden strength (ties broken from its number, in the games' stat order
/// HP, Attack, Defense, Speed, Sp. Atk, Sp. Def) and that strength's value.
pub(crate) fn characteristic(ivs: &[u32; 6], id: u64) -> &'static str {
    // Our stat order is HP, Attack, Defense, Sp. Atk, Sp. Def, Speed; the games' rows are HP, Atk, Def, SpA, SpD, Spe.
    let order = [0usize, 1, 2, 5, 3, 4];
    let best = ivs.iter().copied().max().unwrap_or(0);
    let start = (engine::mix(id ^ 0xC4A2) % 6) as usize;
    let stat = (0..6).map(|k| order[(start + k) % 6]).find(|&i| ivs[i] == best).unwrap_or(0);
    CHARACTERISTICS[stat][(best % 5) as usize]
}
/// The games' judge, for each hidden strength.
pub(crate) fn judge(iv: u32) -> &'static str {
    match iv {
        31 => "Best",
        30 => "Fantastic",
        26..=29 => "Very Good",
        16..=25 => "Pretty Good",
        1..=15 => "Decent",
        _ => "No Good",
    }
}
/// Its ID number, six digits from its own number.
pub fn id_no(id: u64) -> String {
    format!("{:06}", engine::mix(id ^ 0x1D) % 1_000_000)
}
/// The picture to show: its cosmetic form's, the female one where the kind looks different, or its kind's.
pub fn pic(m: &Mon) -> String {
    let s = m.data();
    if let Some(f) = s.forms.iter().find(|f| f.key == m.form) {
        return f.img.clone();
    }
    if m.gender == "f" && s.gdiff && s.id < 10_000 {
        return format!("female/{}", s.id);
    }
    s.id.to_string()
}
pub(crate) fn form_name(m: &Mon) -> String {
    m.data().forms.iter().find(|f| f.key == m.form).map(|f| f.name.clone()).unwrap_or_default()
}
/// A gender-only evolution only for that gender.
pub(crate) fn gender_ok(e: &Evo, m: &Mon) -> bool {
    e.gender.is_empty() || e.gender == m.gender
}
/// Who a Pokémon it already had is, decided once from its own number (save version 5).
pub(crate) fn give_identity(m: &mut Mon, trainer: &str) {
    let Some(s) = species(&m.sp) else { return };
    let h = |salt: u64| engine::mix(m.id ^ salt ^ (m.caught as u64).rotate_left(17));
    m.gender = roll_gender(s.gender_rate, (h(0x6E) % 8) as u32).to_string();
    if m.gender == "f" && !s.female_form.is_empty() && species(&s.female_form).is_some() {
        m.sp = s.female_form.clone();
    }
    m.size = ((h(0x51) % 129) + (h(0x52) % 128)) as u8;
    m.heft = (u64::from(m.size) / 2 + (h(0x57) % 65) + (h(0x58) % 64)) as u8;
    m.pers = (h(0x9E) % PERSONALITIES.len() as u64) as u8;
    if !s.forms.is_empty() {
        m.form = s.forms[(h(0xF0) % s.forms.len() as u64) as usize].key.clone();
    }
    if m.ot.is_empty() {
        m.ot = trainer.to_string();
    }
}
/// The trainer names one of their Pokémon (up to 12 letters, numbers, spaces and - ' .); "" gives it back its kind's name.
pub fn set_nickname(save: &mut Save, id: u64, name: &str) -> Out {
    let name = name.split_whitespace().collect::<Vec<_>>().join(" ");
    if name.chars().count() > 12 {
        return Err("Nicknames can be up to 12 characters.".into());
    }
    if !name.chars().all(|c| c.is_alphanumeric() || " -'.♂♀".contains(c)) {
        return Err("Nicknames can use letters, numbers, spaces and - ' . only.".into());
    }
    let m = save.mon_mut(id).ok_or("That Pokémon isn't yours.")?;
    let kind = m.data().name.clone();
    m.nick = if name == kind { String::new() } else { name };
    let text = if m.nick.is_empty() { format!("Nickname removed. It's called {kind} again.") } else { format!("{kind} is now called {}.", m.nick) };
    Ok(vec![json!({ "t": "text", "text": text })])
}

#[cfg(test)]
mod identity_tests {
    use super::*;

    #[test]
    fn every_pokemon_is_someone() {
        let mut rng = Rng::seeded(5);
        let (mut f, mut n) = (0, 0);
        for _ in 0..4000 {
            let m = Mon::new("pikachu", 10, false, &mut rng);
            n += 1;
            f += u32::from(m.gender == "f");
            assert!(matches!(m.gender.as_str(), "m" | "f"));
        }
        assert!((1700..2300).contains(&f), "Pikachu are half female: {f} of {n}");
        assert_eq!(Mon::new("magnemite", 10, false, &mut rng).gender, "", "Magnemite has no gender");
        assert!((0..50).all(|_| Mon::new("nidoran-f", 5, false, &mut rng).gender == "f"));
        assert!((0..50).all(|_| Mon::new("tauros", 5, false, &mut rng).gender == "m"));
        // A female Meowstic is Meowstic's female form; Unown are born with a letter.
        let girls: Vec<Mon> = (0..60).map(|_| Mon::new("meowstic", 30, false, &mut rng)).filter(|m| m.gender == "f").collect();
        assert!(!girls.is_empty() && girls.iter().all(|m| m.sp == "meowstic-female"));
        let u = Mon::new("unown", 10, false, &mut rng);
        assert!(!u.form.is_empty() && pic(&u).starts_with("201"));
        // Size: its own height and weight, within ×0.8–×1.2 of its kind's; weight counts for Low Kick.
        let s = species("snorlax").unwrap();
        for _ in 0..200 {
            let m = Mon::new("snorlax", 30, false, &mut rng);
            assert!(m.weight() >= s.weight * 8 / 10 && m.weight() <= s.weight * 12 / 10 + 1);
        }
        assert_eq!(size_class(0), "XXS");
        assert_eq!(size_class(255), "XXL");
        assert!(!Mon::new("pidgey", 5, false, &mut rng).characteristic().is_empty());
    }

    #[test]
    fn gender_only_evolutions_and_the_old_pokemon() {
        let mut rng = Rng::seeded(6);
        let mut s = Save::default();
        set_character(&mut s, "ash", "Red", 1).unwrap();
        choose_starter(&mut s, "charmander", 1, &mut rng).unwrap();
        let kirlia = |g: &str, rng: &mut Rng| { let mut m = Mon::new("kirlia", 25, false, rng); m.gender = g.into(); m };
        let (he, _) = s.add_mon(kirlia("m", &mut rng));
        let (she, _) = s.add_mon(kirlia("f", &mut rng));
        let dawn = |m: &Mon| m.data().evolves.iter().any(|e| e.kind == "item" && e.item == "dawn-stone" && gender_ok(e, m));
        assert!(dawn(s.mon(he).unwrap()), "a male Kirlia can become Gallade");
        assert!(!dawn(s.mon(she).unwrap()), "a female Kirlia can't");
        // An old save: every Pokémon gets who it is, once, the same every time.
        let mut old = s.clone();
        old.v = 4;
        for m in old.mons.iter_mut() {
            m.gender.clear();
            m.pers = 0;
            m.ot.clear();
        }
        let mut again = old.clone();
        upgrade(&mut old);
        upgrade(&mut again);
        assert!(old.mons.iter().all(|m| !m.gender.is_empty() && m.ot == "Red"));
        assert_eq!(old.mons.iter().map(|m| (m.gender.clone(), m.size, m.pers)).collect::<Vec<_>>(), again.mons.iter().map(|m| (m.gender.clone(), m.size, m.pers)).collect::<Vec<_>>());
        // Nicknames.
        let id = old.party[0];
        set_nickname(&mut old, id, "Blaze").unwrap();
        assert_eq!(old.mon(id).unwrap().call(), "Blaze");
        assert!(set_nickname(&mut old, id, "A name far too long").is_err());
        set_nickname(&mut old, id, "").unwrap();
        assert_eq!(old.mon(id).unwrap().call(), "Charmander");
    }

    #[test]
    fn attract_needs_opposite_genders() {
        let mut rng = Rng::seeded(8);
        let mut field = engine::Field::default();
        let mut a = Mon::new("clefairy", 30, false, &mut rng);
        let mut b = Mon::new("rattata", 30, false, &mut rng);
        a.moves = vec![("attract".into(), 15)];
        for (ga, gb, works) in [("f", "m", true), ("m", "m", false), ("f", "", false)] {
            a.gender = ga.into();
            b.gender = gb.into();
            let (mut sa, mut sb) = (engine::Side::default(), engine::Side::default());
            let mut ev = vec![];
            engine::use_move(&mut a, &mut sa, &mut b, &mut sb, &mut field, "attract", true, true, engine::Foe::Wild, &mut rng, &mut ev);
            assert_eq!(sb.infatuated, works, "{ga} on {gb}: {ev:?}");
        }
    }
}
