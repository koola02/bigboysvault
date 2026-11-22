"""Region 4, the Frostveil Tundra (release 20a; the owner, 23 Nov 2026: "begin creating the Region 4 - Frostveil Tundra.
Environment: Snowy villages, frozen lakes, ice caves and glaciers. It is as big as the first 3 regions with equivalent
locations - follow the previous rules provided").

Adds the region to data/wild_regions.json (or fills it again) by the same rules as tools/wild_regions_build.py, which
is left alone because it only knows the first places of Regions 1-3 (their later places were filled since):
  * the owner's plan of the eight regions: Region 4 is Generations 7-8, every rarity, no Megas;
  * every Pokemon of those generations can turn up there; Legendary and Mythical ones, the pseudo-legendaries and the
    special rare kinds in every wild place (Lv. top + 5), so every place has every rarity;
  * every other Pokemon lives in the one place that suits its types best, first stages leaning to the early places
    and final stages to the later ones; middle and final stages get a fixed level a little above the place's top;
  * the town has no wild Pokemon; the village keeps four tied Pokemon of the region's generations.
Then: python tools/wild_data.py && python tools/wild_signatures.py && python tools/wild_newsigs.py &&
python tools/wild_moveflags.py && python tools/wild_looks.py

Run: python tools/wild_region4_build.py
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

GENS = [7, 8]
# The places, in the order the trainer reaches them: (id, name, unlock, levels, theme or None, rank).
PLACES = [
    ("snowcrest", "Snowcrest Town", 30, [30, 34], None, 0),
    ("whitepine", "Whitepine Snowfield", 30, [30, 34], {"normal": 2, "flying": 2, "ice": 2, "grass": 1, "electric": 1, "fairy": 1, "bug": 1}, 0),
    ("pinehollow", "Pinehollow Village", 30, [30, 34], None, 0),
    ("shiverwood", "Shiverwood Taiga", 31, [31, 36], {"bug": 2, "grass": 2, "poison": 2, "dark": 2, "fairy": 1, "normal": 1}, 0.5),
    ("mirrorice", "Mirrorice Lake", 32, [32, 37], {"water": 2, "ice": 2, "fairy": 1, "dragon": 1}, 1),
    ("howling_steppe", "Howling Steppe", 33, [33, 38], {"fighting": 2, "ground": 2, "rock": 2, "electric": 2, "normal": 1, "fire": 1}, 1.5),
    ("rimefang", "Rimefang Cave", 34, [34, 40], {"rock": 2, "ice": 2, "steel": 2, "ghost": 2, "dark": 1, "poison": 1, "ground": 1}, 2),
    ("everfrost", "Everfrost Glacier", 36, [36, 42], {"ice": 2, "dragon": 2, "steel": 2, "psychic": 2, "fairy": 1, "water": 1}, 3),
    ("aurora_ridge", "Aurora Ridge", 38, [38, 45], {"psychic": 2, "ghost": 2, "fairy": 2, "dragon": 2, "flying": 2, "fire": 1, "dark": 1}, 3),
]
TIED = {"pinehollow": ["snom", "rookidee", "wooloo", "pikipek"]}
PSEUDO_FINAL = {"dragonite", "tyranitar", "salamence", "metagross", "garchomp", "hydreigon", "goodra", "kommo-o", "dragapult", "baxcalibur"}
SPECIAL = {"ditto", "porygon", "porygon2", "porygon-z", "lapras", "snorlax", "munchlax", "aerodactyl", "kangaskhan", "chansey",
           "blissey", "unown", "spiritomb"}

gen_of = {}
for g in GENS:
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
    kids = node["evolves_to"]
    n = node["species"]["name"]
    stage[n] = (0 if kids else 1) if depth == 0 else (1 if kids else 2)
    for k in kids:
        walk(k, depth + 1)
for ch in chains.values():
    walk(ch["chain"], 0)

legend = lambda n: sp[n]["is_legendary"] or sp[n]["is_mythical"]
wild_places = [p for p in PLACES if p[4]]
top = {p[0]: p[3][1] for p in wild_places}
everywhere = [n for n in names if legend(n) or n in PSEUDO_FINAL or n in SPECIAL]
count = {p[0]: 0 for p in wild_places}
lives = {p[0]: [] for p in wild_places}
for n in names:
    if n in everywhere:
        continue
    types = [t["type"]["name"] for t in sorted(poke[n]["types"], key=lambda t: t["slot"])]
    want = {0: 0, 1: 1.5, 2: 3}[stage.get(n, 1)]
    def score(p):
        th, rank = p[4], p[5]
        s = sum(th.get(t, 0) * (1.5 if i == 0 else 1) for i, t in enumerate(types))
        return (s - 0.45 * abs(want - rank), -count[p[0]])
    best = max(wild_places, key=score)
    lives[best[0]].append(n)
    count[best[0]] += 1

areas = []
for pid, name, unlock, levels, theme, rank in PLACES:
    a = {"id": pid, "name": name, "unlock": unlock, "levels": levels}
    if pid in TIED:
        a["tied"] = True
        a["wild"] = [{"p": p, "w": 1} for p in TIED[pid]]
    elif not theme:
        a["wild"] = []
    else:
        out = []
        for n in sorted(lives[pid], key=lambda n: sp[n]["id"]):
            st = stage.get(n, 1)
            e = {"p": n, "w": {0: 10, 1: 6, 2: 3}[st]}
            if st == 2 or (st == 1 and sp[n].get("evolves_from_species")):
                e["level"] = top[pid] + (4 if st == 2 else 2)
            out.append(e)
        for n in everywhere:
            out.append({"p": n, "w": 1, "level": top[pid] + 5})
        a["wild"] = out
    areas.append(a)

regions = json.loads(REGIONS.read_text(encoding="utf-8"))
regions["regions"] = [r for r in regions["regions"] if r["id"] != "frostveil"] + [{"id": "frostveil", "name": "Frostveil Tundra", "areas": areas}]
REGIONS.write_text(json.dumps(regions, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
print("frostveil", {a["id"]: len(a["wild"]) for a in areas}, len(names), "kinds,", len(everywhere), "everywhere")
