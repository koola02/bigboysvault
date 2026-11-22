"""Reads every Pokemon's picture once and records how it looks, for the battle animations (release 13a; the plan of
22 Nov 2026: "each Pokemon's version of a move comes from its own picture").

For each species in data/wild.json (and its female picture, where the kind looks different), from the plain front
sprite (96 x 96):
  pal    four colours: the main body colour, the second, an accent (the most vivid) and a dark shade; outlines,
         near-white highlights and near-black are left out
  box    [x, y, w, h] of the opaque pixels
  mouth  [x, y], the front edge between a quarter and three fifths down (below ears and horns): where breath,
         beams and shots leave
  feet   [x, y], the bottom centre
  top    [x, y], the highest point (a horn, a crest, the top of the head): where horn and head moves start
  tail   [x, y], the back-most point below the top fifth (a tail tip, a back fin): where tail moves start
  hand   [x, y], the front-most point between a half and four fifths down (an arm, a claw, a front leg)
  (release 14c: moves leave from the right part of the body)
  shape  "tall", "wide" or "round", from the box
Writes data/wild_looks.json ({slug: look, "slug@f": female look}) and merges it into data/wild.json; tools/wild_data.py
merges it again whenever the data is rebuilt.

The pictures are kept in tools/.sprite-cache/ (not in git). Run: python tools/wild_looks.py
"""
import json, pathlib, urllib.request, concurrent.futures as cf, colorsys, io
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
DATA = ROOT / "data" / "wild.json"
OUT = ROOT / "data" / "wild_looks.json"
CACHE = ROOT / "tools" / ".sprite-cache"
SPR = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/"
UA = {"User-Agent": "sprite-looks/1.0"}


def fetch(path):
    f = CACHE / path.replace("/", "_")
    if f.exists():
        return f.read_bytes() or None
    try:
        with urllib.request.urlopen(urllib.request.Request(SPR + path, headers=UA), timeout=30) as r:
            b = r.read()
    except Exception as e:
        b = b"" if "404" in str(e) else None
        if b is None:
            raise
    CACHE.mkdir(parents=True, exist_ok=True)
    f.write_bytes(b)
    return b or None


def hexc(c):
    return "#%02x%02x%02x" % tuple(int(v) for v in c[:3])


def look(png):
    im = Image.open(io.BytesIO(png)).convert("RGBA")
    W, H = im.size
    px = im.load()
    pts = [(x, y) for y in range(H) for x in range(W) if px[x, y][3] > 40]
    if not pts:
        return None
    xs = [p[0] for p in pts]; ys = [p[1] for p in pts]
    x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
    w, h = x1 - x0 + 1, y1 - y0 + 1
    # Colours: skip outlines (pixels next to transparency), near-black and near-white; quantise the rest.
    body = []
    for x, y in pts:
        if any(not (0 <= x + a < W and 0 <= y + b < H) or px[x + a, y + b][3] <= 40 for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))):
            continue
        r, g, b, _ = px[x, y]
        l = 0.299 * r + 0.587 * g + 0.114 * b
        if 28 < l < 238:
            body.append((r, g, b))
    if len(body) < 8:
        body = [px[x, y][:3] for x, y in pts]
    q = Image.new("RGB", (len(body), 1)); q.putdata(body)
    q = q.quantize(colors=6, method=Image.Quantize.MEDIANCUT)
    pal = q.getpalette()[:18]
    counts = sorted(q.getcolors(), reverse=True)
    cols = [tuple(pal[i * 3:i * 3 + 3]) for _, i in counts]
    sat = lambda c: colorsys.rgb_to_hsv(*(v / 255 for v in c))[1] * colorsys.rgb_to_hsv(*(v / 255 for v in c))[2]
    lum = lambda c: 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]
    primary = cols[0]
    secondary = cols[1] if len(cols) > 1 else primary
    accent = max(cols, key=sat)
    dark = min(cols, key=lum)
    # The front edge in the upper half: the left-most opaque pixel of the rows between the top and the middle (front
    # sprites face the viewer's left).
    top_rows = [(x, y) for x, y in pts if y0 + h * 0.25 <= y <= y0 + h * 0.6] or [(x, y) for x, y in pts if y <= y0 + h * 0.6]
    mx, my = min(top_rows, key=lambda p: (p[0], p[1]))
    shape = "tall" if h > w * 1.25 else "wide" if w > h * 1.25 else "round"
    tx, ty = min((p for p in pts if p[1] == y0), key=lambda p: p[0])
    back = [(x, y) for x, y in pts if y >= y0 + h * 0.2] or pts
    bx, by = max(back, key=lambda p: (p[0], -p[1]))
    low = [(x, y) for x, y in pts if y0 + h * 0.5 <= y <= y0 + h * 0.8] or pts
    hx, hy = min(low, key=lambda p: (p[0], p[1]))
    return {"pal": [hexc(primary), hexc(secondary), hexc(accent), hexc(dark)], "box": [x0, y0, w, h], "mouth": [mx, my], "feet": [x0 + w // 2, y1], "shape": shape,
            "top": [tx, ty], "tail": [bx, by], "hand": [hx, hy]}


def main():
    data = json.loads(DATA.read_text(encoding="utf-8"))
    sp = data["species"]
    jobs = [(slug, f"{s['id']}.png") for slug, s in sp.items()] + [(slug + "@f", f"female/{s['id']}.png") for slug, s in sp.items()]
    out = {}
    with cf.ThreadPoolExecutor(8) as pool:
        for (key, path), png in zip(jobs, pool.map(lambda j: fetch(j[1]), jobs)):
            if png:
                lk = look(png)
                if lk:
                    out[key] = lk
    OUT.write_text(json.dumps(out, separators=(",", ":"), sort_keys=True), encoding="utf-8")
    merge(data, out)
    DATA.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":"), sort_keys=True), encoding="utf-8")
    fem = sum(1 for k in out if k.endswith("@f"))
    print(f"{len(out) - fem} looks, {fem} female looks -> {OUT.name}; missing: {[s for s in sp if s not in out][:20]}")


def merge(data, looks):
    for slug, s in data["species"].items():
        if slug in looks:
            s["look"] = looks[slug]
        if slug + "@f" in looks:
            s["look_f"] = looks[slug + "@f"]


if __name__ == "__main__":
    main()
