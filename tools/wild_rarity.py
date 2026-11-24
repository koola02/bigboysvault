"""The seven rarities (release 33a; the owner, 24 Nov 2026: "MAJOR REVAMP ON RARITY TABLE").

Every Pokemon gets, by the owner's rules (never by hand):
  - "tier": its rarity (common, uncommon, rare, very_rare, legendary = Epic, shiny_legendary = Celestial, divine);
  - "shiny_tier": its shiny's;
  - "group" and "shiny_group": the share of its rarity it is met in (`GROUPS` in src/wild.rs holds each group's part);
  - "line", "stage", "stages": its evolution line inside its group, and where it is in it (a three-stage line is met
    70% / 25% / 5%, a two-stage one 90% / 10%);
  - "lw": its line's weight inside its group (1; the costumes the owner's 70 / 25 / 4 / 1);
  - "ctier", "cstier": its rarity before this release, kept only for catching (the owner: "Preserve all existing Poke
    Ball catch rates and catch-rate calculations").

The rules, first that fits:
  Gigantamax (and Dynamax): Divine, Legendary/Mythical or not, shiny apart;
  Armored Mewtwo: Divine, its own share;  the costume Pikachu: Epic;  a Mega or Primal: Epic;
  an Ultra Beast or a Paradox Pokemon: Celestial;  a Legendary or Mythical Pokemon (its forms too): Divine;
  a regional form and its regional line (Sirfetch'd, Obstagoon, Clodsire ...): Very Rare; its shiny Epic;
  the owner's fifteen special Pokemon that don't evolve (Lapras, Rotom ...): Rare;
  the owner's twelve special lines (Dratini's ... Zorua's): Uncommon;  a baby: Uncommon;
  one that doesn't evolve: Uncommon;  every other evolution line: Common.
  A Common's shiny is Rare, an Uncommon's (and a Rare special's: the owner's table has no place for it, my call) Very
  Rare, a Very Rare's Epic, the rest keep their rarity.
  A form (Deoxys's Attack Forme, Heat Rotom, a female form ...) goes with its Pokemon, sharing its place in the line.

Run alone: python tools/wild_rarity.py   (tools/wild_data.py runs it on every rebuild)
"""
import json, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent

SPECIAL_SOLO = ["lapras", "rotom", "heracross", "spiritomb", "absol", "druddigon", "mimikyu", "dhelmise", "hawlucha", "dondozo",
                "kangaskhan", "sableye", "mawile", "tropius", "pachirisu"]
SPECIAL_LINES = ["dratini", "larvitar", "beldum", "bagon", "gible", "deino", "larvesta", "axew", "honedge", "goomy", "riolu", "zorua"]
ULTRA_BEASTS = ["nihilego", "buzzwole", "pheromosa", "xurkitree", "celesteela", "kartana", "guzzlord", "poipole", "naganadel", "stakataka", "blacephalon"]
PARADOX = ["great-tusk", "scream-tail", "brute-bonnet", "flutter-mane", "slither-wing", "sandy-shocks", "roaring-moon", "walking-wake", "gouging-fire",
           "raging-bolt", "iron-treads", "iron-bundle", "iron-hands", "iron-jugulis", "iron-moth", "iron-thorns", "iron-valiant", "iron-leaves", "iron-boulder", "iron-crown"]
# The costume Pikachu (the owner's table: Poncho 70%, Mimikyu Costume 25%, Detective 4%, Libre 1%; the ponchos share theirs).
COSTUME_LINES = {"mimikyu-costume": ("mimikyu-costume", 25), "pikachu-detective": ("pikachu-detective", 4), "pikachu-libre": ("pikachu-libre", 1)}
# The evolutions only a regional form has (the data has them evolving from the ordinary Pokemon): each in its regional line.
REGIONAL_EVOS = {"sirfetchd": "farfetchd-galar", "obstagoon": "linoone-galar", "perrserker": "meowth-galar", "cursola": "corsola-galar",
                 "mr-rime": "mr-mime-galar", "runerigus": "yamask-galar", "clodsire": "wooper-paldea", "overqwil": "qwilfish-hisui", "sneasler": "sneasel-hisui"}
SHINY_OF = {"common": "shiny_common", "unc_line": "shiny_unc_line", "unc_solo": "shiny_unc_solo", "unc_baby": "shiny_unc_baby",
            "rare_solo": "shiny_unc_solo", "regional": "shiny_regional", "costume": "costume_shiny", "mega": "mega_shiny", "armored": "armored",
            "ub": "ub_shiny", "paradox": "paradox_shiny", "legend": "legend_shiny", "myth": "myth_shiny", "gmax": "gmax_shiny",
            "gmax_legend": "gmax_legend_shiny"}
TIER_OF = {"common": "common", "unc_line": "uncommon", "unc_solo": "uncommon", "unc_baby": "uncommon", "rare_solo": "rare", "shiny_common": "rare",
           "regional": "very_rare", "shiny_unc_line": "very_rare", "shiny_unc_solo": "very_rare", "shiny_unc_baby": "very_rare",
           "shiny_regional": "legendary", "costume": "legendary", "costume_shiny": "legendary", "mega": "legendary", "mega_shiny": "legendary",
           "ub": "shiny_legendary", "ub_shiny": "shiny_legendary", "paradox": "shiny_legendary", "paradox_shiny": "shiny_legendary",
           "legend": "divine", "legend_shiny": "divine", "armored": "divine", "myth": "divine", "myth_shiny": "divine",
           "gmax": "divine", "gmax_shiny": "divine", "gmax_legend": "divine", "gmax_legend_shiny": "divine"}


def classify(species):
    D = species
    frm = lambda k: REGIONAL_EVOS[k] if k in REGIONAL_EVOS and REGIONAL_EVOS[k] in D else (D[k].get("from") or "")
    evos = lambda k: [e["into"] for e in D[k].get("evolves", []) if e["into"] in D and not (e["into"] in REGIONAL_EVOS and not D[k].get("regional"))]
    female_of = {s["female_form"]: k for k, s in D.items() if s.get("female_form")}

    def base(k):
        """The Pokemon a form belongs to (itself if none)."""
        for _ in range(6):
            s = D[k]
            b = s.get("variant") or female_of.get(k)
            if not b or b not in D or s.get("dynamax"):
                return k
            k = b
        return k

    def regional_line(k):
        for _ in range(6):
            s = D.get(k)
            if not s:
                return False
            if s.get("regional"):
                return True
            k = frm(k)
        return False

    special_line = set()
    for r in SPECIAL_LINES:
        todo = [r]
        while todo:
            k = todo.pop()
            special_line.add(k)
            todo += [x for x in evos(k) if not D[x].get("regional")] if k in D else []

    def group(k):
        s = D[k]
        if s.get("dynamax"):
            b = D.get(s["dynamax"], s)
            return "gmax_legend" if (b.get("legend") or b.get("myth")) else "gmax"
        if s.get("costume"):
            return "armored" if k == "mewtwo-armored" else "costume"
        if s.get("mega"):
            return "mega"
        b = base(k)
        sb = D[b]
        if b in ULTRA_BEASTS:
            return "ub"
        if b in PARADOX:
            return "paradox"
        if sb.get("myth"):
            return "myth"
        if sb.get("legend"):
            return "legend"
        if regional_line(b):
            return "regional"
        if b in SPECIAL_SOLO:
            return "rare_solo"
        if b in special_line:
            return "unc_line"
        if sb.get("baby"):
            return "unc_baby"
        if not frm(b) and not evos(b):
            return "unc_solo"
        return "common"

    groups = {k: group(k) for k in D}
    # Lines inside a group: a Pokemon's parent is the one it evolves from, when that one is in the same group.
    def parent(k):
        f = frm(k)
        return f if f in D and groups.get(f) == groups[k] and not D[k].get("mega") and not D[k].get("dynamax") and not D[k].get("costume") else ""

    def depth(k):
        d, x = 1, k
        while parent(x) and d < 6:
            x, d = parent(x), d + 1
        return d, x

    info = {}
    for k in D:
        b = base(k) if not (D[k].get("mega") or D[k].get("dynamax") or D[k].get("costume")) else k
        st, top = depth(b)
        info[k] = (top, st)
    longest = {}
    for k, (top, st) in info.items():
        longest[(groups[k], top)] = max(longest.get((groups[k], top), 0), st)
    out = {}
    for k, s in D.items():
        g = groups[k]
        top, st = info[k]
        lw = 1
        line = top
        if g == "costume":
            line, lw = COSTUME_LINES.get(k, ("poncho", 70))
        out[k] = {"tier": TIER_OF[g], "shiny_tier": TIER_OF[SHINY_OF[g]], "group": g, "shiny_group": SHINY_OF[g],
                  "line": line, "stage": st, "stages": longest[(g, top)], "lw": lw}
    return out


def apply(species):
    got = classify(species)
    for k, s in species.items():
        # (its rarity before release 33a, for catching; kept through every rebuild)
        s.setdefault("ctier", s.get("tier", "common"))
        s.setdefault("cstier", s.get("shiny_tier", "rare"))
        s.update(got[k])
    return species


if __name__ == "__main__":
    path = ROOT / "data" / "wild.json"
    d = json.loads(path.read_text(encoding="utf-8"))
    apply(d["species"])
    path.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":"), sort_keys=True), encoding="utf-8")
    from collections import Counter
    print(Counter(s["group"] for s in d["species"].values()))
