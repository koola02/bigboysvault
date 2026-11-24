"""Regions 7 and 8: who lives where (release 26b-26c; the owner's brief of 23 Nov 2026).

  Region 7, the Solstice Desert: every Pokemon of Generations 1-9, the Paradox Pokemon and Ultra Beasts (theirs alone),
    Megas; Rare and up only (the owner's plan of the eight regions, tools/wild_regions_build.py `PLAN`).
  Region 8, the Celestial Highlands: every Pokemon of Generations 1-9, the Paradox Pokemon and Ultra Beasts too (the
    owner, 24 Nov 2026: "Paradox and ultrabeast starts at 7"), Megas. Release 27a: every rarity, Common to Divine, in
    Regions 7 and 8 (the owner: "All common to divine are present in 6-8 but higher levels"). Every Pokemon there (not the Megas) can also be met as a Dynamax Pokemon ("<kind>-dynamax",
    made when the data loads: src/wild.rs `DATA`).
The same rules as the other regions: Legendary, Mythical, pseudo-legendary, special kinds and the region's Megas in every
wild place; every other Pokemon in the one place that suits its types best (first stages lean to the early places, final
stages to the later ones); towns have none. Levels: each region's band (src/wild.rs `REGION_LEVELS`), places a little
higher the deeper in. Works from data/wild.json's species (all generations are there); writes data/wild_regions.json
and copies the regions into data/wild.json. Run again safely: python tools/wild_region78_build.py [7] [8]
"""
import json, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from wild_region6_allgens import REGION_7_ONLY, PSEUDO_FINAL, SPECIAL

ROOT = pathlib.Path(__file__).resolve().parent.parent
# (id, name, unlock, levels, type weights or None for a town, how far along, map if not the region's own)
PLANS = {
    7: ("solstice", "Solstice Desert", "", [
        # (release 29e: the six landscapes' new names; the Emerald Oasis's Pokémon are the forest's and the water's)
        ("sunspire", "Sunspire City", 75, [44, 48], None, 0, None),
        ("dune_sea", "Golden Dune Sea", 75, [44, 49], {"ground": 2, "rock": 2, "bug": 2, "normal": 1, "fire": 1, "dragon": 1, "dark": 1}, 0, None),
        ("mirage_oasis", "Emerald Oasis", 76, [45, 50], {"water": 2, "grass": 2, "bug": 2, "fairy": 1, "normal": 1, "flying": 1}, 0.5, None),
        ("pyramid_valley", "Ancient Sunken Ruins", 78, [47, 52], {"ghost": 2, "psychic": 2, "steel": 1, "rock": 1, "ground": 1, "dark": 1}, 1.5, None),
        ("sunscar_canyon", "Crimson Canyon", 80, [49, 54], {"rock": 2, "fighting": 2, "fire": 2, "flying": 2, "dragon": 1, "steel": 1}, 2, None),
        ("hidden_temple", "Sunstone Highlands", 82, [51, 56], {"psychic": 2, "fairy": 2, "dragon": 2, "ghost": 1, "electric": 1, "ice": 1}, 2.5, None),
        ("ancient_ruins", "Forgotten Underground", 85, [53, 58], {"ghost": 2, "dark": 2, "steel": 2, "rock": 1, "poison": 1}, 3, "solstice_ruins"),
        # Release 29c: the pyramids you can enter and the Buried City.
        ("moon_pyramid", "Pyramid Of The Moon", 78, [48, 53], {"ghost": 2, "dark": 2, "psychic": 1, "poison": 1, "bug": 1}, 1.5, "moon_pyramid"),
        ("star_pyramid", "Pyramid Of The Stars", 78, [48, 53], {"psychic": 2, "steel": 2, "fairy": 1, "electric": 1, "rock": 1}, 1.5, "star_pyramid"),
        ("buried_city", "The Buried City", 80, [50, 55], {"ground": 2, "rock": 2, "steel": 1, "ghost": 1, "dragon": 1}, 2, "buried_city"),
    ]),
    8: ("celestial", "Celestial Highlands", "", [
        ("haloreach", "Haloreach", 90, [50, 54], None, 0, None),
        ("skyreach_isles", "Skyreach Isles", 90, [50, 55], {"flying": 2, "fairy": 2, "normal": 1, "grass": 1, "bug": 1}, 0, None),
        ("cloudfall_cascades", "Cloudfall Cascades", 91, [51, 57], {"water": 2, "ice": 2, "grass": 1, "dragon": 1, "bug": 1}, 0.5, None),
        ("starpeak_mountains", "Starpeak Mountains", 93, [53, 59], {"rock": 2, "steel": 2, "ground": 2, "fighting": 2, "ice": 1}, 1.5, None),
        ("seraph_temples", "The Seraph Temples", 95, [55, 61], {"psychic": 2, "fairy": 2, "ghost": 2, "electric": 1, "fire": 1}, 2.5, None),
        ("celestial_ruins", "Celestial Ruins", 97, [58, 64], {"dragon": 2, "dark": 2, "ghost": 1, "steel": 1, "poison": 1, "fire": 1}, 3, None),
        # Release 29c: the halls inside the Sky Palace and the Seraph Temple (no Rare inside: release 29a).
        ("palace_halls", "Sky Palace Halls", 95, [56, 62], {"psychic": 2, "fairy": 2, "steel": 2, "dragon": 1, "normal": 1, "flying": 1}, 2.5, "sky_palace"),
        ("seraph_halls", "Seraph Temple Halls", 95, [56, 62], {"ghost": 2, "psychic": 2, "fire": 2, "electric": 1, "fairy": 1}, 2.5, "seraph_halls"),
    ]),
}

rp, dp = ROOT / "data" / "wild_regions.json", ROOT / "data" / "wild.json"
regions = json.loads(rp.read_text(encoding="utf-8"))
data = json.loads(dp.read_text(encoding="utf-8"))
sp = data["species"]
female = {s["female_form"] for s in sp.values() if s.get("female_form")}
parent = lambda k: sp[k].get("from") or ""
def min_level(k):
    p = parent(k)
    if not p or p not in sp: return 1
    lv = next((e.get("level", 0) for e in sp[p]["evolves"] if e["into"] == k and e.get("kind") == "level"), 0)
    return max(lv, min_level(p))
def stage(k):
    kids = bool(sp[k]["evolves"])
    return (0 if kids else 1) if not parent(k) else (1 if kids else 2)
which = [int(a) for a in sys.argv[1:]] or list(PLANS)
for n in which:
    rid, rname, min_tier, places = PLANS[n]
    everyone = [k for k, s in sp.items() if not s.get("regional") and not s.get("costume") and k not in female]
    everywhere = sorted(k for k in everyone if sp[k]["legend"] or k in PSEUDO_FINAL or k in SPECIAL or sp[k].get("mega") or (n >= 7 and k in REGION_7_ONLY))
    rest = [k for k in everyone if k not in everywhere]
    wild = [p for p in places if p[4]]
    lives = {p[0]: [] for p in wild}; count = {p[0]: 0 for p in wild}
    for k in sorted(rest, key=lambda k: (sp[k].get("num") or sp[k]["id"], k)):
        types, want = sp[k]["types"], {0: 0, 1: 1.5, 2: 3}[stage(k)]
        best = max(wild, key=lambda p: (sum(p[4].get(t, 0) * (1.5 if i == 0 else 1) for i, t in enumerate(types)) - 0.45 * abs(want - p[5]), -count[p[0]]))
        lives[best[0]].append(k); count[best[0]] += 1
    areas = []
    for pid, name, unlock, levels, theme, rank, mp in places:
        a = {"id": pid, "name": name, "unlock": unlock, "levels": levels}
        if mp: a["map"] = mp
        if not theme:
            a["wild"] = []
        else:
            top, out = levels[1], []
            for k in lives[pid]:
                st = stage(k); e = {"p": k, "w": {0: 10, 1: 6, 2: 3}[st]}
                if st == 2 or (st == 1 and parent(k)): e["level"] = max(top + (4 if st == 2 else 2), min_level(k))
                out.append(e)
            for k in everywhere: out.append({"p": k, "w": 1, "level": max(top + 5, min_level(k))})
            if n == 8:
                # Release 26c: every Pokemon here can also be met as a Dynamax Pokemon (not the Megas), as often as
                # itself; its rarity is its own (src/wild.rs `dynamax_tier`: Epic, or Celestial for a Legendary).
                out += [dict(e, p=e["p"] + "-dynamax") for e in list(out) if not sp[e["p"]].get("mega")]
            a["wild"] = out
            if min_tier: a["min_tier"] = min_tier
            # Release 29a (the owner, 24 Nov 2026): no Common in Region 7; in Region 8 no Common or Uncommon outside and
            # no Rare in its temple halls, and each Pokemon's own shiny chance instead of the rarities' shiny slice.
            a["without"] = (["rare"] if mp else ["common", "uncommon"]) if n == 8 else ["common"]
            if n == 8: a["own_shiny"] = True
        areas.append(a)
    # (release 29c: kept in its place; the game counts regions by their order)
    new = {"id": rid, "name": rname, "areas": areas}
    at = next((i for i, r in enumerate(regions["regions"]) if r["id"] == rid), None)
    if at is None: regions["regions"].append(new)
    else: regions["regions"][at] = new
    print(rid, {a["id"]: len(a["wild"]) for a in areas}, len(everywhere), "everywhere")
rp.write_bytes((json.dumps(regions, indent=2, ensure_ascii=False) + "\n").replace("\n", "\r\n").encode("utf-8"))
data["regions"] = regions["regions"]
dp.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":"), sort_keys=True), encoding="utf-8")
