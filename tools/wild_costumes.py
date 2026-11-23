"""Costume Pokemon (release 26a; the owner, 23 Nov 2026: "The following special costume Pokemon must be available
throughout ALL regions ... Each costume variant must be treated as its own distinct Pokemon appearance ... Shiny costume
Pokemon must retain their corresponding costume appearance").

Each costume is a Pokemon of its own here (its own entry, picture and Pokedex page; its Pokemon's stats, types and
moves). Pikachu Libre has its own pictures in PokeAPI (10084). The others are drawn here from their Pokemon's own
pictures (front, back, shiny, shiny back) with the costume painted on, keeping the picture's shading and outline, and
saved under static/wild-costumes/ (served as /arcade/wild-adventures/sprites/... for the numbers 30000 and up):
  Armored Mewtwo        Mewtwo's pale body in steel plates with a helmet; its purple kept
  Detective Pikachu     a brown deerstalker cap
  Mimikyu in costume    Mimikyu's own (its disguise is the Pikachu costume)
  Poncho Pikachu        a poncho in the colours of Charizard (with wings), Rayquaza (yellow rings), Gyarados (a pale
                        belly), Magikarp (a gold crest), and each Eeveelution (with its collar, gem, ring, leaf or bow)
How often they turn up is in src/wild.rs (`COSTUMES`).

Run: python tools/wild_costumes.py   (adds them to data/wild.json; tools/wild_data.py keeps them on a rebuild)
"""
import json, pathlib, urllib.request, io, colorsys, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from PIL import Image, ImageDraw

ROOT = pathlib.Path(__file__).resolve().parent.parent
CACHE = ROOT / "tools" / ".sprite-cache"
OUT = ROOT / "static" / "wild-costumes"
SPR = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/"
VIEWS = ["", "shiny/", "back/", "back/shiny/"]

# slug -> (number, name, its Pokemon, rarity, shiny rarity, costume, palette or None)
PONCHO = {
    "charizard": ((240, 128, 48), (208, 96, 32), (160, 64, 16)), "rayquaza": ((63, 160, 90), (47, 122, 58), (31, 90, 42)),
    "gyarados": ((63, 127, 208), (47, 95, 160), (31, 63, 112)), "magikarp": ((224, 64, 48), (176, 48, 32), (128, 32, 16)),
    "vaporeon": ((95, 168, 224), (63, 128, 192), (40, 90, 150)), "jolteon": ((240, 208, 64), (208, 168, 32), (150, 120, 20)),
    "flareon": ((240, 128, 48), (210, 90, 30), (150, 60, 20)), "espeon": ((224, 160, 224), (190, 120, 200), (140, 80, 150)),
    "umbreon": ((60, 60, 72), (40, 40, 52), (20, 20, 30)), "leafeon": ((216, 232, 160), (170, 200, 110), (110, 150, 70)),
    "glaceon": ((128, 208, 224), (90, 170, 200), (50, 120, 160)), "sylveon": ((248, 192, 216), (230, 150, 190), (190, 100, 150)),
}
COSTUMES = {"pikachu-libre": (10084, "Pikachu Libre", "pikachu", "special", "special", None),
            "mewtwo-armored": (30002, "Armored Mewtwo", "mewtwo", "special", "special", "armor"),
            "pikachu-detective": (30003, "Detective Pikachu", "pikachu", "special", "special", "detective"),
            "mimikyu-costume": (30004, "Mimikyu In Pikachu Costume", "mimikyu-disguised", "special", "special", "same")}
for i, k in enumerate(PONCHO):
    COSTUMES[f"pikachu-poncho-{k}"] = (30005 + i, f"{k.title()} Poncho Pikachu", "pikachu", "special", "special", "poncho:" + k)


def fetch(path):
    f = CACHE / path.replace("/", "_")
    if f.exists() and f.stat().st_size:
        return Image.open(io.BytesIO(f.read_bytes())).convert("RGBA")
    with urllib.request.urlopen(urllib.request.Request(SPR + path, headers={"User-Agent": "sprite-looks/1.0"}), timeout=30) as r:
        b = r.read()
    CACHE.mkdir(parents=True, exist_ok=True); f.write_bytes(b)
    return Image.open(io.BytesIO(b)).convert("RGBA")


def lum(c): return (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255
def bbox(im):
    b = im.getchannel("A").point(lambda a: 255 if a > 40 else 0).getbbox()
    return b or (0, 0, im.width, im.height)


def poncho(im, kind, back):
    """Recolour the body below the neck as a poncho in the Pokemon's colours (light, middle, dark by the picture's own
    shading; the outline stays), then the Pokemon's mark."""
    pal = PONCHO[kind]
    x0, y0, x1, y1 = bbox(im)
    neck = y0 + int((y1 - y0) * 0.5)
    px = im.load()
    for y in range(neck, y1):
        for x in range(x0, x1):
            r, g, b, a = px[x, y]
            if a < 40: continue
            l = lum((r, g, b))
            if l < 0.22: continue  # the outline
            c = pal[0] if l > 0.62 else pal[1] if l > 0.4 else pal[2]
            px[x, y] = (*c, a)
    d = ImageDraw.Draw(im)
    cx, w = (x0 + x1) // 2, x1 - x0
    if kind == "charizard":
        for s in (-1, 1):
            wx = cx + s * (w // 2 - 2)
            d.polygon([(wx, neck + 4), (wx + s * 9, neck - 4), (wx + s * 6, neck + 12)], fill=(63, 160, 170, 255), outline=(20, 60, 60, 255))
    elif kind == "rayquaza":
        for y in range(neck + 5, y1 - 2, 7):
            for x in range(x0, x1):
                if px[x, y][3] > 40 and lum(px[x, y][:3]) > 0.22: px[x, y] = (240, 208, 64, px[x, y][3])
    elif kind == "gyarados":
        d.rectangle([cx - 4, neck + 4, cx + 4, y1 - 4], fill=(240, 230, 180, 255))
        for s in (-1, 1): d.ellipse([cx + s * 9 - 2, neck + 6, cx + s * 9 + 2, neck + 10], fill=(220, 60, 50, 255))
    elif kind == "magikarp":
        for i in range(-3, 4): d.polygon([(cx + i * 4 - 2, neck + 2), (cx + i * 4, neck - 4), (cx + i * 4 + 2, neck + 2)], fill=(240, 208, 64, 255))
    elif kind in ("vaporeon", "jolteon", "flareon"):
        col = {"vaporeon": (240, 230, 190), "jolteon": (250, 250, 250), "flareon": (250, 230, 170)}[kind]
        for i in range(-3, 4): d.ellipse([cx + i * 4 - 3, neck - 1, cx + i * 4 + 3, neck + 5], fill=(*col, 255))
    elif kind == "espeon" and not back: d.ellipse([cx - 2, neck + 6, cx + 2, neck + 10], fill=(220, 40, 60, 255))
    elif kind == "umbreon":
        for y in (neck + 7, neck + 14): d.ellipse([cx - 4, y, cx + 4, y + 4], outline=(240, 208, 64, 255))
    elif kind == "leafeon": d.polygon([(cx, neck + 3), (cx + 6, neck + 9), (cx, neck + 15), (cx - 6, neck + 9)], fill=(90, 160, 70, 255))
    elif kind == "glaceon":
        for s in (-1, 0, 1): d.polygon([(cx + s * 8, neck + 5), (cx + s * 8 + 3, neck + 9), (cx + s * 8, neck + 13), (cx + s * 8 - 3, neck + 9)], fill=(40, 70, 150, 255))
    elif kind == "sylveon":
        d.ellipse([cx - 9, neck + 1, cx - 1, neck + 7], fill=(250, 250, 250, 255), outline=(230, 120, 170, 255))
        d.ellipse([cx + 1, neck + 1, cx + 9, neck + 7], fill=(250, 250, 250, 255), outline=(230, 120, 170, 255))
        d.ellipse([cx - 2, neck + 2, cx + 2, neck + 6], fill=(80, 150, 230, 255))
    return im


def detective(im, back):
    """A brown deerstalker cap on the top of the head, between the ears."""
    x0, y0, x1, y1 = bbox(im)
    a = im.getchannel("A")
    cx = (x0 + x1) // 2
    # The top of the head in the middle (below the ear tips).
    top = next((y for y in range(y0, y1) if a.getpixel((cx, y)) > 40), y0 + 10)
    w = max(16, (x1 - x0) // 3)
    d = ImageDraw.Draw(im)
    d.ellipse([cx - w // 2, top - 6, cx + w // 2, top + 6], fill=(138, 90, 52, 255), outline=(60, 36, 20, 255))
    for x in range(cx - w // 2 + 3, cx + w // 2 - 2, 4): d.line([(x, top - 5), (x, top + 5)], fill=(110, 70, 40, 255))
    d.line([(cx - w // 2 + 2, top), (cx + w // 2 - 2, top)], fill=(110, 70, 40, 255))
    d.polygon([(cx - w // 2 - 4, top + 4), (cx - w // 2 + 3, top + 2), (cx - w // 2 + 2, top + 7)], fill=(120, 78, 44, 255))
    d.polygon([(cx + w // 2 + 4, top + 4), (cx + w // 2 - 3, top + 2), (cx + w // 2 - 2, top + 7)], fill=(120, 78, 44, 255))
    return im


def armor(im, back):
    """Mewtwo's pale body plated in steel (its purple kept), panel lines, a helmet's darker crown."""
    x0, y0, x1, y1 = bbox(im)
    px = im.load()
    helm = y0 + int((y1 - y0) * 0.28)
    for y in range(y0, y1):
        for x in range(x0, x1):
            r, g, b, a = px[x, y]
            if a < 40: continue
            h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
            l = lum((r, g, b))
            if l < 0.2 or (s > 0.25 and 0.7 < h < 0.9): continue  # the outline, and the purple tail and belly
            if y < helm: c = (150, 140, 170) if l > 0.55 else (100, 92, 120)
            else: c = (200, 200, 214) if l > 0.66 else (150, 150, 168) if l > 0.45 else (100, 100, 118)
            if (y - y0) % 9 == 0 and l > 0.3: c = tuple(int(v * 0.75) for v in c)
            px[x, y] = (*c, a)
    return im


def draw(slug, base_id, how, view):
    if how == "same":
        return fetch(f"{view}{base_id}.png")
    im = fetch(f"{view}{base_id}.png").copy()
    back, shiny = view.startswith("back"), "shiny" in view
    # Release 27c: drawn properly (tools/wild_costume_art.py): a hood and a draped poncho, a full suit of armour, a
    # deerstalker; shinies in their Pokemon's shiny colours.
    import wild_costume_art as art
    if how.startswith("poncho:"): return art.poncho(im, how.split(":")[1], back, shiny)
    if how == "detective": return art.detective(im, back)
    if how == "armor": return art.armor(im, back, shiny)
    return im


def add(species):
    """Adds the costumes to a species table (from their Pokemon's entries)."""
    for slug, (num, name, base, tier, stier, how) in COSTUMES.items():
        b = species.get(base) or species.get(base.split("-")[0])
        if not b: continue
        e = dict(b)
        e.update({"id": num, "name": name, "tier": tier, "shiny_tier": stier, "from": "", "evolves": [], "costume": base.split("-")[0],
                  "female_form": "", "forms": [], "gdiff": False, "regional": ""})
        species[slug] = e
    return species


if __name__ == "__main__":
    BASE_NUM = {"pikachu": 25, "mewtwo": 150, "mimikyu-disguised": 778}
    for slug, (num, name, base, tier, stier, how) in COSTUMES.items():
        if not how: continue
        for view in VIEWS:
            im = draw(slug, BASE_NUM[base], how, view)
            p = OUT / view / f"{num}.png"; p.parent.mkdir(parents=True, exist_ok=True); im.save(p)
    path = ROOT / "data" / "wild.json"
    d = json.loads(path.read_text(encoding="utf-8"))
    if "mimikyu-disguised" not in d["species"] and "mimikyu" in d["species"]:
        pass
    add(d["species"])
    path.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":"), sort_keys=True), encoding="utf-8")
    print(len(COSTUMES), "costumes;", len(d["species"]), "Pokemon")
