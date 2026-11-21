"""Fills in who lives where in data/wild_regions.json by the owner's rules (22 Nov 2026), then tools/wild_data.py builds
data/wild.json from it.

The owner's rules:
  * Each region has its generations: Region 1 Generations 1-2 (Kanto, Johto), Region 2 Generation 3 (Hoenn), Region 3
    Generation 4 (Sinnoh), and later Region 4 Gen 5, 5 Gen 6, 6 Gen 7, 7 Gen 8, 8 Gen 9 (exactly eight regions).
  * Every Pokemon of a region's generations can turn up wild there, Legendary and Mythical ones too, and the Mega
    Evolutions (and Primal Reversions) of those generations' Pokemon.
  * How likely each is comes only from its rarity (tools/wild_data.py `tier`) and the chances for each rarity.

So every wild place of a region holds the region's Legendary and Mythical Pokemon, its Megas, its pseudo-legendaries
and its special rare kinds (Ditto, Lapras, Snorlax ...): that way every place has every rarity and the chances hold
everywhere. Every other Pokemon lives in the one place that suits its types best; first stages lean to the early
places and final stages to the later, stronger ones. Towns have no wild Pokemon; the villages keep four tied Pokemon
of their region's generations.

Run: python tools/wild_regions_build.py && python tools/wild_data.py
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

GENS = {"verdant": [1, 2], "emberfall": [3], "azure": [4]}
# What suits each wild place: a type's weight there (2 at home, 1 fits), and how far along the region the place is
# (0 the first places, 3 the last), for where first and final stages lean.
THEMES = {
    "meadow": ({"normal": 2, "flying": 2, "electric": 2, "fairy": 1, "grass": 1, "fire": 1, "ground": 1}, 0),
    "forest": ({"bug": 2, "grass": 2, "poison": 2, "normal": 1}, 0.5),
    "glade": ({"psychic": 2, "fairy": 2, "grass": 1, "electric": 1, "ghost": 1}, 1.5),
    "lake": ({"water": 2, "ice": 1, "dragon": 1}, 1),
    "shore": ({"water": 2, "flying": 1, "rock": 1, "ice": 1, "fighting": 1}, 2),
    "cave": ({"rock": 2, "ground": 2, "steel": 2, "fighting": 2, "poison": 1, "dark": 1}, 2),
    "depths": ({"fire": 2, "ghost": 2, "dark": 2, "dragon": 2, "ice": 1, "rock": 1, "ground": 1, "steel": 1}, 3),
    "magma_pass": ({"fire": 2, "ground": 2, "fighting": 2, "normal": 2, "flying": 2, "bug": 2, "grass": 2, "electric": 2, "poison": 1, "dark": 1, "fairy": 1}, 0),
    "obsidian": ({"rock": 2, "steel": 2, "ghost": 2, "dark": 2, "psychic": 2, "water": 2, "poison": 1, "ice": 1, "ground": 1}, 1.5),
    "solstice": ({"fire": 2, "dragon": 2, "ice": 2, "flying": 1, "psychic": 1, "water": 1, "steel": 1, "rock": 1}, 3),
    "wailmer_bay": ({"normal": 2, "grass": 2, "bug": 2, "flying": 2, "electric": 2, "fairy": 2, "fighting": 1, "fire": 1, "ground": 1}, 0),
    "crystal_reef": ({"water": 2, "ice": 2, "poison": 2, "dragon": 1}, 1.5),
    "moonlit": ({"rock": 2, "ground": 2, "ghost": 2, "dark": 2, "psychic": 2, "steel": 2, "dragon": 2, "fire": 1, "fighting": 1}, 3),
}
TIED = {"village": ["pidgey", "rattata", "caterpie", "sentret"], "emberfall": ["torchic", "poochyena", "makuhita", "numel"],
        "seabreeze": ["buizel", "shellos", "finneon", "bidoof"]}
# The same lists as tools/wild_data.py (Epic): pseudo-legendaries and the special rare kinds.
PSEUDO_FINAL = {"dragonite", "tyranitar", "salamence", "metagross", "garchomp", "hydreigon", "goodra", "kommo-o", "dragapult", "baxcalibur"}
SPECIAL = {"ditto", "porygon", "porygon2", "porygon-z", "lapras", "snorlax", "munchlax", "aerodactyl", "kangaskhan", "chansey",
           "blissey", "unown", "spiritomb"}
STARTERS = {"bulbasaur", "charmander", "squirtle", "pikachu"}

regions = json.loads(REGIONS.read_text(encoding="utf-8"))
gens = sorted({g for gs in GENS.values() for g in gs})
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

# Stage: 0 a first stage that evolves, 1 a middle stage, 2 a final stage, 1 one that never evolves (in between).
stage = {}
def walk(node, depth):
    kids = node["evolves_to"]
    n = node["species"]["name"]
    stage[n] = (0 if kids else 1) if depth == 0 else (1 if kids else 2)
    for k in kids:
        walk(k, depth + 1)
for ch in chains.values():
    walk(ch["chain"], 0)

# Megas and Primal Reversions of these generations' Pokemon (only those with pictures).
all_forms = [p["name"] for p in get(f"{API}/pokemon?limit=3000")["results"] if "-mega" in p["name"] or "-primal" in p["name"]]
with cf.ThreadPoolExecutor(12) as pool:
    forms = dict(zip(all_forms, pool.map(lambda n: get(f"{API}/pokemon/{n}"), all_forms)))
megas = {}
for n, p in forms.items():
    base = p["species"]["name"]
    if base in gen_of and p["sprites"].get("front_default"):
        megas[n] = base

def legend(n):
    return sp[n]["is_legendary"] or sp[n]["is_mythical"]

for reg in regions["regions"]:
    rg = GENS.get(reg["id"])
    if not rg:
        continue
    mine = [n for n in names if gen_of[n] in rg]
    wild_areas = [a for a in reg["areas"] if a["id"] in THEMES]
    top = {a["id"]: a["levels"][1] for a in wild_areas}
    everywhere = [n for n in mine if legend(n) or n in PSEUDO_FINAL or n in SPECIAL] + sorted(m for m, b in megas.items() if gen_of[b] in rg)
    count = {a["id"]: 0 for a in wild_areas}
    lives = {a["id"]: [] for a in wild_areas}
    for n in mine:
        if n in everywhere:
            continue
        types = [t["type"]["name"] for t in sorted(poke[n]["types"], key=lambda t: t["slot"])]
        want = {0: 0, 1: 1.5, 2: 3}[stage.get(n, 1)]
        def score(a):
            th, rank = THEMES[a["id"]]
            s = sum(th.get(t, 0) * (1.5 if i == 0 else 1) for i, t in enumerate(types))
            return (s - 0.45 * abs(want - rank) * 3 / 3, -count[a["id"]])
        best = max(wild_areas, key=score)
        lives[best["id"]].append(n)
        count[best["id"]] += 1
    for a in reg["areas"]:
        if a["id"] in TIED:
            a["wild"] = [{"p": p, "w": 1} for p in TIED[a["id"]]]
            continue
        if a["id"] not in THEMES:
            a["wild"] = []
            continue
        out = []
        for n in sorted(lives[a["id"]], key=lambda n: sp[n]["id"]):
            st = stage.get(n, 1)
            w = 1 if n in STARTERS else {0: 10, 1: 6, 2: 3}[st]
            e = {"p": n, "w": w}
            if st == 2 or (st == 1 and sp[n].get("evolves_from_species")):
                e["level"] = top[a["id"]] + (4 if st == 2 else 2)
            out.append(e)
        for n in everywhere:
            out.append({"p": n, "w": 1, "level": top[a["id"]] + 5})
        a["wild"] = out
    print(reg["id"], {a["id"]: len(a["wild"]) for a in reg["areas"]})

regions["megas"] = megas
REGIONS.write_bytes((json.dumps(regions, indent=2, ensure_ascii=False) + "\n").replace("\n", "\r\n").encode("utf-8"))
print(len(megas), "megas:", sorted(megas))
