//! DNA (release 13d). (Split out of src/wild.rs in release 18l; nothing in it changed.)

use super::*;

// ---------------------------------------------------------------- DNA (release 13d)

pub(crate) static DNA_BIRTHS: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(0);
/// A newborn's DNA: two 64-bit halves from the system's secure randomness (so the game's own random numbers, and with
/// them every battle and encounter, are untouched), each mixed with a count of every birth since the server started.
pub(crate) fn birth_dna(_rng: &mut Rng) -> String {
    use rand_core::{OsRng, RngCore};
    let n = DNA_BIRTHS.fetch_add(1, std::sync::atomic::Ordering::Relaxed);
    let a = engine::mix(OsRng.next_u64() ^ n.rotate_left(32));
    let b = engine::mix(OsRng.next_u64() ^ n.wrapping_mul(0x9E37_79B9_7F4A_7C15));
    format!("{a:016x}{b:016x}")
}
/// DNA for a Pokémon caught before DNA existed: worked out once from everything it already is (its number, when it
/// was caught, its kind, its hidden strengths, size, personality and nature), so it is the same however often asked.
pub fn dna_of_old(m: &Mon) -> String {
    let kind = m.sp.bytes().fold(0xcbf2_9ce4_8422_2325u64, |h, b| (h ^ u64::from(b)).wrapping_mul(0x0100_0000_01b3));
    let ivs = m.ivs.iter().fold(0u64, |h, v| h.wrapping_mul(37).wrapping_add(u64::from(*v)));
    let me = u64::from(m.size) | u64::from(m.heft) << 8 | u64::from(m.pers) << 16 | u64::from(m.shiny) << 24;
    let nat = m.nature.bytes().fold(7u64, |h, b| h.wrapping_mul(31).wrapping_add(u64::from(b)));
    let a = engine::mix(m.id ^ (m.caught as u64).rotate_left(21) ^ kind);
    let b = engine::mix(ivs ^ me.rotate_left(40) ^ nat ^ a.rotate_left(13));
    format!("{a:016x}{b:016x}")
}

#[cfg(test)]
mod dna_tests {
    use super::*;

    #[test]
    fn every_pokemon_has_its_own_dna() {
        let mut rng = Rng::seeded(1);
        let mut seen = std::collections::HashSet::new();
        for i in 0..5000 {
            let m = Mon::new(["pikachu", "magikarp", "unown", "meowstic"][i % 4], 10, i % 7 == 0, &mut rng);
            assert_eq!(m.dna.len(), 32);
            assert!(m.dna.bytes().all(|b| b.is_ascii_hexdigit()));
            assert!(seen.insert(m.dna.clone()), "two Pokémon share DNA");
        }
        // The same game random numbers twice still give different DNA.
        let (mut a, mut b) = (Rng::seeded(9), Rng::seeded(9));
        assert_ne!(Mon::new("pidgey", 5, false, &mut a).dna, Mon::new("pidgey", 5, false, &mut b).dna);
        // Old Pokémon get theirs once, always the same; evolving keeps it.
        let mut s = Save::default();
        set_character(&mut s, "ash", "Red", 1).unwrap();
        choose_starter(&mut s, "charmander", 1, &mut rng).unwrap();
        let mut old = s.clone();
        old.v = 5;
        for m in old.mons.iter_mut() {
            m.dna.clear();
        }
        let mut again = old.clone();
        upgrade(&mut old);
        upgrade(&mut again);
        assert!(old.mons.iter().all(|m| m.dna.len() == 32));
        assert_eq!(old.mons[0].dna, again.mons[0].dna);
        let before = old.mons[0].dna.clone();
        let id = old.mons[0].id;
        let mut ev = vec![];
        evolve(&mut old, id, "charmeleon", 0, &mut ev);
        assert_eq!(old.mons[0].sp, "charmeleon");
        assert_eq!(old.mons[0].dna, before, "evolving keeps its DNA");
    }
}
