"""Signature moves for Wild Adventures (release 18c; the owner, 22 Nov 2026, sending a compendium of every Pokemon's
signature moves and abilities: "apply them to the game as you see fit").

For every Pokemon in data/wild.json that has a signature move (the compendium's tables: the moves only that Pokemon,
its line or its Legendary group learn, today or when they first came out), this:
  - adds the move to the game's moves, from PokeAPI, played by the battle engine; where PokeAPI has no battle numbers
    for a newer move (Legends: Arceus, Scarlet and Violet) they are written below from the games;
  - adds it to the Pokemon's level-up moves at the level it learns it in the newest game that teaches it by level (else
    level 1: the move tutor's and Move Reminder's moves);
  - lists it in the Pokemon's "sig": a Pokemon always knows its signature move once it is that level
    (src/wild.rs `Mon::new`), and the Pokemon trainers already have are offered it (save version 7).
Moves the engine can't play faithfully (Sketch, Simple Beam, Lunar Dance, Mat Block ...) are left out; a few are
played in a simpler way (said in SIMPLER).

Run after tools/wild_data.py (which rebuilds the data without them): python tools/wild_signatures.py
then python tools/wild_moveflags.py (the animations' move shapes).
"""
import json, pathlib, urllib.request, concurrent.futures as cf

ROOT = pathlib.Path(__file__).resolve().parent.parent
DATA = ROOT / "data" / "wild.json"
API = "https://pokeapi.co/api/v2"
UA = {"User-Agent": "wild-adventures-data/1.0"}

# Pokemon (a line or a group, by key) -> its signature moves.
SIG = {
    "pichu pikachu raichu": "volt-tackle", "primeape annihilape": "rage-fist", "kadabra alakazam": "kinesis",
    "exeggcute exeggutor": "barrage", "cubone marowak": "bone-club bonemerang", "hitmontop": "triple-kick",
    "hitmonlee": "rolling-kick mega-kick", "hitmonchan": "mach-punch", "chansey blissey happiny": "soft-boiled",
    "jynx smoochum": "lovely-kiss", "tauros": "raging-bull", "mewtwo": "psystrike", "venusaur": "frenzy-plant",
    "charizard": "blast-burn", "blastoise": "hydro-cannon", "beedrill": "twineedle", "pidgey pidgeotto pidgeot": "feather-dance",
    "rattata raticate": "hyper-fang super-fang", "ekans arbok": "glare", "paras parasect": "spore", "diglett dugtrio": "fissure",
    "arcanine growlithe": "extreme-speed", "machop machoke machamp": "vital-throw", "shellder cloyster": "icicle-spear",
    "gastly haunter gengar": "night-shade", "krabby kingler": "crabhammer", "kangaskhan": "dizzy-punch",
    "goldeen seaking": "waterfall", "magikarp": "splash", "spinarak ariados": "toxic-thread", "espeon": "morning-sun",
    "heracross": "megahorn", "miltank": "milk-drink", "girafarig farigiraf": "twin-beam", "dunsparce dudunsparce": "hyper-drill",
    "qwilfish overqwil": "barb-barrage", "stantler wyrdeer": "psyshield-bash", "delibird": "present", "skarmory": "steel-wing",
    "lugia": "aeroblast", "ho-oh": "sacred-fire", "entei": "sacred-fire", "treecko grovyle sceptile": "leaf-blade",
    "blaziken": "blaze-kick sky-uppercut", "marshtomp swampert": "muddy-water", "nuzleaf shiftry": "extrasensory",
    "slakoth vigoroth slaking": "slack-off", "makuhita hariyama": "arm-thrust", "volbeat": "tail-glow",
    "roselia roserade budew": "grass-whistle", "spinda": "teeter-dance", "cacnea cacturne": "needle-arm", "zangoose": "crush-claw",
    "seviper": "poison-tail", "castform": "weather-ball", "torkoal": "eruption", "latias": "mist-ball", "latios": "luster-purge",
    "jirachi": "doom-desire", "deoxys-normal deoxys": "psycho-boost", "kyogre": "origin-pulse water-spout",
    "groudon": "precipice-blades", "rayquaza": "dragon-ascent", "vespiquen": "attack-order defend-order heal-order",
    "chatot": "chatter", "rhyperior": "rock-wrecker", "uxie mesprit azelf": "mystical-power", "dialga": "roar-of-time",
    "palkia": "spacial-rend", "giratina giratina-altered": "shadow-force", "heatran": "magma-storm", "regigigas": "crush-grip",
    "cresselia": "lunar-blessing", "phione manaphy": "take-heart", "darkrai": "dark-void", "shaymin shaymin-land": "seed-flare",
    "arceus": "judgment", "victini": "searing-shot v-create", "audino": "secret-power", "throh": "storm-throw",
    "deerling sawsbuck": "horn-leech", "zorua zoroark": "night-daze", "minccino cinccino": "tail-slap",
    "klink klang klinklang": "gear-grind shift-gear", "bouffalant": "head-charge", "heatmor": "fire-lash",
    "volcarona larvesta": "fiery-dance", "keldeo keldeo-ordinary": "secret-sword", "meloetta meloetta-aria": "relic-song",
    "genesect": "techno-blast", "cobalion terrakion virizion": "sacred-sword", "reshiram": "fusion-flare blue-flare",
    "zekrom": "fusion-bolt bolt-strike", "kyurem": "glaciate", "tornadus tornadus-incarnate": "bleakwind-storm",
    "thundurus thundurus-incarnate": "wildbolt-storm", "landorus landorus-incarnate": "sandsear-storm",
    "chesnaught": "spiky-shield", "delphox": "mystical-fire", "greninja": "water-shuriken", "aegislash aegislash-shield": "kings-shield",
    "hawlucha": "flying-press", "litleo pyroar": "noble-roar", "xerneas": "geomancy", "yveltal": "oblivion-wing",
    "diancie": "diamond-storm", "hoopa": "hyperspace-hole", "volcanion": "steam-eruption",
    "zygarde zygarde-50": "lands-wrath thousand-arrows thousand-waves core-enforcer", "floette": "light-of-ruin",
    "decidueye": "spirit-shackle", "incineroar": "darkest-lariat", "primarina": "sparkling-aria", "toucannon": "beak-blast",
    "crabominable": "ice-hammer", "oricorio oricorio-baile": "revelation-dance", "cutiefly ribombee": "pollen-puff",
    "lycanroc lycanroc-midday": "accelerock", "mareanie toxapex": "baneful-bunker", "tsareena": "trop-kick",
    "sandygast palossand": "shore-up", "silvally": "multi-attack", "togedemaru": "zing-zap", "dhelmise": "anchor-shot",
    "jangmo-o hakamo-o kommo-o": "clanging-scales clangorous-soul", "tapu-koko tapu-lele tapu-bulu tapu-fini": "natures-madness",
    "solgaleo": "sunsteel-strike", "lunala": "moongeist-beam", "necrozma": "prismatic-laser photon-geyser",
    "magearna": "fleur-cannon", "marshadow": "spectral-thief", "blacephalon": "mind-blown", "zeraora": "plasma-fists",
    "melmetal": "double-iron-bash", "kleavor": "stone-axe", "ursaluna": "headlong-rush", "sneasler": "dire-claw",
    "basculegion basculegion-male": "wave-crash", "sirfetchd": "meteor-assault", "obstagoon": "obstruct",
    "dracozolt arctozolt": "bolt-beak", "dracovish arctovish": "fishious-rend", "dragapult": "dragon-darts",
    "zacian": "behemoth-blade", "zamazenta": "behemoth-bash", "eternatus": "dynamax-cannon eternabeam",
}

# Moves the engine plays with a rule of its own (src/wild/engine.rs).
SPECIAL = {
    # Must recharge on the next turn.
    "blast-burn": "recharge", "frenzy-plant": "recharge", "hydro-cannon": "recharge", "roar-of-time": "recharge",
    "rock-wrecker": "recharge", "eternabeam": "recharge", "prismatic-laser": "recharge", "meteor-assault": "recharge",
    # Power from the user's HP, or the target's.
    "eruption": "eruption", "water-spout": "eruption", "crush-grip": "crush_grip",
    # A special move that hits Defense.
    "psystrike": "vs_def", "secret-sword": "vs_def",
    # The user's own type.
    "judgment": "own_type", "techno-blast": "own_type", "multi-attack": "own_type", "revelation-dance": "own_type",
    "weather-ball": "weather_ball", "flying-press": "flying_press", "present": "present", "rage-fist": "rage_fist",
    # Shields that punish a touch.
    "kings-shield": "protect:kings", "spiky-shield": "protect:spiky", "baneful-bunker": "protect:bunker", "obstruct": "protect:obstruct",
    "night-shade": "level", "super-fang": "half", "natures-madness": "half", "fissure": "ohko", "splash": "splash",
}
# Played more simply than in the games (no two-turn charge, no delayed hit, no binding).
SIMPLER = {"shadow-force": "hits at once", "doom-desire": "hits at once", "magma-storm": "no binding", "thousand-waves": "no trapping",
           "anchor-shot": "no trapping", "spirit-shackle": "no trapping", "beak-blast": "no heating up", "geomancy": "no charging turn",
           "dynamax-cannon": "no Dynamax bonus", "behemoth-blade": "no Dynamax bonus", "behemoth-bash": "no Dynamax bonus",
           "spectral-thief": "no stealing", "core-enforcer": "no ability suppression", "darkest-lariat": "stat changes count",
           "sunsteel-strike": "abilities count", "moongeist-beam": "abilities count", "photon-geyser": "special always",
           "bolt-beak": "never doubled", "fishious-rend": "never doubled", "dragon-darts": "two hits on one"}
LEFT_OUT = {"sketch", "simple-beam", "lunar-dance", "mat-block", "ice-ball", "tar-shot", "shell-trap", "pollen-puff", "floral-healing"}

# Battle numbers for moves PokeAPI has none for (or has wrong for this engine).
def mk(name, kind, cls, power, acc, pp, **kw):
    d = {"name": name, "type": kind, "cls": cls, "power": power, "acc": acc, "pp": pp, "prio": 0, "ail": "", "ail_ch": 0, "crit": 0,
         "drain": 0, "heal": 0, "flinch": 0, "hits": [1, 1], "stats": [], "stat_ch": 0, "self": False, "special": "", "text": ""}
    d.update(kw)
    return d
MANUAL = {
    "barb-barrage": mk("Barb Barrage", "poison", "physical", 60, 100, 10, ail="psn", ail_ch=50, text="May poison the target."),
    "bleakwind-storm": mk("Bleakwind Storm", "flying", "special", 100, 80, 10, stats=[["spe", -1]], stat_ch=30, text="A cold wind that may lower the targets' Speed."),
    "dire-claw": mk("Dire Claw", "poison", "physical", 80, 100, 15, ail="psn", ail_ch=30, crit=1, text="Ruinous claws that may poison the target."),
    "headlong-rush": mk("Headlong Rush", "ground", "physical", 120, 100, 5, stats=[["def", -1], ["spd", -1]], stat_ch=100, self=True, text="Smashes into the target; lowers the user's Defense and Sp. Def."),
    "hyper-drill": mk("Hyper Drill", "normal", "physical", 100, 100, 5, text="Spins its pointed body into the target."),
    "lunar-blessing": mk("Lunar Blessing", "psychic", "status", 0, 0, 5, heal=25, self=True, text="Moonlight restores a quarter of the user's HP."),
    "mystical-power": mk("Mystical Power", "psychic", "special", 70, 90, 10, stats=[["spa", 1]], stat_ch=100, self=True, text="A mysterious power that raises the user's Sp. Atk."),
    "psyshield-bash": mk("Psyshield Bash", "psychic", "physical", 70, 90, 10, stats=[["def", 1]], stat_ch=100, self=True, text="Wrapped in psychic energy; raises the user's Defense."),
    "rage-fist": mk("Rage Fist", "ghost", "physical", 50, 100, 10, special="rage_fist", text="Stronger each time the user has been hit."),
    "raging-bull": mk("Raging Bull", "normal", "physical", 90, 100, 10, text="A tackle like a raging bull."),
    "sandsear-storm": mk("Sandsear Storm", "ground", "special", 100, 80, 10, ail="brn", ail_ch=20, text="Scorching sand that may burn the target."),
    "stone-axe": mk("Stone Axe", "rock", "physical", 65, 90, 15, crit=1, text="Swings its stone axes."),
    "take-heart": mk("Take Heart", "psychic", "status", 0, 0, 10, stats=[["spa", 1], ["spd", 1]], stat_ch=100, self=True, text="Lifts its spirits: raises Sp. Atk and Sp. Def."),
    "twin-beam": mk("Twin Beam", "psychic", "special", 40, 100, 10, hits=[2, 2], text="Two beams from its eyes, one after the other."),
    "wave-crash": mk("Wave Crash", "water", "physical", 120, 100, 10, drain=-33, text="A wave of water; the user is hurt too."),
    "wildbolt-storm": mk("Wildbolt Storm", "electric", "special", 100, 80, 10, ail="par", ail_ch=20, text="A thunderous storm that may paralyze."),
    "triple-kick": mk("Triple Kick", "fighting", "physical", 20, 90, 10, hits=[3, 3], text="Three kicks in a row."),
    "secret-power": mk("Secret Power", "normal", "physical", 70, 100, 20, ail="par", ail_ch=30, text="May paralyze the target."),
    "toxic-thread": mk("Toxic Thread", "poison", "status", 0, 100, 20, ail="psn", ail_ch=100, stats=[["spe", -1]], stat_ch=100, text="Poisons the target and lowers its Speed."),
    "light-of-ruin": mk("Light of Ruin", "fairy", "special", 140, 90, 5, drain=-50, text="The Eternal Flower's power; the user takes heavy recoil."),
    "dragon-darts": mk("Dragon Darts", "dragon", "physical", 50, 100, 10, hits=[2, 2], text="Its Dreepy flies at the target twice."),
}
STAT = {"attack": "atk", "defense": "def", "special-attack": "spa", "special-defense": "spd", "speed": "spe", "accuracy": "acc", "evasion": "eva"}
AILMENTS = {"paralysis": "par", "burn": "brn", "poison": "psn", "sleep": "slp", "freeze": "frz", "confusion": "conf"}


def get(url):
    req = urllib.request.Request(url, headers=UA)
    for attempt in range(5):
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.load(r)
        except Exception:
            if attempt == 4:
                return None


def en(entries, key="name"):
    return next((e[key] for e in entries if e["language"]["name"] == "en"), "")


def convert(slug, m):
    """PokeAPI's move as the engine's (the same rules as tools/wild_data.py)."""
    meta = m.get("meta") or {}
    cat = (meta.get("category") or {}).get("name", "")
    target = m["target"]["name"]
    self_target = target in ("user", "users-field", "user-or-ally", "user-and-allies")
    ail = AILMENTS.get((meta.get("ailment") or {}).get("name", ""), "")
    return {
        "name": en(m["names"]) or slug.replace("-", " ").title(), "type": m["type"]["name"], "cls": m["damage_class"]["name"],
        "power": m["power"] or 0, "acc": m["accuracy"] or 0, "pp": m["pp"] or 10, "prio": m["priority"],
        "ail": ail, "ail_ch": meta.get("ailment_chance", 0) or (100 if cat == "ailment" else 0), "crit": meta.get("crit_rate", 0) or 0,
        "drain": meta.get("drain", 0) or 0, "heal": meta.get("healing", 0) or 0, "flinch": meta.get("flinch_chance", 0) or 0,
        "hits": [meta.get("min_hits") or 1, meta.get("max_hits") or 1],
        "stats": [[STAT[s["stat"]["name"]], s["change"]] for s in m.get("stat_changes", []) if s["stat"]["name"] in STAT],
        "stat_ch": meta.get("stat_chance", 0) or (100 if cat == "net-good-stats" else 0),
        "self": self_target or cat == "damage-raise", "special": "",
        "text": en(m.get("flavor_text_entries", []), "flavor_text").replace("\n", " ").replace("\f", " "),
    }


def main():
    data = json.loads(DATA.read_text(encoding="utf-8"))
    sp = data["species"]
    pairs = [(s, mv) for key, mvs in SIG.items() for s in key.split() if s in sp for mv in mvs.split() if mv not in LEFT_OUT]
    moves = sorted({mv for _, mv in pairs})
    with cf.ThreadPoolExecutor(8) as ex:
        raw = dict(zip(moves, ex.map(lambda x: get(f"{API}/move/{x}"), moves)))
    added = 0
    for slug in moves:
        if slug in MANUAL:
            d = dict(MANUAL[slug])
        elif slug in data["moves"]:
            d = dict(data["moves"][slug])
        elif raw[slug]:
            d = convert(slug, raw[slug])
            added += 1
        else:
            print("no data for", slug)
            continue
        if slug in SPECIAL:
            d["special"] = SPECIAL[slug]
        if slug in SIMPLER:
            d["simpler"] = SIMPLER[slug]
        d["sig"] = True
        data["moves"][slug] = {**data["moves"].get(slug, {}), **d}
    # The level each learns it at: its newest game's level-up level, else 1.
    names = sorted({s for s, _ in pairs})
    with cf.ThreadPoolExecutor(8) as ex:
        pk = dict(zip(names, ex.map(lambda x: get(f"{API}/pokemon/{x}"), names)))
    for s in sp.values():
        s.pop("sig", None)
    taught = 0
    for s, slug in pairs:
        if slug not in data["moves"]:
            continue
        rec = sp[s]
        rec.setdefault("sig", [])
        if slug not in rec["sig"]:
            rec["sig"].append(slug)
        cap = 40 if rec.get("legend") or rec.get("myth") else 50
        if any(m == slug for _, m in rec["learn"]):
            # Already learned by level: never later than the cap.
            for row in rec["learn"]:
                if row[1] == slug:
                    row[0] = min(row[0], cap)
            rec["learn"].sort(key=lambda x: x[0])
            continue
        level = 1
        p = pk.get(s)
        if p:
            for mvr in p["moves"]:
                if mvr["move"]["name"] != slug:
                    continue
                ups = [d["level_learned_at"] for d in mvr["version_group_details"] if d["move_learn_method"]["name"] == "level-up" and d["level_learned_at"] > 0]
                if ups:
                    level = min(ups)
        # Never out of reach: by Lv. 50 at the latest (Lv. 40 for Legendary and Mythical Pokemon, met at 40 and up).
        level = min(level, cap)
        rec["learn"].append([level, slug])
        rec["learn"].sort(key=lambda x: x[0])
        taught += 1
    DATA.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":"), sort_keys=True), encoding="utf-8")
    print(f"{len({s for s, _ in pairs})} Pokemon, {len(moves)} signature moves ({added} new to the game), {taught} added to level-up moves")


if __name__ == "__main__":
    main()
