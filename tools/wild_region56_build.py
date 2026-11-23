"""Regions 5 and 6 (release 21a; the owner, 23 Nov 2026: "proceed with region 5 applying the previous info i provided with
region 1 as always the perfect model for everything. Region 5 - Duskmire Marsh. Environment: Swamps, abandoned houses,
haunted forests, foggy wetlands. Also work with region 6. Region 6 - Voltaris City. Environment: Modern city,
laboratories, power plants, underground subway").

The same rules as tools/wild_region4_build.py (and tools/wild_regions_build.py's plan of the eight regions):
  Region 5: Generation 9 and Megas (the Megas of its generations), every rarity;
  Region 6: Generations 1-3 and Megas, Rare and up only (no Common or Uncommon).
Every Pokemon of the generations can turn up; Legendary, Mythical, pseudo-legendary, special kinds and the region's
Megas in every wild place; the rest in the one place that suits its types best; towns have none; villages keep four
tied Pokemon. Then the pipeline: wild_data, wild_signatures, wild_newsigs, wild_moveflags, wild_looks.

Release 24d: superseded for Voltaris City by tools/wild_region6_allgens.py (every generation; no Paradox Pokemon or Ultra
Beasts in Regions 5 or 6: they belong to Region 7). Running this again would undo the later levels and secret places.

Run: python tools/wild_region56_build.py
"""
import json, pathlib, urllib.request, concurrent.futures as cf
ROOT = pathlib.Path(__file__).resolve().parent.parent
REGIONS = ROOT / "data" / "wild_regions.json"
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


REGIONS_PLAN = {
  "duskmire": ("Duskmire Marsh", [9], "", [
    ("murkhollow", "Murkhollow Town", 45, [45, 49], None, 0),
    ("fogmire", "Fogmire Wetlands", 45, [45, 49], {"water": 2, "poison": 2, "grass": 2, "bug": 1, "normal": 1}, 0),
    ("bogwater", "Bogwater Village", 45, [45, 49], None, 0),
    ("witherwood", "Witherwood", 46, [46, 51], {"ghost": 2, "dark": 2, "grass": 1, "bug": 2, "poison": 1, "fairy": 1}, 0.5),
    ("sunken_hamlet", "Sunken Hamlet", 47, [47, 52], {"ghost": 2, "normal": 2, "psychic": 2, "dark": 1, "steel": 1}, 1),
    ("peatbog", "Peat Bog", 48, [48, 53], {"ground": 2, "poison": 2, "rock": 2, "fighting": 2, "water": 1}, 1.5),
    ("lanternfen", "Lantern Fen", 49, [49, 55], {"electric": 2, "fire": 2, "fairy": 2, "flying": 2, "bug": 1}, 2),
    ("drowned_grove", "Drowned Grove", 51, [51, 57], {"water": 2, "grass": 1, "dragon": 2, "ice": 1, "ghost": 1}, 2.5),
    ("mirebarrow", "Mire Barrow", 53, [53, 60], {"ghost": 2, "rock": 2, "dark": 2, "steel": 2, "dragon": 1, "psychic": 1}, 3),
  ], {"bogwater": ["lechonk", "tarountula", "smoliv", "shroodle"]}),
  "voltaris": ("Voltaris City", [1, 2, 3], "rare", [
    ("voltaris", "Voltaris City", 60, [60, 64], None, 0),
    ("circuit_park", "Circuit Park", 60, [60, 64], {"normal": 2, "grass": 2, "bug": 2, "flying": 1, "fairy": 1}, 0),
    ("ironport", "Ironport Docks", 61, [61, 66], {"water": 2, "fighting": 2, "normal": 1, "flying": 1, "ice": 1}, 1),
    ("voltaris_labs", "Voltaris Labs", 62, [62, 67], {"psychic": 2, "steel": 2, "poison": 2, "electric": 1, "fairy": 1}, 1),
    ("gigawatt_plant", "Gigawatt Plant", 63, [63, 68], {"electric": 2, "fire": 2, "steel": 1, "rock": 1}, 1.5),
    ("underline", "Underline Subway", 64, [64, 70], {"dark": 2, "ghost": 2, "rock": 2, "ground": 2, "poison": 1}, 2),
    ("rustbelt", "Rustbelt Yard", 65, [65, 71], {"steel": 2, "poison": 2, "ground": 1, "fire": 1, "fighting": 1}, 2.5),
    ("skyline", "Skyline Rooftops", 68, [68, 75], {"flying": 2, "dragon": 2, "psychic": 2, "dark": 1, "electric": 1}, 3),
  ], {}),
}
PSEUDO_FINAL = {"dragonite", "tyranitar", "salamence", "metagross", "garchomp", "hydreigon", "goodra", "kommo-o", "dragapult", "baxcalibur"}
SPECIAL = {"ditto", "porygon", "porygon2", "porygon-z", "lapras", "snorlax", "munchlax", "aerodactyl", "kangaskhan", "chansey",
           "blissey", "unown", "spiritomb"}

all_forms = [p["name"] for p in get(f"{API}/pokemon?limit=3000")["results"] if "-mega" in p["name"] or "-primal" in p["name"]]
with cf.ThreadPoolExecutor(12) as pool:
    forms = dict(zip(all_forms, pool.map(lambda n: get(f"{API}/pokemon/{n}"), all_forms)))
megas = {n: p["species"]["name"] for n, p in forms.items() if p["sprites"].get("front_default")}

regions = json.loads(REGIONS.read_text(encoding="utf-8"))
for rid, (rname, gens, min_tier, PLACES, TIED) in REGIONS_PLAN.items():
    gen_of = {}
    for g in gens:
        for s in get(f"{API}/generation/{g}")["pokemon_species"]:
            gen_of[s["name"]] = g
    names = sorted(gen_of)
    with cf.ThreadPoolExecutor(12) as pool:
        sp = dict(zip(names, pool.map(lambda n: get(f"{API}/pokemon-species/{n}"), names)))
        chain_urls = sorted({s["evolution_chain"]["url"] for s in sp.values()})
        chains = dict(zip(chain_urls, pool.map(get, chain_urls)))
        poke = dict(zip(names, pool.map(lambda n: get(next(v for v in sp[n]["varieties"] if v["is_default"])["pokemon"]["url"]), names)))
    stage = {}
    def walk(node, depth):
        kids = node["evolves_to"]; n = node["species"]["name"]
        stage[n] = (0 if kids else 1) if depth == 0 else (1 if kids else 2)
        for k in kids: walk(k, depth + 1)
    for ch in chains.values(): walk(ch["chain"], 0)
    legend = lambda n: sp[n]["is_legendary"] or sp[n]["is_mythical"]
    wild_places = [p for p in PLACES if p[4]]
    top = {p[0]: p[3][1] for p in wild_places}
    my_megas = sorted(m for m, b in megas.items() if gen_of.get(b) in gens)
    everywhere = [n for n in names if legend(n) or n in PSEUDO_FINAL or n in SPECIAL] + my_megas
    count = {p[0]: 0 for p in wild_places}; lives = {p[0]: [] for p in wild_places}
    for n in names:
        if n in everywhere: continue
        types = [t["type"]["name"] for t in sorted(poke[n]["types"], key=lambda t: t["slot"])]
        want = {0: 0, 1: 1.5, 2: 3}[stage.get(n, 1)]
        def score(p):
            th, rank = p[4], p[5]
            s2 = sum(th.get(t, 0) * (1.5 if i == 0 else 1) for i, t in enumerate(types))
            return (s2 - 0.45 * abs(want - rank), -count[p[0]])
        best = max(wild_places, key=score); lives[best[0]].append(n); count[best[0]] += 1
    areas = []
    for pid, name, unlock, levels, theme, rank in PLACES:
        a = {"id": pid, "name": name, "unlock": unlock, "levels": levels}
        if pid in TIED:
            a["tied"] = True; a["wild"] = [{"p": p, "w": 1} for p in TIED[pid]]
        elif not theme:
            a["wild"] = []
        else:
            out = []
            for n in sorted(lives[pid], key=lambda n: sp[n]["id"]):
                st = stage.get(n, 1); e = {"p": n, "w": {0: 10, 1: 6, 2: 3}[st]}
                if st == 2 or (st == 1 and sp[n].get("evolves_from_species")): e["level"] = top[pid] + (4 if st == 2 else 2)
                out.append(e)
            for n in everywhere: out.append({"p": n, "w": 1, "level": top[pid] + 5})
            a["wild"] = out
            if min_tier: a["min_tier"] = min_tier
        areas.append(a)
    regions["regions"] = [r for r in regions["regions"] if r["id"] != rid] + [{"id": rid, "name": rname, "areas": areas}]
    print(rid, {a["id"]: len(a["wild"]) for a in areas}, len(names), "kinds,", len(everywhere), "everywhere,", len(my_megas), "megas")
REGIONS.write_text(json.dumps(regions, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
