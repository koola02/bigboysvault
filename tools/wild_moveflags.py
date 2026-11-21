"""Adds each move's shape to data/wild.json, for the battle animations (release 13d): whether it touches (contact),
is a punch, a bite, a slice, a sound, a pulse, wind, a shot (bullet), a dance or a powder, and whom it reaches (one
Pokemon, all of them around, itself). Read from Pokemon Showdown's move data (data/moves.ts, MIT licence), which is
where these flags are kept; PokeAPI doesn't have them.

Writes data/wild_moveflags.json ({slug: {"flags": {...}, "target": "..."}}) and merges it into data/wild.json;
tools/wild_data.py merges it again whenever the data is rebuilt. Run: python tools/wild_moveflags.py
"""
import json, pathlib, re, urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
DATA = ROOT / "data" / "wild.json"
OUT = ROOT / "data" / "wild_moveflags.json"
SRC = "https://raw.githubusercontent.com/smogon/pokemon-showdown/master/data/moves.ts"
# Moves Showdown spells differently.
ALIAS = {"vice-grip": "visegrip"}
KEEP = {"contact", "punch", "bite", "slicing", "sound", "pulse", "wind", "bullet", "dance", "powder", "charge", "recharge"}


def main():
    ts = urllib.request.urlopen(urllib.request.Request(SRC, headers={"User-Agent": "move-flags/1.0"}), timeout=60).read().decode("utf-8")
    # Each move: "\tid: {" ... up to the next "\n\t}," at the same depth.
    found = {}
    for m in re.finditer(r"\n\t([a-z0-9]+): \{\n(.*?)\n\t\},", ts, re.S):
        mid, body = m.group(1), m.group(2)
        fl = re.search(r"\n\t\tflags: \{([^}]*)\}", body)
        tg = re.search(r'\n\t\ttarget: "([A-Za-z]+)"', body)
        flags = {k: 1 for k in re.findall(r"([a-z]+): 1", fl.group(1))} if fl else {}
        found[mid] = {"flags": {k: 1 for k in flags if k in KEEP}, "target": tg.group(1) if tg else ""}
    data = json.loads(DATA.read_text(encoding="utf-8"))
    out = {}
    for slug in data["moves"]:
        info = found.get(ALIAS.get(slug, slug.replace("-", "")))
        if info:
            out[slug] = info
    OUT.write_text(json.dumps(out, separators=(",", ":"), sort_keys=True), encoding="utf-8")
    merge(data, out)
    DATA.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":"), sort_keys=True), encoding="utf-8")
    missing = [s for s in data["moves"] if s not in out]
    print(f"{len(out)} of {len(data['moves'])} moves have their shape; missing: {missing[:20]}")


def merge(data, flags):
    for slug, mv in data["moves"].items():
        if slug in flags:
            mv["flags"] = flags[slug]["flags"]
            mv["target"] = flags[slug]["target"]


if __name__ == "__main__":
    main()
