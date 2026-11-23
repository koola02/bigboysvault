//! The secret places (release 16h) and the trainers who block them (release 18b: their teams). (Split out of src/wild.rs in release 18l; nothing in it changed.)

use super::*;

// ---------------------------------------------------------------- secret places (release 16h)
//
// The owner's plan (22 Nov 2026): three secret places in every region; Team Rocket (or, on the coast, a pirate crew of
// the game's own, the Blacktide Crew) blocking the way into one, all of whom must be beaten one on one; a story in
// another; one open only at night, at low tide, or once a puzzle is solved. Inside, Epic and rarer Pokémon turn up more
// often, and each place has a featured Legendary or Mythical Pokémon. The owner: "the nine picks shouldnt be locked,
// there must be an engine that randomizes them within the game but they must stay aligned within the biome and any story
// connected in it must perfectly be consistent". So each place's pick comes from the Legendary and Mythical Pokémon of
// its region's generations whose types belong to the place, drawn for each trainer from their own seed, and it stays
// the same until they catch it; then the place draws another (never the same one twice running). Every line of the
// story is filled in from the picked Pokémon's own record (its name, its kind, its type and its Pokédex entry), so the
// story always matches the Pokémon that appears.
//
// Release 23a (the owner, 23 Nov 2026: "continue with Regions 4–6 ... three secret places and lore"): the Frostveil
// Tundra's Frostfang Camp (the Frostfang Poachers, a crew of the game's own), Aurora Shrine (a story) and Moonfrost
// Hollow (at night); Duskmire Marsh's Hollowgrave Manor (the Mirewraith Gang, smugglers dressed as ghosts), Lantern Isle
// (a puzzle: light the lanterns in order) and the Drowned Bell (at night); Voltaris City's Reactor Core (Team Rocket,
// back for the city's power), the Genesis Vault (a puzzle: wake the lab's terminals in order) and Platform Zero (a
// story, down in the subway).

/// A secret place: its id (an area of the data, `secret`), name, region (0, 1, 2), how it opens (blockade, story,
/// night, tide, puzzle), the types its featured Pokémon may have, the featured Pokémon's level, the trainers who block
/// it, and the Trainer Level it asks for.
pub struct Secret {
    pub id: &'static str,
    pub name: &'static str,
    pub region: usize,
    pub kind: &'static str,
    pub types: &'static [&'static str],
    pub level: u32,
    pub trainers: &'static [&'static str],
    pub unlock: u32,
}
pub const SECRETS: [Secret; 18] = [
    Secret { id: "old_mill", name: "Old Mill Hideout", region: 0, kind: "blockade", types: &["water", "electric", "ice"], level: 40, trainers: &["rocket_mill_1", "rocket_mill_2", "rocket_mill_3"], unlock: 8 },
    Secret { id: "clockwork_grove", name: "Clockwork Grove", region: 0, kind: "story", types: &["psychic", "grass", "fairy", "bug"], level: 40, trainers: &[], unlock: 8 },
    Secret { id: "starfall_meadow", name: "Starfall Meadow", region: 0, kind: "night", types: &["flying", "fairy", "psychic"], level: 40, trainers: &[], unlock: 8 },
    Secret { id: "ember_sanctum", name: "Ember Sanctum", region: 1, kind: "blockade", types: &["fire", "rock", "ground", "steel"], level: 50, trainers: &["rocket_sanctum_1", "rocket_sanctum_2", "rocket_sanctum_3"], unlock: 15 },
    Secret { id: "wishing_spring", name: "Wishing Spring", region: 1, kind: "story", types: &["water", "psychic", "fairy"], level: 50, trainers: &[], unlock: 15 },
    Secret { id: "mirror_halls", name: "Mirror Halls", region: 1, kind: "puzzle", types: &["psychic", "ghost", "dark", "ice", "steel"], level: 50, trainers: &[], unlock: 15 },
    Secret { id: "blacktide_cove", name: "Blacktide Cove", region: 2, kind: "blockade", types: &["water", "dark", "flying", "electric"], level: 60, trainers: &["pirate_deckhand", "pirate_gunner", "pirate_captain"], unlock: 25 },
    Secret { id: "silent_lighthouse", name: "Silent Lighthouse", region: 2, kind: "puzzle", types: &["psychic", "fairy", "normal", "dragon", "fire"], level: 60, trainers: &[], unlock: 25 },
    Secret { id: "diamond_grotto", name: "Diamond Grotto", region: 2, kind: "tide", types: &["rock", "ground", "steel", "fairy"], level: 60, trainers: &[], unlock: 25 },
    Secret { id: "frostfang_camp", name: "Frostfang Camp", region: 3, kind: "blockade", types: &["ice", "dark", "fighting", "ghost"], level: 62, trainers: &["poacher_trapper", "poacher_hunter", "poacher_boss"], unlock: 40 },
    Secret { id: "aurora_shrine", name: "Aurora Shrine", region: 3, kind: "story", types: &["psychic", "fairy", "steel", "dragon"], level: 62, trainers: &[], unlock: 40 },
    Secret { id: "moonfrost_hollow", name: "Moonfrost Hollow", region: 3, kind: "night", types: &["ice", "electric", "flying", "normal"], level: 62, trainers: &[], unlock: 40 },
    Secret { id: "hollowgrave_manor", name: "Hollowgrave Manor", region: 4, kind: "blockade", types: &["poison", "ghost", "dark", "fighting"], level: 64, trainers: &["wraith_lookout", "wraith_smuggler", "wraith_boss"], unlock: 55 },
    Secret { id: "lantern_isle", name: "Lantern Isle", region: 4, kind: "puzzle", types: &["fairy", "grass", "psychic", "normal"], level: 64, trainers: &[], unlock: 55 },
    Secret { id: "drowned_bell", name: "Drowned Bell", region: 4, kind: "night", types: &["dragon", "electric", "fighting", "ghost"], level: 64, trainers: &[], unlock: 55 },
    Secret { id: "reactor_core", name: "Reactor Core", region: 5, kind: "blockade", types: &["electric", "fire", "ice", "flying"], level: 66, trainers: &["rocket_core_1", "rocket_core_2", "rocket_core_3"], unlock: 70 },
    Secret { id: "genesis_vault", name: "Genesis Vault", region: 5, kind: "puzzle", types: &["psychic", "steel", "rock", "ice"], level: 66, trainers: &[], unlock: 70 },
    Secret { id: "platform_zero", name: "Platform Zero", region: 5, kind: "story", types: &["water", "ground", "dragon", "grass"], level: 66, trainers: &[], unlock: 70 },
];
pub fn secret(id: &str) -> Option<&'static Secret> {
    SECRETS.iter().find(|s| s.id == id)
}
/// The generations of each region's Pokémon.
pub fn region_gens(region: usize) -> &'static [u32] {
    match region {
        0 => &[1, 2],
        1 => &[3, 4],
        2 => &[5, 6],
        3 => &[7, 8],
        4 => &[9],
        _ => &[1, 2, 3],
    }
}


/// A trainer who blocks a secret place. Their team (release 18b): the ones in `team` first, their ace (`mon`) last.
pub struct Blocker {
    pub id: &'static str,
    pub name: &'static str,
    pub secret: &'static str,
    pub mon: &'static str,
    pub level: u32,
    pub team: &'static [(&'static str, u32)],
    pub before: &'static str,
    pub after: &'static str,
}
pub const BLOCKERS: [Blocker; 18] = [
    Blocker { id: "rocket_mill_1", name: "Team Rocket Grunt", secret: "old_mill", mon: "arbok", level: 22, team: &[("raticate", 20)], before: "This mill is Team Rocket property now. Scram, or my Arbok will make you!", after: "Ugh... Fine, go on. The others won't be so easy." },
    Blocker { id: "rocket_mill_2", name: "Team Rocket Grunt", secret: "old_mill", mon: "golbat", level: 22, team: &[("koffing", 19), ("ekans", 19)], before: "Something is hiding behind the waterwheel, and the boss wants it. You won't get in my way!", after: "How did a kid beat me? The Admin will deal with you." },
    Blocker { id: "rocket_mill_3", name: "Team Rocket Admin", secret: "old_mill", mon: "houndoom", level: 24, team: &[("grimer", 21), ("raticate", 21), ("koffing", 22)], before: "So you're the one causing trouble. Team Rocket doesn't give up what it finds!", after: "Team Rocket is blasting off... Keep the old mill, then. We'll be back!" },
    Blocker { id: "rocket_sanctum_1", name: "Team Rocket Grunt", secret: "ember_sanctum", mon: "mightyena", level: 30, team: &[("stunky", 28), ("croagunk", 29)], before: "The sanctum's flame will power our new machine. Turn around!", after: "My Mightyena... Go on, if you can stand the heat." },
    Blocker { id: "rocket_sanctum_2", name: "Team Rocket Grunt", secret: "ember_sanctum", mon: "skuntank", level: 34, team: &[("sableye", 30), ("glameow", 30), ("seviper", 31)], before: "Nobody gets past me. Skuntank, show them!", after: "Phew... That's it, I'm calling the Admin." },
    Blocker { id: "rocket_sanctum_3", name: "Team Rocket Admin", secret: "ember_sanctum", mon: "honchkrow", level: 35, team: &[("crawdaunt", 31), ("houndoom", 31), ("sharpedo", 32), ("absol", 33)], before: "You followed us all the way up here? Then you'll leave the way you came!", after: "The flame wasn't worth this. Team Rocket, pull out!" },
    Blocker { id: "pirate_deckhand", name: "Blacktide Deckhand", secret: "blacktide_cove", mon: "basculin", level: 40, team: &[("frillish", 38), ("carracosta", 39), ("scraggy", 39)], before: "Arr, this cove belongs to the Blacktide Crew! Walk the plank, landlubber!", after: "Ye fight like a sea storm. The gunner'll stop ye!" },
    Blocker { id: "pirate_gunner", name: "Blacktide Gunner", secret: "blacktide_cove", mon: "clawitzer", level: 41, team: &[("swanna", 39), ("seismitoad", 40), ("barbaracle", 40), ("malamar", 40)], before: "The Captain's treasure stays buried. Clawitzer, fire!", after: "Out of shots... The Captain won't be pleased." },
    Blocker { id: "pirate_captain", name: "Blacktide Captain", secret: "blacktide_cove", mon: "krookodile", level: 44, team: &[("liepard", 41), ("galvantula", 41), ("jellicent", 42), ("zoroark", 42)], before: "So, a young trainer wants my cove. Win, and the chart is yours. Lose, and swim home!", after: "A fair fight, fairly lost. The chart is yours, sailor. Mind what sleeps in the deep pool." },
    Blocker { id: "poacher_trapper", name: "Frostfang Trapper", secret: "frostfang_camp", mon: "sneasler", level: 50, team: &[("weavile", 48), ("mamoswine", 48)], before: "These traps are Frostfang property. Anything that walks into them is ours, Pokémon or kid!", after: "Ow... My traps never caught anything that bit back like that. The Hunter will stop you." },
    Blocker { id: "poacher_hunter", name: "Frostfang Hunter", secret: "frostfang_camp", mon: "ursaluna", level: 52, team: &[("beartic", 50), ("houndoom", 50), ("arctozolt", 51)], before: "We've got cages full of rare Pokémon to sell down south. You're not letting them out!", after: "Fine, fine! The Boss won't go so easy on you." },
    Blocker { id: "poacher_boss", name: "Frostfang Boss", secret: "frostfang_camp", mon: "grimmsnarl", level: 54, team: &[("obstagoon", 52), ("thievul", 52), ("arctovish", 53), ("lycanroc", 53)], before: "Something big sleeps under this camp's snow, and it'll fetch more than every cage put together. You won't take it from me!", after: "Keep your snow, then. We're leaving, and the cages stay open. Happy now?" },
    Blocker { id: "wraith_lookout", name: "Mirewraith Lookout", secret: "hollowgrave_manor", mon: "mabosstiff", level: 62, team: &[("grafaiai", 60), ("houndstone", 60)], before: "Woooo! Turn back! This manor is haunted! ...Why aren't you scared?", after: "Okay, it's not really haunted. It's just us. Don't tell the Smuggler I told you." },
    Blocker { id: "wraith_smuggler", name: "Mirewraith Smuggler", secret: "hollowgrave_manor", mon: "kingambit", level: 64, team: &[("bombirdier", 62), ("brambleghast", 62), ("toxicroak", 63)], before: "We dress up as ghosts so the townsfolk keep away from our stash. It works on everyone. Well, almost everyone.", after: "So much for the costumes. The Boss is inside. At least his ghost Pokémon are real." },
    Blocker { id: "wraith_boss", name: "Mirewraith Boss", secret: "hollowgrave_manor", mon: "gholdengo", level: 66, team: &[("spiritomb", 64), ("houndstone", 64), ("toedscruel", 65), ("mismagius", 65)], before: "You got past my ghosts? Then meet the real thing. Nobody steals from the Mirewraith Gang!", after: "Take the manor. Something in the cellar kept moving our crates around anyway. Something we didn't bring." },
    Blocker { id: "rocket_core_1", name: "Team Rocket Grunt", secret: "reactor_core", mon: "electrode", level: 76, team: &[("magneton", 74), ("weezing", 74)], before: "Team Rocket is plugging into the city's power, and you're not unplugging us!", after: "Zapped... Go on. The next one has more voltage." },
    Blocker { id: "rocket_core_2", name: "Team Rocket Grunt", secret: "reactor_core", mon: "houndoom", level: 78, team: &[("crobat", 76), ("arbok", 76), ("muk", 77)], before: "We drained the Gigawatt Plant for a reason. The Admin says there's something alive in that reactor!", after: "I told the Admin a kid would show up. Nobody listens to me." },
    Blocker { id: "rocket_core_3", name: "Team Rocket Admin", secret: "reactor_core", mon: "tyranitar", level: 80, team: &[("nidoking", 78), ("nidoqueen", 78), ("magneton", 79), ("persian", 79)], before: "The valley, the highlands, and now the city. Team Rocket never gives up. Once we bottle that reactor's power, no Hearth can stop us!", after: "Team Rocket is blasting off again! Keep your city's lights, then." },
];
pub fn blocker(id: &str) -> Option<&'static Blocker> {
    BLOCKERS.iter().chain(GYM_TRAINERS.iter()).chain(ARENA_LADDER.iter()).chain(STORY_TRAINERS.iter()).find(|b| b.id == id)
}
impl Blocker {
    /// How a line names them: "the Team Rocket Grunt" (a secret place's), "Hearthwarden Maren" (a gym's).
    pub fn the(&self) -> String {
        if self.secret.is_empty() { self.name.to_string() } else { format!("the {}", self.name) }
    }
    pub fn the_cap(&self) -> String {
        if self.secret.is_empty() { self.name.to_string() } else { format!("The {}", self.name) }
    }
}

/// Low tide on the coast (release 16h): fifteen minutes of every game hour, after the half hour, a sandbar shows.
pub fn is_low_tide(now: i64) -> bool {
    (1800..2700).contains(&now.rem_euclid(DAY_SECS))
}

/// The Legendary and Mythical Pokémon a secret place may feature: of its region's generations, a type the place has,
/// not a Mega or another form (by number order, so the draw is the same everywhere).
pub fn secret_candidates(sec: &Secret) -> Vec<&'static Species> {
    let gens = region_gens(sec.region);
    let mut list: Vec<&'static Species> = DATA
        .species
        .values()
        .filter(|s| (s.legend || s.myth) && gens.contains(&s.gen) && s.mega.is_empty() && (!s.slug.contains('-') || s.slug == "ho-oh"))
        .filter(|s| s.types.iter().any(|t| sec.types.contains(&t.as_str())))
        .collect();
    list.sort_by_key(|s| s.id);
    list
}
/// This trainer's featured Pokémon at a secret place: drawn from their own seed and the place's round; never the same
/// one twice running when there is a choice.
pub fn secret_pick(save: &Save, sec: &Secret) -> Option<&'static Species> {
    let list = secret_candidates(sec);
    if list.is_empty() {
        return None;
    }
    let draw = |round: u32| -> usize {
        let mut h: u64 = 0xcbf2_9ce4_8422_2325;
        for b in format!("{}|{}|{}|{}", save.started, save.name, sec.id, round).bytes() {
            h ^= u64::from(b);
            h = h.wrapping_mul(0x0100_0000_01b3);
        }
        (h % list.len() as u64) as usize
    };
    let round = save.secret_round.get(sec.id).copied().unwrap_or(0);
    let mut i = draw(round);
    if round > 0 && list.len() > 1 && i == draw(round - 1) {
        i = (i + 1 + (round as usize % (list.len() - 1))) % list.len();
        if i == draw(round - 1) {
            i = (i + 1) % list.len();
        }
    }
    Some(list[i])
}

/// What a type feels like when its Pokémon is near (for the stories).
pub(crate) fn type_feel(t: &str) -> &'static str {
    match t {
        "fire" => "the air shimmers with heat",
        "water" => "the water ripples though there is no wind",
        "electric" => "your hair stands on end and the air crackles",
        "ice" => "your breath turns to frost",
        "psychic" => "a calm voice speaks inside your head",
        "grass" => "every leaf turns to watch you",
        "fairy" => "soft pink light dances in the air",
        "dragon" => "the ground trembles under something ancient",
        "ghost" => "the shadows lean the wrong way",
        "dark" => "the light dims around you",
        "steel" => "metal rings somewhere far off",
        "rock" => "pebbles roll uphill",
        "ground" => "the earth hums under your feet",
        "flying" => "a great wind sweeps past",
        "bug" => "a thousand wings whisper at once",
        "poison" => "a sweet, strange smell drifts by",
        "fighting" => "you feel watched by something very strong",
        _ => "everything goes very still",
    }
}
pub(crate) fn cap_first(s: &str) -> String {
    let mut c = s.chars();
    c.next().map(|f| f.to_uppercase().collect::<String>() + c.as_str()).unwrap_or_default()
}
/// A secret place's story, told with its featured Pokémon: hand-written for each place, its details taken from the
/// Pokémon's own record, so the story and the Pokémon always agree.
pub fn secret_story(sec: &Secret, s: &Species) -> Vec<String> {
    let name = &s.name;
    let kind = if s.genus.is_empty() { "Pokémon".to_string() } else { s.genus.clone() };
    let feel = type_feel(s.types.first().map_or("", |t| t.as_str()));
    let entry = s.entry.replace('\n', " ");
    let book = format!("The old books say: \"{entry}\"");
    let lines: Vec<String> = match sec.id {
        "old_mill" => vec![
            "With Team Rocket gone, the old mill is quiet. Its waterwheel has not turned in years.".into(),
            format!("Behind the wheel, in the dark of the millrace, {feel}."),
            format!("{name}, the {kind}, was hiding here all along. Team Rocket was after it!"),
            book,
            format!("Free at last, {name} wants to see the trainer who chased them away."),
        ],
        "clockwork_grove" => vec![
            "An old clock stands among the trees, its hands stopped at a minute to midnight.".into(),
            format!("You touch its face. The hands begin to turn backwards, and {feel}."),
            format!("Out of the turning light steps {name}, the {kind}."),
            book,
            format!("{name} looks at you as if it has waited a long time to meet you. It wants to see what you can do!"),
        ],
        "starfall_meadow" => vec![
            "Up on this hill the stars feel close enough to touch.".into(),
            "A star falls... and keeps falling, right toward you. It lands in the grass, soft as a feather.".into(),
            format!("The light fades, {feel}, and where it landed stands {name}, the {kind}."),
            book,
            format!("{name} turns to you, bright as the star it came with. It wants a battle!"),
        ],
        "ember_sanctum" => vec![
            "Team Rocket wanted the sanctum's flame. Now it burns on, as it has for a thousand years.".into(),
            format!("As you step close, the flame flares up and {feel}."),
            format!("From the heart of the fire comes {name}, the {kind}, keeper of this place."),
            book,
            format!("{name} will not let just anyone near the flame. Show it you are worthy!"),
        ],
        "wishing_spring" => vec![
            "A spring of perfectly still water, its floor glittering with old coins.".into(),
            format!("You toss in a coin of your own and make a wish. The surface stirs, and {feel}."),
            format!("From the bottom of the spring rises {name}, the {kind}!"),
            book,
            format!("It seems your wish was heard. {name} wants to know if you deserve it!"),
        ],
        "mirror_halls" => vec![
            "The last mirror turns, and every reflection in the hall lines up at once.".into(),
            format!("Your reflection steps away from you. It is not your reflection any more, and {feel}."),
            format!("Out of the glass comes {name}, the {kind}."),
            book,
            format!("{name} has watched you solve the mirrors. Now it wants to test you itself!"),
        ],
        "blacktide_cove" => vec![
            "The Blacktide Crew's chest holds no gold, only an old sea chart with one mark on it: the cove's deepest pool.".into(),
            format!("You kneel by the pool. The surface goes dark, and {feel}."),
            format!("Up from the deep rises {name}, the {kind}. The pirates never dared to wake it."),
            book,
            format!("{name} looks you over. It wants to see if you are braver than the pirates were!"),
        ],
        "silent_lighthouse" => vec![
            "The last note rings out. For the first time in years, the lighthouse shines again.".into(),
            format!("Its beam sweeps the sea and stops on the rocks below. There, {feel}."),
            format!("{name}, the {kind}, has come to the light!"),
            book,
            format!("{name} heard your song across the sea. It wants to meet the one who sang it!"),
        ],
        "diamond_grotto" => vec![
            "At low tide the grotto's walls glitter like a night sky full of stars.".into(),
            format!("In the deepest chamber, {feel}."),
            format!("From among the diamonds comes {name}, the {kind}!"),
            book,
            format!("The tide will turn soon. {name} wants its battle before the sea comes back!"),
        ],
        "frostfang_camp" => vec![
            "The poachers are gone and their cages hang open. Snow is already filling them.".into(),
            format!("Under the camp, deep in the drifts, {feel}."),
            format!("{name}, the {kind}, climbs out of the snow. This is what the poachers were digging for!"),
            book,
            format!("{name} shakes off the snow and looks you over. It wants to meet the one who chased the poachers off!"),
        ],
        "aurora_shrine" => vec![
            "A little shrine stands alone on the ice, older than Hoshiyuki and older than the snow.".into(),
            format!("The aurora bends down to touch its roof, and {feel}."),
            format!("Out of the falling light steps {name}, the {kind}."),
            book,
            format!("The shrine maidens say the aurora brings a guest once in a lifetime. {name} wants to know if you are worth the visit!"),
        ],
        "moonfrost_hollow" => vec![
            "Under the moon, the ice in the hollow glows silver and blue.".into(),
            format!("The glow gathers into a shape, and {feel}."),
            format!("{name}, the {kind}, stands where the light was."),
            book,
            format!("{name} only walks here on frozen nights. It wants a battle before the moon goes down!"),
        ],
        "hollowgrave_manor" => vec![
            "With the Mirewraith Gang gone, the manor's real ghosts can rest. Almost all of them.".into(),
            format!("Down in the cellar, behind the smugglers' crates, {feel}."),
            format!("{name}, the {kind}, has lived here all along. It was the one moving the crates!"),
            book,
            format!("{name} did not like all the noise upstairs. It wants a word with you. A battle, actually!"),
        ],
        "lantern_isle" => vec![
            "The fourth lantern catches, and all four burn the same soft blue as the will-o'-wisps.".into(),
            format!("Mist rolls off the pond and over the little isle, and {feel}."),
            format!("{name}, the {kind}, follows the lights home."),
            book,
            format!("{name} was lost in the fog for a long time. Now it wants to meet whoever lit the way!"),
        ],
        "drowned_bell" => vec![
            "At night, under the black water of the fen, the drowned bell rings once.".into(),
            format!("The water trembles with every ring, and {feel}."),
            format!("{name}, the {kind}, rises up beside the sunken bell tower."),
            book,
            format!("Whoever hears the bell must answer it. {name} wants its answer in a battle!"),
        ],
        "reactor_core" => vec![
            "Team Rocket is gone, and the reactor hums with a steady blue light again.".into(),
            format!("Behind the reactor's glass, something moves in the core. Then {feel}."),
            format!("{name}, the {kind}, has been sleeping in the city's power all along!"),
            book,
            format!("{name} is wide awake now, and full of power. It wants a battle!"),
        ],
        "genesis_vault" => vec![
            "The last terminal lights up, and the vault door slides open with a hiss.".into(),
            format!("Inside, a single capsule glows. Its glass is cracked from the inside, and {feel}."),
            format!("{name}, the {kind}, steps out of the capsule. The lab was keeping it here!"),
            book,
            format!("{name} has waited a long time for someone to open that door. It wants to test the one who did!"),
        ],
        "platform_zero" => vec![
            "Platform Zero is on no subway map. The clock over it has said 0:00 for fifty years.".into(),
            format!("A train that isn't there rumbles past. As it fades, {feel}."),
            format!("{name}, the {kind}, is waiting on the platform, as if for the last train."),
            book,
            format!("The last train never came, but you did. {name} wants to see where you're going!"),
        ],
        _ => vec![format!("{name}, the {kind}, appears!")],
    };
    lines.into_iter().map(|l| cap_first(&l)).collect()
}

/// Whether a secret place's featured Pokémon can be met now, and why not.
pub fn secret_ready(save: &Save, sec: &Secret, now: i64) -> Result<(), String> {
    if save.level() < sec.unlock && !save.pass {
        return Err(format!("Something stirs here, but it waits for a stronger trainer. Come back at Trainer Level {}.", sec.unlock));
    }
    match sec.kind {
        "blockade" if !sec.trainers.iter().all(|t| save.beaten.contains(*t)) => Err("Beat everyone guarding this place first.".into()),
        "night" if !is_night(now) => Err(match sec.id {
            "moonfrost_hollow" => "Only snow and shadow here. Come back at night, when the ice glows.",
            "drowned_bell" => "The fen is quiet. The bell only rings at night. Come back after dark.",
            _ => "Nothing here but grass and quiet. Come back at night, when the stars are out.",
        }
        .into()),
        "tide" if !is_low_tide(now) => Err("The sea fills the grotto. Come back at low tide.".into()),
        "puzzle" if !save.flags.contains(sec.id) => Err("Something here is waiting to be solved.".into()),
        _ => Ok(()),
    }
}

/// The story at a secret place (release 16h): its lines, told with this trainer's featured Pokémon, and whether a
/// battle can start now.
pub fn secret_tell(save: &Save, id: &str, now: i64) -> Out {
    let sec = secret(id).ok_or("There's nothing here.")?;
    let s = secret_pick(save, sec).ok_or("There's nothing here.")?;
    Ok(match secret_ready(save, sec, now) {
        Ok(()) => vec![json!({ "t": "story", "secret": sec.id, "lines": secret_story(sec, s), "ready": true, "sp": s.slug, "dex": s.id })],
        Err(why) => vec![json!({ "t": "story", "secret": sec.id, "lines": [why], "ready": false })],
    })
}

/// Battle a secret place's featured Pokémon (it can be caught by the usual rules).
pub fn secret_battle(save: &mut Save, id: &str, mon: u64, now: i64, rng: &mut Rng) -> Out {
    if save.battle.is_some() {
        return Err("Finish the battle first.".into());
    }
    let sec = secret(id).ok_or("There's nothing here.")?;
    secret_ready(save, sec, now)?;
    let s = secret_pick(save, sec).ok_or("There's nothing here.")?;
    let wild = Mon::new(&s.slug, legal_level(&s.slug, sec.level, rng), false, rng);
    let tier = tier_key(&sp_tier(s)).to_string();
    let text = format!("{} appeared!", s.name);
    start_special(save, wild, sec.id, &tier, mon, "", sec.id, json!({ "t": "appear", "sp": s.slug, "shiny": false, "tier": tier, "text": text }))
}

/// Battle a trainer who blocks a secret place: one on one, their single Pokémon against the one chosen.
pub fn challenge(save: &mut Save, id: &str, mon: u64, now: i64, rng: &mut Rng) -> Out {
    if save.battle.is_some() {
        return Err("Finish the battle first.".into());
    }
    let t = blocker(id).ok_or("There's nobody here to battle.")?;
    gym_ready(save, t.id)?;
    arena_ready(save, t.id)?;
    // Release 18g: once beaten, a rematch once a day, their team as strong as yours (for Trainer Exp.).
    let rematch = save.beaten.contains(t.id);
    if rematch && save.rematch.get(t.id) == Some(&game_day(now)) {
        return Err(format!("{} has battled you today already. Come back tomorrow!", t.the_cap()));
    }
    let top = save.party.iter().filter_map(|i| save.mon(*i)).map(|m| m.level).max().unwrap_or(5);
    let lift = if rematch { top.saturating_sub(t.level) } else { 0 };
    // Their whole team (release 18b): the first comes out, the rest wait; their ace comes last.
    let mut team: Vec<Mon> = t.team.iter().chain(std::iter::once(&(t.mon, t.level))).map(|(sp, lv)| { let (k, l) = legal_trainer_mon(sp, (*lv + lift).min(100)); Mon::new(&k, l, false, rng) }).collect();
    let first = team.remove(0);
    let s = first.data();
    let tier = tier_key(&sp_tier(s)).to_string();
    let n = team.len() + 1;
    let text = format!("{} sent out {}!", t.the_cap(), s.name);
    let appear = json!({ "t": "appear", "sp": first.sp, "shiny": false, "tier": tier, "text": text, "trainer": t.name, "team": n });
    let mut ev = start_special(save, first, t.secret, &tier, mon, t.id, "", appear)?;
    ev.insert(0, json!({ "t": "text", "text": format!("{} wants to battle with {n} Pokémon!", t.the_cap()) }));
    if let Some(b) = save.battle.as_mut() {
        b.bench = team;
    }
    Ok(ev)
}

pub(crate) fn start_special(save: &mut Save, wild: Mon, area: &str, tier: &str, mon: u64, npc: &str, legend: &str, appear: Value) -> Out {
    if !save.party.contains(&mon) {
        return Err("Choose a Pokémon from your team.".into());
    }
    let m = save.mon(mon).ok_or("Choose a Pokémon from your team.")?;
    if m.fainted() {
        return Err(format!("{} has fainted. Choose another Pokémon.", m.data().name));
    }
    let mine_name = m.data().name.clone();
    let mut ev = vec![appear];
    ev.push(json!({ "t": "send", "mon": mon, "text": format!("Go! {mine_name}!") }));
    let mut b = Battle { wild, area: area.into(), tier: tier.into(), mine: mon, me: Side::default(), foe: Side::default(), fought: vec![mon], runs: 0, turn: 0, must_switch: false, field: Field::default(), npc: npc.into(), legend: legend.into(), bench: vec![], foe_down: 0, foe_switched: false, opp: None, mega_used: false };
    let mine = save.mon(mon).expect("checked").clone();
    let fk = b.foe_kind();
    abilities::on_enter(&b.wild, false, &mine, &mut b.me, &mut b.field, fk, &mut ev);
    abilities::on_enter(&mine, true, &b.wild, &mut b.foe, &mut b.field, fk, &mut ev);
    save.battle = Some(b);
    save.pending = None;
    Ok(ev)
}

/// A puzzle solved at a secret place (the game checks the answer; only the puzzles' own flags can be set).
pub fn solve(save: &mut Save, id: &str) -> Out {
    let sec = secret(id).filter(|s| s.kind == "puzzle").ok_or("There's no puzzle here.")?;
    save.flags.insert(sec.id.to_string());
    Ok(vec![json!({ "t": "text", "text": "Solved!" })])
}

/// The secret places as the game sees them: which are open, who is beaten.
pub fn secrets_view(save: &Save, now: i64) -> Value {
    json!({
        "beaten": save.beaten, "flags": save.flags, "low_tide": is_low_tide(now),
        "places": SECRETS.iter().map(|s| json!({ "id": s.id, "name": s.name, "kind": s.kind, "unlock": s.unlock, "ready": secret_ready(save, s, now).is_ok() })).collect::<Vec<_>>(),
        "trainers": BLOCKERS.iter().chain(GYM_TRAINERS.iter()).chain(ARENA_LADDER.iter()).chain(STORY_TRAINERS.iter()).map(|b| json!({ "id": b.id, "name": b.name, "title": b.the_cap(), "gym": gym_of(b.id).map(|g| g.id), "arena": arena_of(b.id).map(|(a, i)| json!([a.id, i])), "secret": b.secret, "before": b.before, "after": b.after, "beaten": save.beaten.contains(b.id), "rematch": save.beaten.contains(b.id) && save.rematch.get(b.id) != Some(&game_day(now)) })).collect::<Vec<_>>(),
    })
}

/// Rarity chances in a secret place (the owner's plan: Epic and rarer more often, "not too high"): Epic 5.5%, Celestial
/// 1.75%, Divine 0.25%, the rest shared out among the others as everywhere. In ten-thousandths.
pub fn secret_chances() -> [u32; 8] {
    let base = rarity_chances();
    let mut v = [0u32; 8];
    let (epic, cel, div) = (550u32, 175u32, 25u32);
    let low: u32 = base[..5].iter().sum();
    let rest = 10_000 - epic - cel - div;
    for i in 0..5 {
        v[i] = if low > 0 { (u64::from(base[i]) * u64::from(rest) / u64::from(low)) as u32 } else { 0 };
    }
    v[5] = epic;
    v[6] = cel;
    v[7] = div;
    v
}
