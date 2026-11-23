"""Voltaris City (Region 6) with every generation; the Paradox Pokemon and Ultra Beasts kept for Region 7 (release 24d).

The owner, 23 Nov 2026: "Voltaris city will now be mixed of all generations but higher levels. Keep the megas
percentage. Remove paradox and ultra beast pokemon in region. Theyll be in region 7. Keep the rest. Remove from duskmire
region. Region 6 voltaris dont include paradox and ultrabeast either."

  * Every region: the Paradox Pokemon and Ultra Beasts come out of every wild place (they had lived in the Duskmire Marsh
    and the Frostveil Tundra); they turn up only in Region 7, when it is built (tools/wild_regions_build.py `PLAN`).
  * Voltaris City: the Pokemon of Generations 4-9 join its Generations 1-3, at its own (higher) levels. Each goes to the
    open place that suits its types best (the same weights as tools/wild_region56_build.py), at the levels that place
    already gives each stage; the Legendary, Mythical, pseudo-legendary and special kinds and the Megas of every
    generation join every wild place, the secret ones too. Everything else stays as it is: Rare and up only, the
    regional forms, the secret places, the levels. The Megas keep Ultra Rare's own share (src/wild.rs), so the chance of
    meeting a Mega doesn't change.

Works on data/wild_regions.json as it is now (the region builders would undo later changes) and copies the regions into
data/wild.json. Run again safely: python tools/wild_region6_allgens.py
"""
import json, pathlib, collections

ROOT = pathlib.Path(__file__).resolve().parent.parent
PARADOX = {"great-tusk", "scream-tail", "brute-bonnet", "flutter-mane", "slither-wing", "sandy-shocks", "roaring-moon", "walking-wake", "gouging-fire", "raging-bolt", "iron-treads", "iron-bundle", "iron-hands", "iron-jugulis", "iron-moth", "iron-thorns", "iron-valiant", "iron-leaves", "iron-boulder", "iron-crown"}
ULTRA_BEASTS = {"nihilego", "buzzwole", "pheromosa", "xurkitree", "celesteela", "kartana", "guzzlord", "poipole", "naganadel", "stakataka", "blacephalon"}
REGION_7_ONLY = PARADOX | ULTRA_BEASTS
PSEUDO_FINAL = {"dragonite", "tyranitar", "salamence", "metagross", "garchomp", "hydreigon", "goodra", "kommo-o", "dragapult", "baxcalibur"}
SPECIAL = {"ditto", "porygon", "porygon2", "porygon-z", "lapras", "snorlax", "munchlax", "aerodactyl", "kangaskhan", "chansey", "blissey", "unown", "spiritomb"}
# Voltaris City's open places: what suits each (type weights) and how far along the city it is (first stages lean to
# the early places, final stages to the later ones).
THEMES = {
    "circuit_park": ({"normal": 2, "grass": 2, "bug": 2, "flying": 1, "fairy": 1}, 0),
    "ironport": ({"water": 2, "fighting": 2, "normal": 1, "flying": 1, "ice": 1}, 1),
    "voltaris_labs": ({"psychic": 2, "steel": 2, "poison": 2, "electric": 1, "fairy": 1}, 1),
    "gigawatt_plant": ({"electric": 2, "fire": 2, "steel": 1, "rock": 1}, 1.5),
    "underline": ({"dark": 2, "ghost": 2, "rock": 2, "ground": 2, "poison": 1}, 2),
    "rustbelt": ({"steel": 2, "poison": 2, "ground": 1, "fire": 1, "fighting": 1}, 2.5),
    "skyline": ({"flying": 2, "dragon": 2, "psychic": 2, "dark": 1, "electric": 1}, 3),
}

def main():
    rp, dp = ROOT / "data" / "wild_regions.json", ROOT / "data" / "wild.json"
    regions = json.loads(rp.read_text(encoding="utf-8"))
    data = json.loads(dp.read_text(encoding="utf-8"))
    sp = data["species"]

    # 1. Paradox Pokemon and Ultra Beasts out of every place (Region 7's own).
    gone = collections.Counter()
    for reg in regions["regions"]:
        for a in reg["areas"]:
            before = len(a["wild"])
            a["wild"] = [w for w in a["wild"] if w["p"] not in REGION_7_ONLY]
            gone[reg["id"]] += before - len(a["wild"])

    # 2. Voltaris City: every generation.
    reg = next(r for r in regions["regions"] if r["id"] == "voltaris")
    areas = {a["id"]: a for a in reg["areas"]}
    present = {w["p"] for a in reg["areas"] for w in a["wild"]}
    female = {s["female_form"] for s in sp.values() if s.get("female_form")}

    def parent(k):
        return sp[k].get("from") or ""
    def min_level(k):
        p = parent(k)
        if not p or p not in sp:
            return 1
        lv = next((e.get("level", 0) for e in sp[p]["evolves"] if e["into"] == k and e.get("kind") == "level"), 0)
        return max(lv, min_level(p))
    def stage(k):
        s = sp[k]
        kids = bool(s["evolves"])
        if not parent(k):
            return 0 if kids else 1
        return 1 if kids else 2
    def everywhere(k):
        s = sp[k]
        return s["legend"] or k in PSEUDO_FINAL or k in SPECIAL or bool(s.get("mega"))
    def usual_level(a, pick):
        """The level this place already gives one kind of entry (its most common), else None."""
        c = collections.Counter(w.get("level") for w in a["wild"] if pick(w) and w.get("level"))
        return c.most_common(1)[0][0] if c else None

    wanted = [k for k, s in sp.items() if k not in present and k not in REGION_7_ONLY and k not in female and not s.get("regional") and not s.get("costume")]
    count = {pid: 0 for pid in THEMES}
    added = collections.Counter()
    for k in sorted(wanted, key=lambda k: (sp[k].get("num") or sp[k]["id"], k)):
        s = sp[k]
        if everywhere(k):
            for a in reg["areas"]:
                if a.get("tied") or not a["wild"]:
                    continue
                lv = usual_level(a, lambda w: w["w"] == 1 and everywhere(w["p"])) or a["levels"][1] + 4
                a["wild"].append({"p": k, "w": 1, "level": max(lv, min_level(k))})
                added[a["id"]] += 1
            continue
        types = s["types"]
        st = stage(k)
        want = {0: 0, 1: 1.5, 2: 3}[st]
        def score(pid):
            th, rank = THEMES[pid]
            return (sum(th.get(t, 0) * (1.5 if i == 0 else 1) for i, t in enumerate(types)) - 0.45 * abs(want - rank), -count[pid])
        best = max(THEMES, key=score)
        a = areas[best]
        e = {"p": k, "w": {0: 10, 1: 6, 2: 3}[st]}
        if st == 2 or (st == 1 and parent(k)):
            usual = usual_level(a, lambda w: w["w"] == (3 if st == 2 else 6)) or a["levels"][1] + (3 if st == 2 else 2)
            e["level"] = max(usual, min_level(k))
        a["wild"].append(e)
        count[best] += 1
        added[best] += 1

    rp.write_bytes((json.dumps(regions, indent=2, ensure_ascii=False) + "\n").replace("\n", "\r\n").encode("utf-8"))
    data["regions"] = regions["regions"]
    dp.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":"), sort_keys=True), encoding="utf-8")
    print("taken out (Region 7's):", dict(gone))
    print("added to Voltaris City:", dict(added))
    print({a["id"]: len(a["wild"]) for a in reg["areas"]})


if __name__ == "__main__":
    main()
