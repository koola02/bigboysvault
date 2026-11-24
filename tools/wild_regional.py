"""Regional forms (release 23h; the approved Part 2 plan: "regional forms where they fit").

Each form is a Pokemon of its own here, as the Megas are: its own stats, types, abilities, moves and picture; its
Pokedex entry, catch rate and growth are its Pokemon's. Only the forms that fit a region's land and generations:
  Frostveil Tundra (Gens 7-8, ice):  Alolan Vulpix and Sandshrew, Galarian Darumaka, Mr. Mime, Corsola and Yamask,
                                     Hisuian Zorua, Qwilfish and Sneasel
  Duskmire Marsh (Gen 9):            Paldean Wooper
  Voltaris City (Gens 1-3):   Alolan Grimer, Meowth, Geodude, Diglett, Raichu; Galarian Meowth, Zigzagoon, Weezing,
                              Slowpoke, Ponyta, Farfetch'd
and their own evolutions (an evolution the games give by trading or a special feat is a level here).

`add(species, moves, get)` adds them to a species table (tools/wild_data.py calls it on every rebuild); run alone, it
adds them to data/wild.json: python tools/wild_regional.py   (then python tools/wild_looks.py for their pictures)
"""
import json, pathlib, sys, concurrent.futures as cf

ROOT = pathlib.Path(__file__).resolve().parent.parent
API = "https://pokeapi.co/api/v2"

# form -> (its Pokemon, the generation it came in, the form it evolves from ("" none), how)
LV = lambda n: {"kind": "level", "level": n, "time": ""}
STONE = lambda s: {"kind": "item", "item": s}
FORMS = {
    "vulpix-alola": ("vulpix", 7, "", None),
    "ninetales-alola": ("ninetales", 7, "vulpix-alola", STONE("ice-stone")),
    "sandshrew-alola": ("sandshrew", 7, "", None),
    "sandslash-alola": ("sandslash", 7, "sandshrew-alola", STONE("ice-stone")),
    "darumaka-galar": ("darumaka", 8, "", None),
    "darmanitan-galar-standard": ("darmanitan", 8, "darumaka-galar", STONE("ice-stone")),
    "mr-mime-galar": ("mr-mime", 8, "", None),
    "corsola-galar": ("corsola", 8, "", None),
    "yamask-galar": ("yamask", 8, "", None),
    "zorua-hisui": ("zorua", 8, "", None),
    "zoroark-hisui": ("zoroark", 8, "zorua-hisui", LV(30)),
    "qwilfish-hisui": ("qwilfish", 8, "", None),
    "sneasel-hisui": ("sneasel", 8, "", None),
    "wooper-paldea": ("wooper", 9, "", None),
    "grimer-alola": ("grimer", 7, "", None),
    "muk-alola": ("muk", 7, "grimer-alola", LV(38)),
    "meowth-alola": ("meowth", 7, "", None),
    "persian-alola": ("persian", 7, "meowth-alola", LV(28)),
    "meowth-galar": ("meowth", 8, "", None),
    "geodude-alola": ("geodude", 7, "", None),
    "graveler-alola": ("graveler", 7, "geodude-alola", LV(25)),
    "golem-alola": ("golem", 7, "graveler-alola", LV(40)),
    "diglett-alola": ("diglett", 7, "", None),
    "dugtrio-alola": ("dugtrio", 7, "diglett-alola", LV(26)),
    "raichu-alola": ("raichu", 7, "", None),
    "zigzagoon-galar": ("zigzagoon", 8, "", None),
    "linoone-galar": ("linoone", 8, "zigzagoon-galar", LV(20)),
    "weezing-galar": ("weezing", 8, "", None),
    "slowpoke-galar": ("slowpoke", 8, "", None),
    "slowbro-galar": ("slowbro", 8, "slowpoke-galar", LV(37)),
    "ponyta-galar": ("ponyta", 8, "", None),
    "rapidash-galar": ("rapidash", 8, "ponyta-galar", LV(40)),
    "farfetchd-galar": ("farfetchd", 8, "", None),
    # Release 32a (the owner: "Just add the missing forms"): the rest of the regional forms.
    "rattata-alola": ("rattata", 7, "", None),
    "raticate-alola": ("raticate", 7, "rattata-alola", LV(20)),
    "exeggutor-alola": ("exeggutor", 7, "", None),
    "marowak-alola": ("marowak", 7, "", None),
    "articuno-galar": ("articuno", 8, "", None),
    "zapdos-galar": ("zapdos", 8, "", None),
    "moltres-galar": ("moltres", 8, "", None),
    "slowking-galar": ("slowking", 8, "", None),
    "stunfisk-galar": ("stunfisk", 8, "", None),
    "growlithe-hisui": ("growlithe", 8, "", None),
    "arcanine-hisui": ("arcanine", 8, "growlithe-hisui", STONE("fire-stone")),
    "voltorb-hisui": ("voltorb", 8, "", None),
    "electrode-hisui": ("electrode", 8, "voltorb-hisui", STONE("leaf-stone")),
    "typhlosion-hisui": ("typhlosion", 8, "", None),
    "samurott-hisui": ("samurott", 8, "", None),
    "lilligant-hisui": ("lilligant", 8, "", None),
    "braviary-hisui": ("braviary", 8, "", None),
    "sliggoo-hisui": ("sliggoo", 8, "", None),
    "goodra-hisui": ("goodra", 8, "sliggoo-hisui", LV(50)),
    "avalugg-hisui": ("avalugg", 8, "", None),
    "decidueye-hisui": ("decidueye", 8, "", None),
    "tauros-paldea-combat-breed": ("tauros", 9, "", None),
    "tauros-paldea-blaze-breed": ("tauros", 9, "", None),
    "tauros-paldea-aqua-breed": ("tauros", 9, "", None),
}
# Fully evolved forms met wild with no form before them here: at the place's top level + 4, as an evolved one is.
WILD_FINAL = {"exeggutor-alola", "marowak-alola", "slowking-galar", "typhlosion-hisui", "samurott-hisui", "lilligant-hisui", "braviary-hisui",
              "avalugg-hisui", "decidueye-hisui", "sliggoo-hisui"}
# A form that evolves into a Pokemon of its own (not another form): (form, into, how).
INTO = [
    ("mr-mime-galar", "mr-rime", LV(42)),
    ("corsola-galar", "cursola", LV(38)),
    ("yamask-galar", "runerigus", LV(34)),
    ("qwilfish-hisui", "overqwil", LV(40)),
    ("sneasel-hisui", "sneasler", LV(40)),
    ("wooper-paldea", "clodsire", LV(20)),
    ("meowth-galar", "perrserker", LV(28)),
    ("linoone-galar", "obstagoon", LV(35)),
    ("farfetchd-galar", "sirfetchd", LV(40)),
]
# Where each lives: (place, how often next to others of its rarity). Evolved forms come at the place's top level + 2
# (middle) or + 4 (last), as the region builder sets them.
PLACES = {
    "vulpix-alola": ("whitepine", 10), "ninetales-alola": ("whitepine", 3), "sandshrew-alola": ("rimefang", 10),
    "sandslash-alola": ("rimefang", 3), "darumaka-galar": ("howling_steppe", 10), "darmanitan-galar-standard": ("howling_steppe", 3),
    "mr-mime-galar": ("mirrorice", 6),
    "corsola-galar": ("mirrorice", 10), "yamask-galar": ("rimefang", 10), "zorua-hisui": ("shiverwood", 10),
    "zoroark-hisui": ("shiverwood", 3), "qwilfish-hisui": ("mirrorice", 10), "sneasel-hisui": ("aurora_ridge", 10),
    "wooper-paldea": ("fogmire", 10),
    "grimer-alola": ("rustbelt", 10), "muk-alola": ("rustbelt", 3), "meowth-alola": ("underline", 10),
    "persian-alola": ("underline", 3), "meowth-galar": ("ironport", 10), "geodude-alola": ("gigawatt_plant", 10),
    "graveler-alola": ("gigawatt_plant", 6), "golem-alola": ("gigawatt_plant", 3), "diglett-alola": ("circuit_park", 10),
    "dugtrio-alola": ("circuit_park", 3), "raichu-alola": ("skyline", 3), "zigzagoon-galar": ("underline", 10),
    "linoone-galar": ("underline", 6), "weezing-galar": ("voltaris_labs", 3), "slowpoke-galar": ("ironport", 10),
    "slowbro-galar": ("ironport", 3), "ponyta-galar": ("circuit_park", 10), "rapidash-galar": ("circuit_park", 3),
    "farfetchd-galar": ("rustbelt", 6),
    # (release 32a) The Alolan ones with the others in Voltaris; the Galarian birds each in a Celestial place that suits it;
    # the Hisuian ones in the cold north with the others; the Paldean Tauros in the marsh with Paldean Wooper.
    "rattata-alola": ("underline", 10), "raticate-alola": ("underline", 3), "exeggutor-alola": ("circuit_park", 3), "marowak-alola": ("gigawatt_plant", 3),
    "articuno-galar": ("seraph_temples", 1), "zapdos-galar": ("starpeak_mountains", 1), "moltres-galar": ("celestial_ruins", 1),
    "slowking-galar": ("ironport", 3), "stunfisk-galar": ("rustbelt", 6),
    "growlithe-hisui": ("whitepine", 10), "arcanine-hisui": ("whitepine", 3), "voltorb-hisui": ("shiverwood", 10), "electrode-hisui": ("shiverwood", 3),
    "typhlosion-hisui": ("everfrost", 3), "samurott-hisui": ("mirrorice", 3), "lilligant-hisui": ("pinehollow", 3), "braviary-hisui": ("aurora_ridge", 3),
    "sliggoo-hisui": ("everfrost", 6), "goodra-hisui": ("everfrost", 3), "avalugg-hisui": ("rimefang", 3), "decidueye-hisui": ("shiverwood", 3),
    "tauros-paldea-combat-breed": ("peatbog", 6), "tauros-paldea-blaze-breed": ("lanternfen", 6), "tauros-paldea-aqua-breed": ("bogwater", 6),
}


def place(regions):
    """Puts the forms in their places (tools/wild_regions_build.py calls it after filling the places)."""
    areas = {a["id"]: a for r in regions for a in r["areas"]}
    for a in areas.values():
        a["wild"] = [x for x in a["wild"] if x["p"] not in PLACES or PLACES[x["p"]][0] == a["id"]]
    for form, (aid, w) in PLACES.items():
        a = areas[aid]
        e = next((x for x in a["wild"] if x["p"] == form), None)
        if e is None:
            e = {"p": form, "w": w}
            a["wild"].append(e)
        frm = FORMS[form][2]
        if frm:
            e["level"] = a["levels"][1] + (2 if any(f[2] == form for f in FORMS.values()) else 4)
        elif form in WILD_FINAL:
            e["level"] = a["levels"][1] + 4


ADJ = {"alola": "Alolan", "galar": "Galarian", "hisui": "Hisuian", "paldea": "Paldean"}
PREF = ["sword-shield", "ultra-sun-ultra-moon", "sun-moon", "scarlet-violet", "legends-arceus", "brilliant-diamond-shining-pearl"]


def learnset(p, moves):
    best = {}
    for m in p["moves"]:
        name = m["move"]["name"]
        if name not in moves:
            continue
        for d in m["version_group_details"]:
            if d["move_learn_method"]["name"] != "level-up":
                continue
            g = d["version_group"]["name"]
            rank = PREF.index(g) if g in PREF else len(PREF)
            if name not in best or rank < best[name][0]:
                best[name] = (rank, d["level_learned_at"])
    ls = sorted([[max(1, lv), n] for n, (_, lv) in best.items()])
    return ls or [[1, "tackle"]]


def add(species, moves, get):
    with cf.ThreadPoolExecutor(8) as pool:
        got = dict(zip(FORMS, pool.map(lambda f: get(f"{API}/pokemon/{f}"), FORMS)))
    for form, (base, gen, frm, how) in FORMS.items():
        b, p = species[base], got[form]
        st = {s["stat"]["name"]: s["base_stat"] for s in p["stats"]}
        region = next((k for k in ADJ if f"-{k}" in form), "")
        e = dict(b)
        e.update({
            "id": p["id"], "name": f"{ADJ[region]} {b['name']}" + (f" ({form.split('-')[2].title()} Breed)" if "-breed" in form else ""), "gen": gen, "from": frm, "evolves": [],
            "types": [t["type"]["name"] for t in sorted(p["types"], key=lambda x: x["slot"])],
            "stats": [st["hp"], st["attack"], st["defense"], st["special-attack"], st["special-defense"], st["speed"]],
            "exp": p["base_experience"] or b["exp"], "height": p["height"], "weight": p["weight"],
            "ev": [next((s["effort"] for s in p["stats"] if s["stat"]["name"] == k), 0) for k in ("hp", "attack", "defense", "special-attack", "special-defense", "speed")],
            "abilities": [a["ability"]["name"] for a in sorted(p["abilities"], key=lambda x: x["slot"]) if not a["is_hidden"]],
            "hidden": next((a["ability"]["name"] for a in p["abilities"] if a["is_hidden"]), ""),
            "learn": learnset(p, moves), "female_form": "", "forms": [], "gdiff": False, "regional": base,
            # Rare, its shiny Very Rare: an unusual find wherever it lives (and so it can live in Region 6, Rare and up).
            "tier": "rare", "shiny_tier": "very_rare",
        })
        if b["legend"] or b["myth"]:  # (release 32a: a Legendary's form, as Galarian Articuno, keeps its Pokemon's rarity)
            e["tier"], e["shiny_tier"] = b["tier"], b["shiny_tier"]
        e.pop("look", None)
        e.pop("look_f", None)
        species[form] = e
    for form, (_, _, frm, how) in FORMS.items():
        if frm:
            species[frm]["evolves"].append(dict(how, into=form))
    for form, into, how in INTO:
        if into in species:
            species[form]["evolves"].append(dict(how, into=into))
    return species


if __name__ == "__main__":
    import urllib.request
    def get(url):
        req = urllib.request.Request(url, headers={"User-Agent": "wild-adventures-data/1.0"})
        for attempt in range(5):
            try:
                with urllib.request.urlopen(req, timeout=60) as r:
                    return json.load(r)
            except Exception:
                if attempt == 4:
                    raise
    rp = ROOT / "data" / "wild_regions.json"
    regions = json.loads(rp.read_text(encoding="utf-8"))
    place(regions["regions"])
    rp.write_bytes((json.dumps(regions, indent=2, ensure_ascii=False) + "\n").replace("\n", "\r\n").encode("utf-8"))
    path = ROOT / "data" / "wild.json"
    d = json.loads(path.read_text(encoding="utf-8"))
    add(d["species"], d["moves"], get)
    d["regions"] = regions["regions"]
    # Looks already made for these forms are kept.
    lp = ROOT / "data" / "wild_looks.json"
    if lp.exists():
        looks = json.loads(lp.read_text(encoding="utf-8"))
        for f in FORMS:
            if f in looks:
                d["species"][f]["look"] = looks[f]
    path.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":"), sort_keys=True), encoding="utf-8")
    print(f"{len(FORMS)} regional forms; {len(d['species'])} Pokemon")
    sys.exit(0)
