"""Builds static/arcade-mons.json for Vault Arcade's Who's That Pokémon?: every Pokémon (all generations) and its
regional, Gigantamax and Mega forms, with English names, from PokeAPI's public pages. Only those with official artwork
are kept (the game shows that picture). Run it again to pick up new Pokémon: python tools/arcade_mons.py

Each entry: [picture number, name, kind, species number, [types]]
  kind: "" a species, "alola" / "galar" / "hisui" / "paldea" a regional form, "gmax" Gigantamax, "mega" Mega.
"""
import json, pathlib, sys, urllib.request, concurrent.futures as cf

OUT = pathlib.Path(__file__).resolve().parent.parent / "static" / "arcade-mons.json"
API = "https://pokeapi.co/api/v2"
ART = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/{}.png"
UA = {"User-Agent": "arcade-dex-builder/1.0"}

def get(url):
    req = urllib.request.Request(url, headers=UA)
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.load(r)
        except Exception:
            if attempt == 3:
                raise

species = get(f"{API}/pokemon-species?limit=3000")["results"]
sid_of = {s["name"]: int(s["url"].rstrip("/").split("/")[-1]) for s in species}

def english(slug):
    d = get(f"{API}/pokemon-species/{slug}")
    return sid_of[slug], next(n["name"] for n in d["names"] if n["language"]["name"] == "en")

with cf.ThreadPoolExecutor(16) as pool:
    names = dict(pool.map(english, sid_of))
pokemon = get(f"{API}/pokemon?limit=3000")["results"]
mons = []
for p in pokemon:
    pid = int(p["url"].rstrip("/").split("/")[-1])
    slug = p["name"]
    if pid <= 10000:
        mons.append({"id": pid, "name": slug, "pokemon_species_id": pid, "is_default": True})
    else:
        # The species is the longest species name the form's name starts with ("mr-mime-galar" is Mr. Mime's).
        base = max((s for s in sid_of if slug.startswith(s + "-")), key=len, default=None)
        if base:
            mons.append({"id": pid, "name": slug, "pokemon_species_id": sid_of[base], "is_default": False, "rest": slug[len(base) + 1:]})
print("species names", len(names), "pokemon", len(mons))

REGION = {"alola": ("Alolan", "alola"), "galar": ("Galarian", "galar"), "hisui": ("Hisuian", "hisui"), "paldea": ("Paldean", "paldea")}
entries = []
for m in mons:
    sid, slug, base = m["pokemon_species_id"], m["name"], names.get(m["pokemon_species_id"])
    if not base:
        continue
    if m["is_default"]:
        entries.append([m["id"], base, "", sid])
        continue
    parts = m.get("rest", slug).split("-")
    if "cap" in parts:
        continue  # Pikachu in a trainer's cap, not a form of its own
    if "gmax" in parts:
        entries.append([m["id"], f"Gigantamax {base}", "gmax", sid])
    elif "mega" in parts:
        tail = parts[parts.index("mega") + 1:]
        entries.append([m["id"], f"Mega {base}" + (f" {tail[0].upper()}" if tail and tail[0] in ("x", "y") else ""), "mega", sid])
    else:
        for key, (adj, kind) in REGION.items():
            if key in parts:
                # Paldean Tauros has three breeds; keep them apart.
                extra = [p for p in parts[parts.index(key) + 1:] if p not in ("breed", "standard")]
                label = f"{adj} {base}" + (f" ({' '.join(w.capitalize() for w in extra)})" if extra else "")
                entries.append([m["id"], label, kind, sid])
                break

def has_art(e):
    try:
        req = urllib.request.Request(ART.format(e[0]), method="HEAD", headers={"User-Agent": UA["User-Agent"]})
        with urllib.request.urlopen(req, timeout=30) as r:
            return r.status == 200
    except Exception:
        return False

with cf.ThreadPoolExecutor(24) as pool:
    ok = list(pool.map(has_art, entries))
kept = [e for e, k in zip(entries, ok) if k]
# Each one's types, for Type Challenge.
def types_of(e):
    d = get(f"{API}/pokemon/{e[0]}")
    return [t["type"]["name"] for t in sorted(d["types"], key=lambda t: t["slot"])]

with cf.ThreadPoolExecutor(16) as pool:
    for e, t in zip(kept, pool.map(types_of, kept)):
        e.append(t)
# Two entries with the same name (a form PokeAPI lists twice): keep the first.
seen, final = set(), []
for e in kept:
    if e[1] not in seen:
        seen.add(e[1]); final.append(e)
OUT.write_text(json.dumps(final, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
kinds = {}
for e in final:
    kinds[e[2] or "species"] = kinds.get(e[2] or "species", 0) + 1
print("kept", len(final), "of", len(entries), kinds, "->", OUT)
