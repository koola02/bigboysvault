"""Builds data/wild.json for Wild Adventures (the Vault Arcade RPG, the owner, 21 Nov 2026) from PokeAPI's public data.

Reads data/wild_regions.json (who lives where), then for every Pokemon named there and its whole evolution family:
real base stats, types, catch rate, base experience, growth rate, generation, Pokedex entry, how it evolves, and the
moves it learns by levelling up (HeartGold/SoulSilver, else the newest game that has them). Every one of those moves is
fetched too, and only moves the battle engine (src/wild.rs) can play are kept.

Rarity follows the owner's rules (21 Nov 2026; replaced the same day by the table at `def tier`):
  common     the first (non-baby) stage of a family that evolves, Generations 1-2
  uncommon   Pokemon that never evolve; first stages from Generations 3-4
  rare       first stages from Generations 5+; middle stages from Generations 1-4; baby Pokemon;
             shiny (not Legendary or Mythical) from Generations 1-2
  very_rare  every other shiny (not Legendary or Mythical); middle stages from Generations 5+ (not in the rules: my call)
  ultra_rare Legendary and Mythical, except Arceus
  impossible shiny Legendary and Mythical; Arceus
  evolve     final stages: they come from evolving, never from the wild (not in the rules: my call)

Run again after changing the regions: python tools/wild_data.py
"""
import json, pathlib, sys, urllib.request, concurrent.futures as cf

ROOT = pathlib.Path(__file__).resolve().parent.parent
REGIONS = ROOT / "data" / "wild_regions.json"
OUT = ROOT / "data" / "wild.json"
API = "https://pokeapi.co/api/v2"
UA = {"User-Agent": "wild-adventures-data/1.0"}
CACHE = {}

def get(url):
    if url in CACHE:
        return CACHE[url]
    req = urllib.request.Request(url, headers=UA)
    for attempt in range(5):
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                CACHE[url] = json.load(r)
                return CACHE[url]
        except Exception:
            if attempt == 4:
                raise

def en(entries, key="name"):
    for e in entries:
        if e["language"]["name"] == "en":
            return e[key]
    return ""

def sid(url):
    return int(url.rstrip("/").split("/")[-1])

GEN = {"generation-i": 1, "generation-ii": 2, "generation-iii": 3, "generation-iv": 4, "generation-v": 5, "generation-vi": 6,
       "generation-vii": 7, "generation-viii": 8, "generation-ix": 9}

regions = json.loads(REGIONS.read_text(encoding="utf-8"))
# Mega Evolutions and Primal Reversions (the owner, 22 Nov 2026): Pokemon of their own here, form -> its Pokemon.
MEGAS = regions.get("megas", {})
# Release 13b (the owner, 22 Nov 2026: "even gender matters"): the female forms that differ in the games (their own
# stats, abilities and moves) are Pokemon of their own here, and the cosmetic forms (Unown's letters, Shellos's seas,
# Vivillon's wings ...) are kept for each Pokemon to be born with one.
FEMALE_FORMS = {"meowstic-female": "meowstic", "indeedee-female": "indeedee", "basculegion-female": "basculegion", "oinkologne-female": "oinkologne"}
COSMETIC = {"unown", "shellos", "gastrodon", "burmy", "deerling", "sawsbuck", "vivillon", "flabebe", "floette", "florges", "furfrou"}
seeds = set(regions["starters"]) | {MEGAS.get(s, s) for s in regions.get("keep", [])} | set(MEGAS.values())
for reg in regions["regions"]:
    for area in reg["areas"]:
        for w in area["wild"]:
            seeds.add(MEGAS.get(w["p"], w["p"]))

# Every family the seeds belong to.
chains = {}
def family(slug):
    sp = get(f"{API}/pokemon-species/{slug}")
    url = sp["evolution_chain"]["url"]
    if url not in chains:
        chains[url] = get(url)
    return url

with cf.ThreadPoolExecutor(12) as pool:
    list(pool.map(family, sorted(seeds)))

# Walk each chain: stage (0 baby, 1 first, 2 middle, 3 final / no further), parent, and how it evolves.
nodes = {}
def walk(node, parent, depth, chain_id, line):
    slug = node["species"]["name"]
    kids = node["evolves_to"]
    nodes[slug] = {"parent": parent, "depth": depth, "kids": [k["species"]["name"] for k in kids], "chain": chain_id,
                   "how": node.get("evolution_details") or [], "line": line}
    for k in kids:
        walk(k, slug, depth + 1, chain_id, line)

for i, (url, ch) in enumerate(sorted(chains.items())):
    walk(ch["chain"], None, 0, sid(url), [])

all_species = sorted(nodes)
species_data = {}
forms = sorted(MEGAS) + sorted(f for f, b in FEMALE_FORMS.items() if b in nodes)
BASE = {**MEGAS, **FEMALE_FORMS}
with cf.ThreadPoolExecutor(12) as pool:
    for slug, sp in zip(all_species, pool.map(lambda s: get(f"{API}/pokemon-species/{s}"), all_species)):
        species_data[slug] = sp
pokemon_data = {}
def poke(slug):
    sp = species_data[slug]
    default = next(v for v in sp["varieties"] if v["is_default"])
    return slug, get(default["pokemon"]["url"])
with cf.ThreadPoolExecutor(12) as pool:
    for slug, p in pool.map(poke, all_species):
        pokemon_data[slug] = p
    # A Mega (or a female form): its own stats, types and abilities; everything else (Pokedex entry, catch rate,
    # family) its Pokemon's.
    for form, p in zip(forms, pool.map(lambda f: get(f"{API}/pokemon/{f}"), forms)):
        base = BASE[form]
        pokemon_data[form] = p
        species_data[form] = species_data[base]
        nodes[form] = {"parent": None, "depth": 0, "kids": [], "chain": nodes[base]["chain"], "how": [], "line": []}
    form_names = dict(zip(forms, pool.map(lambda f: get(f"{API}/pokemon-form/{f}"), forms)))
    # Cosmetic forms: each with its own picture, none battle-only.
    FORMS = {}
    for slug in sorted(COSMETIC & set(nodes)):
        got = []
        for f in pool.map(lambda x: get(x["url"]), pokemon_data[slug]["forms"]):
            img = (f.get("sprites") or {}).get("front_default")
            if f.get("is_battle_only") or not img:
                continue
            key = f.get("form_name") or ""
            got.append({"key": key, "name": en(f.get("form_names", [])) or en(f.get("names", [])) or key.replace("-", " ").title() or "Ordinary", "img": img.rsplit("/", 1)[-1].rsplit(".", 1)[0]})
        if len(got) > 1:
            FORMS[slug] = got
all_species = sorted(nodes)

PREF = ["heartgold-soulsilver", "platinum", "diamond-pearl", "firered-leafgreen", "emerald", "black-2-white-2", "x-y",
        "ultra-sun-ultra-moon", "sword-shield", "scarlet-violet"]

def learnset(p):
    by = {}
    for m in p["moves"]:
        for d in m["version_group_details"]:
            if d["move_learn_method"]["name"] != "level-up":
                continue
            by.setdefault(d["version_group"]["name"], []).append((d["level_learned_at"], m["move"]["name"]))
    for vg in PREF:
        if by.get(vg):
            return sorted(set((max(1, lv), mv) for lv, mv in by[vg]))
    return []

learn = {s: learnset(pokemon_data[s]) for s in all_species}
for f in forms:
    learn[f] = learn[f] or learn[BASE[f]]
move_names = sorted({mv for ls in learn.values() for _, mv in ls} | {"struggle", "tackle"})
moves_raw = {}
with cf.ThreadPoolExecutor(12) as pool:
    for name, m in zip(move_names, pool.map(lambda n: get(f"{API}/move/{n}"), move_names)):
        moves_raw[name] = m

# Moves the engine plays. Two-turn moves, moves that switch, copy or need a partner, and field effects are left out.
LEFT_OUT = {"solar-beam", "sky-attack", "skull-bash", "razor-wind", "fly", "dig", "dive", "bounce", "phantom-force", "shadow-force",
            "self-destruct", "explosion", "memento", "transform", "metronome", "mimic", "mirror-move", "copycat", "sketch", "substitute",
            "metal-burst", "bide", "disable", "encore", "torment", "taunt", "endure",
            "teleport", "baton-pass", "u-turn", "volt-switch", "focus-punch", "sucker-punch",
            "future-sight", "doom-desire", "perish-song", "destiny-bond", "grudge", "spite", "curse", "nightmare", "dream-eater",
            "belly-drum", "psych-up", "role-play", "skill-swap", "trick", "switcheroo", "thief", "covet", "knock-off", "recycle",
            "fling", "natural-gift", "pluck", "bug-bite", "assist", "sleep-talk", "snore", "uproar", "stockpile", "spit-up", "swallow",
            "magic-coat", "snatch", "imprison", "conversion", "conversion-2", "lock-on", "mind-reader", "foresight", "odor-sleuth",
            "miracle-eye", "camouflage", "nature-power", "secret-power", "weather-ball", "hidden-power", "present", "magnitude",
            "return", "frustration", "beat-up", "trump-card", "punishment", "payback", "assurance", "revenge", "avalanche",
            "flail", "reversal", "eruption", "water-spout",
            "endeavor", "pain-split", "psywave", "rage", "rollout", "ice-ball",
            "fury-cutter", "echoed-voice", "round", "triple-kick",
            "haze", "mist", "safeguard", "tailwind", "gravity", "follow-me", "helping-hand", "after-you", "ally-switch", "wish", "healing-wish", "lunar-dance",
            "aqua-ring", "ingrain", "magnet-rise", "telekinesis", "charge", "minimize", "defense-curl", "lucky-chant",
            "acupressure", "power-trick", "power-swap", "guard-swap", "heart-swap", "embargo", "heal-block", "worry-seed",
            "gastro-acid", "yawn", "block", "mean-look", "spider-web", "wrap", "bind", "fire-spin", "whirlpool", "sand-tomb",
            "clamp", "magma-storm", "thrash", "outrage", "petal-dance", "hyper-beam", "giga-impact", "blast-burn", "hydro-cannon",
            "frenzy-plant", "rock-wrecker", "roar-of-time", "struggle-bug", "feint", "me-first",
            "swagger", "flatter", "jump-kick", "high-jump-kick", "rest", "pay-day", "smelling-salts", "wake-up-slap",
            "brine", "venoshock", "hex", "facade", "solar-blade", "meteor-beam", "stored-power", "acrobatics"}
SPECIAL = {"splash": "splash", "leech-seed": "leech_seed", "sonic-boom": "fixed20", "dragon-rage": "fixed40",
           "seismic-toss": "level", "night-shade": "level", "super-fang": "half", "struggle": "struggle",
           # The battle engine (release 10e): weather for five turns, and a higher critical-hit stage.
           "rain-dance": "weather:rain", "sunny-day": "weather:sun", "sandstorm": "weather:sand", "hail": "weather:hail",
           "focus-energy": "focus_energy",
           # Release 11b (the compendium): shields, priority tricks, screens, traps, terrain, Trick Room, moves whose
           # power depends on weight or Speed, and one-hit knockouts.
           "protect": "protect", "detect": "protect", "fake-out": "fake_out", "counter": "counter", "mirror-coat": "mirror_coat",
           "roar": "roar", "whirlwind": "roar", "trick-room": "trick_room", "reflect": "reflect", "light-screen": "light_screen",
           "spikes": "spikes", "stealth-rock": "stealth_rock", "toxic-spikes": "toxic_spikes", "sticky-web": "sticky_web",
           "electric-terrain": "terrain:electric", "grassy-terrain": "terrain:grassy", "misty-terrain": "terrain:misty",
           "psychic-terrain": "terrain:psychic", "low-kick": "weight", "grass-knot": "weight", "heavy-slam": "weight_ratio",
           "heat-crash": "weight_ratio", "gyro-ball": "gyro", "electro-ball": "electro", "guillotine": "ohko", "horn-drill": "ohko",
           "fissure": "ohko", "sheer-cold": "ohko", "rapid-spin": "rapid_spin", "defog": "defog",
           # Release 13b: moves that need the two Pokemon to be of opposite genders.
           "attract": "attract", "captivate": "captivate"}
# Badly poisoned: the damage grows every turn.
BADLY = {"toxic", "poison-fang"}
PLAYABLE_CATS = {"damage", "ailment", "net-good-stats", "heal", "damage-ailment", "damage-lower", "damage-raise", "damage-heal"}
AILMENTS = {"paralysis": "par", "burn": "brn", "poison": "psn", "sleep": "slp", "freeze": "frz", "confusion": "conf",
            "flinch": "", "none": ""}
STAT = {"attack": "atk", "defense": "def", "special-attack": "spa", "special-defense": "spd", "speed": "spe", "accuracy": "acc", "evasion": "eva"}

moves = {}
for name, m in moves_raw.items():
    meta = m.get("meta") or {}
    cat = (meta.get("category") or {}).get("name", "")
    special = SPECIAL.get(name)
    if name in LEFT_OUT or (not special and cat not in PLAYABLE_CATS):
        continue
    ail = (meta.get("ailment") or {}).get("name", "none")
    if ail not in AILMENTS:
        if not special:
            continue
        ail = "none"
    if m["power"] is None and cat in ("damage",) and not special:
        continue
    target = m["target"]["name"]
    self_target = target in ("user", "users-field", "user-or-ally", "user-and-allies")
    stats = [[STAT[s["stat"]["name"]], s["change"]] for s in m.get("stat_changes", []) if s["stat"]["name"] in STAT]
    # A damaging move that also raises stats raises the user's ("damage-raise"); one that lowers lowers the target's.
    stats_on_self = self_target or cat == "damage-raise"
    moves[name] = {
        "name": en(m["names"]) or name.replace("-", " ").title(),
        "type": m["type"]["name"],
        "cls": m["damage_class"]["name"],
        "power": m["power"] or 0,
        "acc": m["accuracy"] or 0,
        "pp": m["pp"] or 10,
        "prio": m["priority"],
        "ail": "tox" if name in BADLY else AILMENTS[ail],
        "ail_ch": meta.get("ailment_chance", 0) or (100 if cat == "ailment" else 0),
        "crit": meta.get("crit_rate", 0) or 0,
        "drain": meta.get("drain", 0) or 0,
        "heal": meta.get("healing", 0) or 0,
        "flinch": meta.get("flinch_chance", 0) or 0,
        "hits": [meta.get("min_hits") or 1, meta.get("max_hits") or 1],
        "stats": stats,
        "stat_ch": meta.get("stat_chance", 0) or (100 if cat in ("net-good-stats",) else 0),
        "self": stats_on_self,
        "special": special or "",
        "text": en(m.get("flavor_text_entries", []), "flavor_text").replace("\n", " ").replace("\f", " "),
    }

def evo_text(d, into):
    trig = d["trigger"]["name"]
    if trig == "level-up":
        if d.get("min_level"):
            return {"kind": "level", "level": d["min_level"], "into": into, "time": d.get("time_of_day") or ""}
        if d.get("min_happiness"):
            return {"kind": "friend", "into": into, "time": d.get("time_of_day") or ""}
        if d.get("known_move_type") or d.get("known_move"):
            return {"kind": "other", "into": into, "text": "levels up knowing a special move"}
        if d.get("held_item"):
            return {"kind": "other", "into": into, "text": "levels up holding an item"}
        return {"kind": "other", "into": into, "text": "levels up in a special place"}
    if trig == "use-item":
        return {"kind": "item", "item": d["item"]["name"], "into": into}
    if trig == "trade":
        # Traded while holding an item (Onix with a Metal Coat): not yet; a plain trade evolves at once.
        if d.get("held_item"):
            return {"kind": "trade_item", "item": d["held_item"]["name"], "into": into}
        if d.get("trade_species"):
            return {"kind": "other", "into": into, "text": "is traded for a certain Pokemon"}
        return {"kind": "trade", "into": into}
    return {"kind": "other", "into": into, "text": trig.replace("-", " ")}

# Rarity (the owner's second table, 21 Nov 2026). Eight tiers: common, uncommon, rare, very_rare, ultra_rare,
# legendary (Legendary / Mythical), shiny_legendary (Shiny Legendary / Mythical), divine.
#   common      first stages of evolving families from Generations 1-2 (not the less common ones below)
#   uncommon    other first stages (later generations, the less common Gen 1-2 ones) and Pokemon that never evolve
#   rare        middle stages, babies, Bulbasaur, Charmander, Squirtle, Pikachu, the early pseudo-legendary stages,
#               and final stages that aren't powerful (base stats under 480)
#   very_rare   exceptional species (the list below: Ditto, Porygon, Lapras, Snorlax ...; the owner, 21 Nov 2026)
#   ultra_rare  pseudo-legendaries and powerful final stages (base stats 480 and up); never Legendary or Mythical
#   legendary   every Legendary and Mythical, Arceus too, but not Mew and Mewtwo
#   shiny_legendary  Mew and Mewtwo (their own higher tier)
#   divine      Armored Mewtwo (a special form, not in PokeAPI)
# A shiny is one tier up from its kind (common -> uncommon, uncommon -> rare ... legendary -> shiny_legendary; the owner
# moved shiny commons from shiny_legendary to uncommon on 21 Nov 2026); shiny Mew and Mewtwo shiny_legendary; shiny Arceus divine.
RARE_PICKS = {"bulbasaur", "charmander", "squirtle", "pikachu"}
LESS_COMMON = {"eevee", "abra", "gastly", "vulpix", "growlithe", "ponyta", "onix", "scyther", "cubone", "horsea", "slowpoke", "magnemite"}
PSEUDO_EARLY = {"dratini", "dragonair", "larvitar", "pupitar", "bagon", "shelgon", "beldum", "metang", "gible", "gabite", "deino",
                "zweilous", "goomy", "sliggoo", "jangmo-o", "hakamo-o", "dreepy", "drakloak", "frigibax", "arctibax"}
PSEUDO_FINAL = {"dragonite", "tyranitar", "salamence", "metagross", "garchomp", "hydreigon", "goodra", "kommo-o", "dragapult", "baxcalibur"}
ULTRA = {"ditto", "porygon", "porygon2", "porygon-z", "lapras", "snorlax", "munchlax", "aerodactyl", "kangaskhan", "chansey", "blissey",
         "unown", "spiritomb"}
SHINY_UP = {"common": "uncommon", "uncommon": "rare", "rare": "very_rare", "very_rare": "ultra_rare", "ultra_rare": "legendary",
            "legendary": "shiny_legendary", "shiny_legendary": "shiny_legendary", "divine": "divine"}

# The owner's rules of 22 Nov 2026 (the keys stay; their names: legendary is Epic, shiny_legendary is Celestial).
#   divine           shiny Legendary and Mythical Pokemon (their Megas too)
#   shiny_legendary  Celestial: Legendary and Mythical Pokemon (their Megas too)
#   shiny_legendary  ... and shiny Paradox Pokemon (release 23c, the owner: "paradox pokemon should be tagged epic as
#                    well, their shiny celestial")
#   legendary        Epic: pseudo-legendaries and the special rare kinds (the ULTRA list), shiny or not; shiny Megas;
#                    Paradox Pokemon (PARADOX)
#   ultra_rare       Mega Evolutions (and Primal Reversions)
#   very_rare        shiny second and final stages, shiny Pokemon that never evolve; shiny Bulbasaur, Charmander,
#                    Squirtle and Pikachu
#   rare             shiny first stages; Bulbasaur, Charmander, Squirtle and Pikachu
#   uncommon         second and final stages, Pokemon that never evolve
#   common           first stages that evolve (babies too)
# In that order of priority.
PARADOX = {"great-tusk", "scream-tail", "brute-bonnet", "flutter-mane", "slither-wing", "sandy-shocks", "roaring-moon", "walking-wake", "gouging-fire", "raging-bolt", "iron-treads", "iron-bundle", "iron-hands", "iron-jugulis", "iron-moth", "iron-thorns", "iron-valiant", "iron-leaves", "iron-boulder", "iron-crown"}
# The Ultra Beasts (release 23h): Epic, shiny Celestial, as the Paradox Pokemon.
ULTRA_BEASTS = {"nihilego", "buzzwole", "pheromosa", "xurkitree", "celesteela", "kartana", "guzzlord", "poipole", "naganadel", "stakataka", "blacephalon"}
def tier(slug):
    n = nodes[slug]
    sp = species_data[slug]
    if sp["is_legendary"] or sp["is_mythical"]:
        return "shiny_legendary", "divine"
    if slug in MEGAS:
        return "ultra_rare", "legendary"
    if slug in PARADOX:
        return "legendary", "shiny_legendary"
    if slug in ULTRA_BEASTS:  # release 26a: Ultra Rare, shiny Epic (the owner's Region 7 table)
        return "ultra_rare", "legendary"
    if slug in PSEUDO_FINAL or slug in ULTRA:
        return "legendary", "legendary"
    if slug in RARE_PICKS:
        return "rare", "very_rare"
    if not n["parent"] and n["kids"]:
        return "common", "rare"
    return "uncommon", "very_rare"

GROWTH = {"slow": "slow", "medium": "medium", "fast": "fast", "medium-slow": "medium_slow", "slow-then-very-fast": "erratic",
          "fast-then-very-slow": "fluctuating"}

species = {}
for slug in all_species:
    sp, p, n = species_data[slug], pokemon_data[slug], nodes[slug]
    st = {s["stat"]["name"]: s["base_stat"] for s in p["stats"]}
    t, ts = tier(slug)
    ls = [[lv, mv] for lv, mv in learn[slug] if mv in moves]
    if not ls:
        ls = [[1, "tackle"]]
    species[slug] = {
        # Its picture's number (a Mega's own, 10033 on), and the Pokedex number shown (a Mega shows its Pokemon's).
        "id": p["id"] if slug in BASE else sp["id"],
        "num": sp["id"],
        "mega": MEGAS.get(slug, ""),
        "name": (en(form_names[slug]["names"]) or en(form_names[slug].get("form_names", [])) or slug.replace("-", " ").title()) if slug in MEGAS else en(sp["names"]) or slug.title(),
        "genus": en(sp.get("genera", []), "genus"),
        "types": [t["type"]["name"] for t in sorted(p["types"], key=lambda x: x["slot"])],
        "stats": [st["hp"], st["attack"], st["defense"], st["special-attack"], st["special-defense"], st["speed"]],
        "catch": sp["capture_rate"],
        "exp": p["base_experience"] or 60,
        "growth": GROWTH.get(sp["growth_rate"]["name"], "medium"),
        "gen": GEN[sp["generation"]["name"]],
        "baby": sp["is_baby"],
        "legend": sp["is_legendary"] or sp["is_mythical"],
        # Mythical apart from Legendary (the owner's trading rule, 21 Nov 2026), and the body shape: Pokemon without
        # feet float along behind the trainer instead of stepping.
        "myth": sp["is_mythical"],
        "shape": (sp.get("shape") or {}).get("name", ""),
        # Tenths of a kilogram (Low Kick, Grass Knot, Heavy Slam, Heat Crash).
        "weight": p.get("weight") or 0,
        # Training points a beaten one gives (HP, Attack, Defense, Sp. Atk, Sp. Def, Speed).
        "ev": [next((s["effort"] for s in p["stats"] if s["stat"]["name"] == k), 0) for k in ("hp", "attack", "defense", "special-attack", "special-defense", "speed")],
        "family": n["chain"],
        "from": "" if slug in BASE else (n["parent"] or ""),
        # A gender-only evolution says whose (Gallade male, Froslass and Vespiquen female ...).
        "evolves": [dict(evo_text(d, k), **({"gender": "f" if d.get("gender") == 1 else "m"} if d.get("gender") else {})) for k in n["kids"] for d in nodes[k]["how"][:1]],
        # Gender (release 13b): eighths female (-1 genderless), whether the female looks different, the female form
        # that has its own stats, and the cosmetic forms a Pokemon can be born with.
        "gender_rate": 8 if slug in FEMALE_FORMS else sp["gender_rate"],
        "gdiff": bool(sp.get("has_gender_differences")),
        "female_form": next((f for f, b in FEMALE_FORMS.items() if b == slug and f in nodes), ""),
        "forms": FORMS.get(slug, []),
        "tier": t,
        "shiny_tier": ts,
        "learn": ls,
        "height": p["height"],
        "weight": p["weight"],
        # Abilities (release 10e): the ordinary ones by slot, and the hidden one (not given out yet).
        "abilities": [a["ability"]["name"] for a in sorted(p["abilities"], key=lambda x: x["slot"]) if not a["is_hidden"]],
        "hidden": next((a["ability"]["name"] for a in p["abilities"] if a["is_hidden"]), ""),
        "entry": next((e["flavor_text"] for e in sp["flavor_text_entries"] if e["language"]["name"] == "en" and e["version"]["name"] in ("heartgold", "soulsilver", "platinum", "x", "omega-ruby", "sword")), en(sp["flavor_text_entries"], "flavor_text")).replace("\n", " ").replace("\f", " "),
    }

# Type chart: attacking type -> {defending type: multiplier} (only the ones that aren't 1).
TYPES = ["normal", "fire", "water", "electric", "grass", "ice", "fighting", "poison", "ground", "flying", "psychic", "bug",
         "rock", "ghost", "dragon", "dark", "steel", "fairy"]
chart = {}
with cf.ThreadPoolExecutor(12) as pool:
    for tname, t in zip(TYPES, pool.map(lambda n: get(f"{API}/type/{n}"), TYPES)):
        r = t["damage_relations"]
        row = {}
        for d in r["double_damage_to"]:
            row[d["name"]] = 2.0
        for d in r["half_damage_to"]:
            row[d["name"]] = 0.5
        for d in r["no_damage_to"]:
            row[d["name"]] = 0.0
        chart[tname] = {k: v for k, v in row.items() if k in TYPES}

# Every ability a Pokemon here can have: its name and what it does (the engine plays the ones in src/wild/abilities.rs).
ability_names = sorted({a for s in species.values() for a in s["abilities"] + ([s["hidden"]] if s["hidden"] else [])})
abilities = {}
with cf.ThreadPoolExecutor(12) as pool:
    for aname, a in zip(ability_names, pool.map(lambda n: get(f"{API}/ability/{n}"), ability_names)):
        text = next((e["short_effect"] for e in a.get("effect_entries", []) if e["language"]["name"] == "en"), "")
        flavor = next((e["flavor_text"] for e in reversed(a.get("flavor_text_entries", [])) if e["language"]["name"] == "en"), "")
        abilities[aname] = {"name": en(a["names"]) or aname.replace("-", " ").title(), "text": (flavor or text).replace(chr(10), " ").replace(chr(12), " ")}

# Regional forms (release 23h, tools/wild_regional.py): Pokemon of their own, as the Megas are.
sys.path.insert(0, str(ROOT / "tools"))
import wild_regional
wild_regional.add(species, moves, get)
import wild_forms  # release 32a: every other form and the Gigantamax forms
wild_forms.add(species, moves, get)
import wild_costumes  # release 26a: the costume Pokemon
wild_costumes.add(species)
import wild_rarity  # release 33a: the seven rarities, by the owner's rules
wild_rarity.apply(species)

# Each move's shape for the animations (tools/wild_moveflags.py, release 13d), kept when the data is rebuilt.
FLAGS = ROOT / "data" / "wild_moveflags.json"
if FLAGS.exists():
    mflags = json.loads(FLAGS.read_text(encoding="utf-8"))
    for slug, mv in moves.items():
        if slug in mflags:
            mv["flags"] = mflags[slug]["flags"]
            mv["target"] = mflags[slug]["target"]

# How each Pokemon's picture looks (tools/wild_looks.py, release 13a), kept when the data is rebuilt.
LOOKS = ROOT / "data" / "wild_looks.json"
if LOOKS.exists():
    looks = json.loads(LOOKS.read_text(encoding="utf-8"))
    for slug, s in species.items():
        if slug in looks:
            s["look"] = looks[slug]
        if slug + "@f" in looks:
            s["look_f"] = looks[slug + "@f"]

out = {"version": 1, "species": species, "moves": moves, "types": chart, "abilities": abilities, "regions": regions["regions"], "starters": regions["starters"]}
OUT.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":"), sort_keys=True), encoding="utf-8")
counts = {}
for s in species.values():
    counts[s["tier"]] = counts.get(s["tier"], 0) + 1
print(f"{len(species)} Pokemon, {len(moves)} moves -> {OUT} ({OUT.stat().st_size // 1024} KB); tiers {counts}")
missing = [w["p"] for r in regions["regions"] for a in r["areas"] for w in a["wild"] if w["p"] not in species]
if missing:
    sys.exit(f"missing: {missing}")
