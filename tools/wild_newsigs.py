"""A signature move of its own for every Pokemon that has none (release 18f; the owner, 22 Nov 2026: "you can also build
completely new ones ... no two pokemon must ever be similar").

Run after tools/wild_signatures.py: python tools/wild_newsigs.py

Each kind's move is made from the kind itself, the same every time it is run:
  name    its Pokedex category ("Seed", "Frost Tree" ...) and a word of its type, never the same as another move's;
  type    its own type (the second one, for some, by its own hash);
  class   physical when its Attack is at least its Sp. Atk, else special;
  power   from its base stat total (weaker for a first stage, never above 110), less for moves that hit twice or first;
  effect  one of its type's (a burn for Fire, paralysis for Electric, draining for Grass ...) or of every type's (critical
          hits, flinching, lowering a stat, raising its own, recoil for more power, moving first), chosen by its hash;
  level   when it is learned: Lv. 18 for a first stage, 30 for a middle one, 38 for a final one, 28 for one that never
          evolves, 40 for Legendary and Mythical Pokemon (a Mega Evolution keeps its Pokemon's).
Its shape for the battle animations (contact for physical moves) is set here too. The moves are marked "made": they
exist only in this game.
"""
import json, pathlib, hashlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
DATA = ROOT / "data" / "wild.json"

WORDS = {
    "normal": ["Rush", "Crash", "Stampede", "Charge", "Clamor", "Barrage", "Pounce", "Uproar", "Slam", "Frenzy", "Strike", "Tumble", "Bash", "Ruckus"],
    "fire": ["Blaze", "Flare", "Pyre", "Scorch", "Inferno", "Ember Rush", "Cinder", "Wildfire", "Kindle", "Firestorm", "Sear", "Torch", "Heatwave", "Bonfire"],
    "water": ["Torrent", "Tide", "Surge", "Riptide", "Cascade", "Deluge", "Spray", "Undertow", "Wave", "Downpour", "Geyser", "Rapids", "Swell", "Spout"],
    "electric": ["Spark", "Bolt", "Static", "Surge", "Discharge", "Volt", "Jolt", "Arc", "Shock", "Thunderclap", "Flash", "Current", "Charge", "Crackle"],
    "grass": ["Bloom", "Thicket", "Vine", "Sprout", "Bramble", "Petal Storm", "Canopy", "Thorn", "Seedfall", "Overgrowth", "Root", "Blossom", "Leafstorm", "Briar"],
    "ice": ["Frost", "Blizzard", "Glacier", "Rime", "Icefall", "Chill", "Hailstorm", "Freeze", "Sleet", "Permafrost", "Floe", "Snowdrift", "Icicle", "Whiteout"],
    "fighting": ["Combo", "Uppercut", "Haymaker", "Smash", "Grapple", "Flurry", "Takedown", "Knockout", "Brawl", "Counterblow", "Breaker", "Rally", "Clinch", "Onslaught"],
    "poison": ["Venom", "Toxin", "Miasma", "Sting", "Blight", "Ooze", "Fumes", "Sludge", "Fang", "Plague", "Spit", "Rot", "Mire", "Bane"],
    "ground": ["Quake", "Landslide", "Tremor", "Rockfall", "Dune", "Mudslide", "Fault", "Upheaval", "Burrow", "Sandstorm", "Rumble", "Crater", "Dustdevil", "Avalanche"],
    "flying": ["Gale", "Dive", "Squall", "Updraft", "Tailwind", "Swoop", "Skyfall", "Cyclone", "Talon", "Gust", "Zephyr", "Aerial", "Downdraft", "Plume"],
    "psychic": ["Mindwave", "Vision", "Trance", "Pulse", "Mirage", "Psywave", "Insight", "Dream", "Prism", "Echo", "Halo", "Riddle", "Oracle", "Focus"],
    "bug": ["Swarm", "Sting", "Buzz", "Chitin", "Mandible", "Skitter", "Hive", "Molt", "Pincer", "Burrow", "Silk", "Drone", "Stinger", "Cocoon"],
    "rock": ["Boulder", "Rockslide", "Shard", "Crag", "Monolith", "Rubble", "Gravel", "Quarry", "Bedrock", "Spire", "Ridge", "Slab", "Geode", "Cairn"],
    "ghost": ["Haunt", "Phantom", "Wraith", "Shade", "Hex", "Specter", "Curse", "Gloom", "Wail", "Apparition", "Grave", "Lantern", "Shroud", "Requiem"],
    "dragon": ["Rampage", "Fury", "Wyrmfire", "Scale Storm", "Dragonrush", "Talon", "Roar", "Tempest", "Crest", "Maelstrom", "Ascent", "Dynasty", "Rage", "Breath"],
    "dark": ["Ambush", "Shadow", "Night Raid", "Ruse", "Snare", "Midnight", "Prowl", "Trick", "Eclipse", "Gambit", "Ravage", "Blackout", "Feint", "Menace"],
    "steel": ["Forge", "Anvil", "Alloy", "Gear Crush", "Rivet", "Blade", "Bulwark", "Hammer", "Chrome", "Piston", "Ironclad", "Girder", "Cog", "Ingot"],
    "fairy": ["Charm", "Glimmer", "Wish", "Pixie Dust", "Twinkle", "Enchant", "Starlight", "Ribbon", "Fable", "Lullaby", "Glitter", "Gleam", "Sprite", "Moonbeam"],
}
# Effects: (key, how it changes the move, words for the move's text).
def eff(key):
    return {
        "burn": ({"ail": "brn", "ail_ch": 20}, "May burn the target."),
        "par": ({"ail": "par", "ail_ch": 20}, "May paralyze the target."),
        "frz": ({"ail": "frz", "ail_ch": 10}, "May freeze the target."),
        "psn": ({"ail": "psn", "ail_ch": 30}, "May poison the target."),
        "conf": ({"ail": "conf", "ail_ch": 20}, "May confuse the target."),
        "slp": ({"ail": "slp", "ail_ch": 10}, "May put the target to sleep."),
        "drain": ({"drain": 50, "power": -10}, "Heals the user by half the damage dealt."),
        "crit": ({"crit": 1}, "Lands critical hits easily."),
        "flinch": ({"flinch": 30}, "May make the target flinch."),
        "def": ({"stats": [["def", -1]], "stat_ch": 30}, "May lower the target's Defense."),
        "spd": ({"stats": [["spd", -1]], "stat_ch": 30}, "May lower the target's Sp. Def."),
        "spe": ({"stats": [["spe", -1]], "stat_ch": 50}, "May lower the target's Speed."),
        "atk": ({"stats": [["atk", -1]], "stat_ch": 30}, "May lower the target's Attack."),
        "spa": ({"stats": [["spa", -1]], "stat_ch": 30}, "May lower the target's Sp. Atk."),
        "acc": ({"stats": [["acc", -1]], "stat_ch": 30}, "May lower the target's accuracy."),
        "up_atk": ({"stats": [["atk", 1]], "stat_ch": 30, "self": True}, "May raise the user's Attack."),
        "up_spa": ({"stats": [["spa", 1]], "stat_ch": 30, "self": True}, "May raise the user's Sp. Atk."),
        "up_spe": ({"stats": [["spe", 1]], "stat_ch": 50, "self": True}, "May raise the user's Speed."),
        "up_def": ({"stats": [["def", 1]], "stat_ch": 50, "self": True}, "May raise the user's Defense."),
        "recoil": ({"drain": -25, "power": 20}, "A reckless blow; the user takes some recoil."),
        "twice": ({"hits": [2, 2], "power": "half"}, "Hits twice in a row."),
        "first": ({"prio": 1, "power": "quick"}, "Always strikes first."),
    }[key]
BY_TYPE = {
    "fire": ["burn", "burn", "up_spa", "recoil"], "water": ["acc", "drain", "spe", "flinch"], "electric": ["par", "par", "up_spe", "first"],
    "grass": ["drain", "drain", "slp", "spd"], "ice": ["frz", "spe", "crit", "flinch"], "fighting": ["def", "up_atk", "recoil", "twice"],
    "poison": ["psn", "psn", "spd", "def"], "ground": ["spe", "acc", "def", "flinch"], "flying": ["crit", "first", "up_spe", "flinch"],
    "psychic": ["conf", "spd", "up_spa", "spa"], "bug": ["twice", "atk", "spa", "psn"], "rock": ["flinch", "def", "crit", "recoil"],
    "ghost": ["spd", "conf", "flinch", "crit"], "dragon": ["crit", "up_atk", "recoil", "flinch"], "dark": ["flinch", "crit", "atk", "first"],
    "steel": ["up_def", "def", "flinch", "crit"], "fairy": ["spa", "atk", "drain", "conf"], "normal": ["flinch", "crit", "twice", "first", "recoil", "up_spe"],
}
COMMON = ["crit", "flinch", "def", "spd", "up_atk", "up_spa", "up_spe", "recoil", "twice", "first"]


def h(s):
    return int(hashlib.sha256(s.encode("utf-8")).hexdigest(), 16)


def main():
    data = json.loads(DATA.read_text(encoding="utf-8"))
    sp, moves = data["species"], data["moves"]
    # Clear a previous run's moves.
    for k in [k for k, m in moves.items() if m.get("made")]:
        del moves[k]
    for s in sp.values():
        s["sig"] = [x for x in s.get("sig", []) if x in moves]
        s["learn"] = [l for l in s["learn"] if l[1] in moves]
    names = {m["name"].lower() for m in moves.values()}
    evolves_from = {s.get("from") for s in sp.values() if s.get("from")}
    made = 0
    for slug in sorted(sp):
        s = sp[slug]
        if s.get("sig") or s.get("mega"):
            continue
        H = h(slug)
        types = s["types"]
        kind = types[1] if len(types) > 1 and H % 3 == 0 else types[0]
        genus = (s.get("genus") or s["name"]).replace(" Pokémon", "").replace("Pokémon", "").strip() or s["name"]
        bank = WORDS.get(kind, WORDS["normal"])
        name = None
        start = (H >> 8) % len(bank)
        for i in range(len(bank) * 2):
            word = bank[(start + i) % len(bank)]
            cand = f"{genus} {word}" if i < len(bank) else f"{s['name']}'s {word}"
            if cand.lower() not in names and word.lower() not in genus.lower():
                name = cand
                break
        if not name:
            name = f"{s['name']}'s {bank[0]}"
        names.add(name.lower())
        st = s["stats"]
        bst = sum(st)
        cls = "physical" if st[1] >= st[3] else "special"
        power = max(60, min(110, round((60 + (bst - 300) / 7) / 5) * 5))
        first_stage = slug in evolves_from and not s.get("from")
        if first_stage:
            power = max(50, power - 10)
        choices = BY_TYPE.get(kind, COMMON) + COMMON
        ek = choices[(H >> 32) % len(choices)]
        change, words = eff(ek)
        m = {"name": name, "type": kind, "cls": cls, "power": power, "acc": 100 if (H >> 40) % 3 else 95, "pp": 10, "prio": 0, "ail": "", "ail_ch": 0,
             "crit": 0, "drain": 0, "heal": 0, "flinch": 0, "hits": [1, 1], "stats": [], "stat_ch": 0, "self": False, "special": "",
             "flags": {"contact": 1} if cls == "physical" else {}, "target": "normal", "sig": True, "made": True}
        for k, v in change.items():
            if k == "power":
                m["power"] = round(m["power"] / 2 + 5) if v == "half" else 40 + (power - 60) // 3 if v == "quick" else min(130, m["power"] + v)
            else:
                m[k] = v
        m["text"] = f"{s['name']}'s own move. {words}"
        key = "made-" + name.lower().replace("'", "").replace(" ", "-")
        moves[key] = m
        level = 40 if s.get("legend") or s.get("myth") else 18 if first_stage else 30 if s.get("from") and slug in evolves_from else 38 if s.get("from") else 28
        s["sig"] = [key]
        s["learn"].append([level, key])
        s["learn"].sort(key=lambda x: x[0])
        made += 1
    # A Mega Evolution knows its Pokemon's.
    for slug, s in sp.items():
        if s.get("mega") and not s.get("sig") and s["mega"] in sp:
            base = sp[s["mega"]]
            s["sig"] = list(base.get("sig", []))
            for l in base["learn"]:
                if l[1] in s["sig"] and l not in s["learn"]:
                    s["learn"].append(list(l))
            s["learn"].sort(key=lambda x: x[0])
    DATA.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":"), sort_keys=True), encoding="utf-8")
    left = [k for k, s in sp.items() if not s.get("sig")]
    print(f"{made} new signature moves; Pokemon without one: {len(left)} {left[:10]}")


if __name__ == "__main__":
    main()
