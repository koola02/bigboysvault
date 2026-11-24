"""Every other form (release 32a; the owner, 24 Nov 2026: "Just add the missing forms and the Gigantamax forms applying
the existing rule of rarity, animation, size and design etc").

From PokeAPI's own list of each Pokemon's varieties, every form the game didn't have yet becomes a Pokemon of its own,
as the Megas and the regional forms are (its own stats, types, abilities, moves, size and picture; its Pokedex entry,
catch rate and growth are its Pokemon's):
  - an alternate form (Deoxys's Attack, Defense and Speed Formes, Rotom's appliances, Oricorio's styles, Giratina's
    Origin Forme, the Therian Formes, Black and White Kyurem, Necrozma's Dusk Mane and Dawn Wings, Zygarde's 10% and
    Complete, Calyrex's riders, Urshifu's Rapid Strike, Lycanroc's Midnight and Dusk, Ogerpon's masks, Terapagos's
    Terastal and Stellar Forms, Koraidon's builds and Miraidon's modes, Minior's cores ...): its Pokemon's rarity (a
    Legendary's form is Legendary), living wherever its Pokemon lives, as often;
  - a Mega the list has that the game didn't (Mega Zygarde): a Mega, its rarity as the other Legendary Megas';
  - a Gigantamax form: a Dynamax Pokemon with its own look (src/wild.rs `dynamax_tier`: Epic, shiny Celestial; a
    Legendary's Celestial, shiny Divine), living beside its Pokemon's Dynamax in the Celestial Highlands.
Not added: the Totem Pokemon (one game's oversized bosses), Pikachu's caps and outfits and the Partner Pikachu and Eevee
(the costume Pokemon are the game's own), and forms that look just as their Pokemon does (Own Tempo Rockruff, Battle
Bond Greninja, Power Construct Zygarde).
And the cosmetic forms of Alcremie, Sinistea and Polteageist (their flavours and Antique forms), born with one each as
Unown is with a letter.

`add(species, moves, get)` adds them to a species table (tools/wild_data.py calls it on every rebuild); `place(regions,
species)` puts them in the places. Run alone: python tools/wild_forms.py   (then python tools/wild_looks.py)
"""
import json, pathlib, sys, concurrent.futures as cf

ROOT = pathlib.Path(__file__).resolve().parent.parent
API = "https://pokeapi.co/api/v2"
SKIP_WORDS = ("-totem", "-cap", "-cosplay", "-rock-star", "-belle", "-pop-star", "-phd", "-starter", "-own-tempo", "-battle-bond", "-power-construct")
EXTRA_COSMETIC = ["alcremie", "sinistea", "polteageist"]
# A few names said the games' way.
NAMES = {
    "necrozma-dusk": "Dusk Mane Necrozma", "necrozma-dawn": "Dawn Wings Necrozma", "necrozma-ultra": "Ultra Necrozma",
    "kyurem-black": "Black Kyurem", "kyurem-white": "White Kyurem", "zygarde-10": "Zygarde 10% Forme", "zygarde-complete": "Zygarde Complete Forme",
    "calyrex-ice": "Ice Rider Calyrex", "calyrex-shadow": "Shadow Rider Calyrex", "zacian-crowned": "Crowned Zacian", "zamazenta-crowned": "Crowned Zamazenta",
    "eternatus-eternamax": "Eternamax Eternatus", "greninja-ash": "Ash-Greninja", "zygarde-mega": "Mega Zygarde", "ursaluna-bloodmoon": "Bloodmoon Ursaluna",
    "floette-eternal": "Eternal Floette", "magearna-original": "Original Color Magearna", "zarude-dada": "Dada Zarude",
}


def wanted(get, species):
    """The varieties to add: (form, its Pokemon's key, "variant" | "gmax" | "mega")."""
    base = {s["id"]: k for k, s in species.items() if s["id"] <= 1025 and not s.get("mega") and not s.get("regional")}
    with cf.ThreadPoolExecutor(10) as pool:
        specs = dict(zip(base, pool.map(lambda n: get(f"{API}/pokemon-species/{n}"), base)))
    out = []
    for n, sp in sorted(specs.items()):
        for v in sp["varieties"]:
            nm = v["pokemon"]["name"]
            if v["is_default"] or nm in species or any(w in nm for w in SKIP_WORDS):
                continue
            if any(f"-{r}" in nm for r in ("alola", "galar", "hisui", "paldea")) and "gmax" not in nm:
                continue  # (the regional forms: tools/wild_regional.py)
            kind = "gmax" if nm.endswith("-gmax") else "mega" if "-mega" in nm or nm.endswith("-primal") else "variant"
            out.append((nm, base[n], kind))
    return out


def learnset(p, moves, fallback):
    sys.path.insert(0, str(ROOT / "tools"))
    from wild_regional import learnset as ls
    got = ls(p, moves) if p.get("moves") else []
    return got if got and got != [[1, "tackle"]] else fallback


def add(species, moves, get):
    todo = wanted(get, species)
    with cf.ThreadPoolExecutor(10) as pool:
        mons = dict(zip([t[0] for t in todo], pool.map(lambda t: get(f"{API}/pokemon/{t[0]}"), todo)))
        forms = dict(zip([t[0] for t in todo], pool.map(lambda t: get(mons[t[0]]["forms"][0]["url"]) if mons[t[0]]["forms"] else {}, todo)))
    en = lambda xs, k="name": next((x[k] for x in xs if x["language"]["name"] == "en"), "")
    for nm, b, kind in todo:
        p, f, bs = mons[nm], forms[nm], species[b]
        st = {s["stat"]["name"]: s["base_stat"] for s in p["stats"]}
        if kind == "gmax":
            name = f"Gigantamax {bs['name']}" + {"toxtricity-low-key-gmax": " (Low Key)", "urshifu-rapid-strike-gmax": " (Rapid Strike)"}.get(nm, "")
        else:
            fn = en(f.get("form_names", []))
            name = NAMES.get(nm) or (fn if fn and bs["name"] in fn else f"{bs['name']} {fn}" if fn else nm.replace("-", " ").title())
        if nm.startswith("minior-") and nm.endswith("-meteor"):
            name = f"Minior Meteor Form ({nm.split('-')[1].title()})"  # (the shells look alike: named by their core)
        e = dict(bs)
        e.update({
            "id": p["id"], "name": name, "from": "", "evolves": [],
            "types": [t["type"]["name"] for t in sorted(p["types"], key=lambda x: x["slot"])],
            "stats": [st["hp"], st["attack"], st["defense"], st["special-attack"], st["special-defense"], st["speed"]],
            "exp": p["base_experience"] or bs["exp"], "height": p["height"] or bs["height"], "weight": p["weight"] or bs["weight"],
            "ev": [next((s["effort"] for s in p["stats"] if s["stat"]["name"] == k), 0) for k in ("hp", "attack", "defense", "special-attack", "special-defense", "speed")],
            "abilities": [a["ability"]["name"] for a in sorted(p["abilities"], key=lambda x: x["slot"]) if not a["is_hidden"]] or bs["abilities"],
            "hidden": next((a["ability"]["name"] for a in p["abilities"] if a["is_hidden"]), bs.get("hidden", "")),
            "learn": learnset(p, moves, bs["learn"]), "female_form": "", "forms": [], "gdiff": False, "variant": b,
        })
        if kind == "gmax":
            # A Dynamax Pokemon with its own look: its rarity by the Dynamax rule (src/wild.rs `dynamax_tier`).
            e["dynamax"] = b
            e["tier"], e["shiny_tier"] = ("shiny_legendary", "divine") if (bs["legend"] or bs["myth"]) else ("legendary", "shiny_legendary")
        elif kind == "mega":
            e["mega"] = b
            e["tier"], e["shiny_tier"] = ("shiny_legendary", "divine") if (bs["legend"] or bs["myth"]) else ("ultra_rare", "legendary")
        e.pop("look", None)
        e.pop("look_f", None)
        species[nm] = e
    # The cosmetic forms (as tools/wild_data.py keeps Unown's letters): each with its own picture, none battle-only.
    for slug in EXTRA_COSMETIC:
        if slug not in species or species[slug].get("forms"):
            continue
        p = get(f"{API}/pokemon/{slug}")
        got = []
        for fr in p["forms"]:
            ff = get(fr["url"])
            img = (ff.get("sprites") or {}).get("front_default")
            if ff.get("is_battle_only") or not img:
                continue
            key = ff.get("form_name") or ""
            got.append({"key": key, "name": en(ff.get("form_names", [])) or key.replace("-", " ").title() or "Ordinary", "img": img.rsplit("/", 1)[-1].rsplit(".", 1)[0]})
        if len(got) > 1:
            species[slug]["forms"] = got
    return species


def place(regions, species):
    """Each form where its Pokemon lives, as often and at its level; a Gigantamax form beside its Pokemon's Dynamax; a
    Mega only where the Megas are wild (Region 5 on)."""
    forms = {k: s for k, s in species.items() if s.get("variant")}
    for r in regions:
        for a in r["areas"]:
            a["wild"] = [w for w in a["wild"] if w["p"] not in forms]
            have = {w["p"] for w in a["wild"]}
            megas_here = any((species.get(w["p"]) or {}).get("mega") for w in a["wild"])
            add = []
            for w in a["wild"]:
                for k, s in forms.items():
                    if s.get("mega") and not megas_here:
                        continue
                    if s.get("dynamax"):
                        hit = w["p"] == s["dynamax"] + "-dynamax"
                    else:
                        hit = w["p"] == s["variant"]
                    if hit and k not in have:
                        add.append(dict(w, p=k))
                        have.add(k)
            a["wild"] += add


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
    path = ROOT / "data" / "wild.json"
    d = json.loads(path.read_text(encoding="utf-8"))
    add(d["species"], d["moves"], get)
    rp = ROOT / "data" / "wild_regions.json"
    regions = json.loads(rp.read_text(encoding="utf-8"))
    place(regions["regions"], d["species"])
    rp.write_bytes((json.dumps(regions, indent=2, ensure_ascii=False) + "\n").replace("\n", "\r\n").encode("utf-8"))
    d["regions"] = regions["regions"]
    lp = ROOT / "data" / "wild_looks.json"
    if lp.exists():
        looks = json.loads(lp.read_text(encoding="utf-8"))
        for k, s in d["species"].items():
            if s.get("variant") and k in looks:
                s["look"] = looks[k]
    path.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":"), sort_keys=True), encoding="utf-8")
    n = sum(1 for s in d["species"].values() if s.get("variant"))
    print(f"{n} forms; {len(d['species'])} Pokemon")
