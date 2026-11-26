"""Release 42 (the owner, 27 Nov 2026: "I want them all to be consistent - no exception"; then: "As long as the pixel
style doesnt have super duper thick borders. As long as it has solid color and resemblance thats ok").

283 Pokemon on our list have no walking sheet in the sprite collection the map uses (the new Megas, the Gigantamax, some
regional forms and form changes, the costumes, and a few base Pokemon). This makes theirs, in the same shape as the
others, so the map treats every Pokemon alike:
  - eight directions in the collection's row order (down, down-right, right, up-right, up, up-left, left, down-left);
  - a walk (4 frames), a rest (2 frames) and, for fliers, a flight (4 frames);
  - pixel art in solid colours at the collection's density, with its one-pixel dark edge (the game thins it, as for all);
  - its own shiny sheets made from its own shiny picture.
The front comes from the Pokemon's large picture (the costumes' own, made by tools/wild_costumes_home.py); the back is the
same body with its face and small marks smoothed away, seen from behind. Nothing is traced by hand: each sheet is made
from the picture the map already shows for that Pokemon.
Output: static/wild-walk/{id}.json, served by the walk route ahead of the collection.
Run: python tools/map_art/walk_make.py [ids...]
"""
import base64, io, json, math, pathlib, sys
from PIL import Image, ImageFilter, ImageEnhance

ROOT = pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "tools"))
import wild_costumes as WC

OUT = ROOT / "static" / "wild-walk"
COSTUME_HOME = ROOT / "static" / "wild-costumes" / "other" / "home"
SPECIES = json.load(open(ROOT / "data" / "wild.json", encoding="utf-8"))["species"]
BY_ID = {s["id"]: s for s in SPECIES.values()}
LEGLESS = {"ball", "blob", "fish", "squiggle", "tentacles", "heads"}


def size(s):
    """The map's own size for it (static/wild-mons.js size())."""
    m = s["height"] / 10 if s.get("height") else 0.6
    return round(max(10, min(72, 20 * (m / 1.5) ** 0.6 * (1.1 if s.get("mega") else 1))))


def source(i, shiny):
    if i >= 30000:
        p = COSTUME_HOME / ("shiny" if shiny else "") / f"{i}.png"
        return Image.open(p).convert("RGBA")
    if 10264 <= i <= 10271:   # Koraidon's and Miraidon's ride modes have no large picture: their own Pokemon's (as the map)
        i = 1007 if i <= 10267 else 1008
    if i == 10084:
        return WC.fetch(f"other/official-artwork/{'shiny/' if shiny else ''}10084.png")
    return WC.fetch(f"other/home/{'shiny/' if shiny else ''}{i}.png")


def pixelise(im, H, colours=14):
    """The picture as pixel art H pixels tall: solid colours, a hard silhouette."""
    im = im.crop(WC.bbox(im))
    W = max(4, round(im.width * H / im.height))
    # shrunk in steps so fine marks (eyes, stripes) survive as solid pixels rather than a blur
    while im.height > H * 4:
        im = im.resize((max(1, im.width // 2), max(1, im.height // 2)), Image.LANCZOS)
    sm = im.resize((W, H), Image.LANCZOS)
    a = sm.getchannel("A").point(lambda v: 255 if v > 110 else 0)
    rgb = Image.new("RGB", sm.size, (0, 0, 0)); rgb.paste(sm.convert("RGB"), mask=a)
    # the large pictures are softly lit; the collection's colours are fuller and firmer
    rgb = ImageEnhance.Contrast(ImageEnhance.Color(rgb).enhance(1.25)).enhance(1.12)
    # the palette from the body only (the empty background left out of the count)
    px = [p for p, al in zip(rgb.getdata(), a.getdata()) if al]
    if not px:
        return None
    strip = Image.new("RGB", (len(px), 1)); strip.putdata(px)
    pal = strip.quantize(colors=colours, method=Image.Quantize.MEDIANCUT)
    q = rgb.quantize(palette=pal, dither=Image.Dither.NONE).convert("RGB")
    out = Image.new("RGBA", sm.size, (0, 0, 0, 0)); out.paste(q, mask=a)
    return out


def edge(im):
    """The collection's one-pixel dark edge: each outermost body pixel takes a deep shade of its own colour."""
    px = im.load(); W, H = im.size
    out = im.copy(); po = out.load()
    for y in range(H):
        for x in range(W):
            if px[x, y][3] == 0:
                continue
            if x in (0, W - 1) or y in (0, H - 1) or not (px[x - 1, y][3] and px[x + 1, y][3] and px[x, y - 1][3] and px[x, y + 1][3]):
                r, g, b, _ = px[x, y]
                po[x, y] = (int(r * 0.38), int(g * 0.38), int(b * 0.42), 255)
    return out


def lines(im):
    """The collection's inner lines: where two quite different colours meet, the darker side is drawn a shade deeper."""
    px = im.load(); W, H = im.size; out = im.copy(); po = out.load()
    L = lambda c: c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11
    for y in range(H):
        for x in range(W):
            c = px[x, y]
            if not c[3]:
                continue
            for dx, dy in ((1, 0), (0, 1), (-1, 0), (0, -1)):
                if 0 <= x + dx < W and 0 <= y + dy < H:
                    d = px[x + dx, y + dy]
                    if d[3] and L(d) - L(c) > 70:
                        po[x, y] = (int(c[0] * 0.72), int(c[1] * 0.72), int(c[2] * 0.76), 255); break
    return out


def back_of(front):
    """Seen from behind: the same body, its face and small marks smoothed away (each pixel takes the commonest colour
    of the body around it), a touch darker, turned round."""
    px = front.load(); W, H = front.size; out = Image.new("RGBA", (W, H), (0, 0, 0, 0)); po = out.load()
    r = max(2, round(H / 16))
    for y in range(H):
        for x in range(W):
            if not px[x, y][3]:
                continue
            cnt = {}
            for yy in range(max(0, y - r), min(H, y + r + 1)):
                for xx in range(max(0, x - r), min(W, x + r + 1)):
                    c = px[xx, yy]
                    if c[3]:
                        cnt[c] = cnt.get(c, 0) + 1
            c = max(cnt, key=cnt.get)
            po[x, y] = (int(c[0] * 0.9), int(c[1] * 0.9), int(c[2] * 0.92), 255)
    return out.transpose(Image.FLIP_LEFT_RIGHT)


def stretch_top(im, split, up):
    """The part above `split` raised by `up` pixels, the body stretching to fill (breathing, a step's bob)."""
    if up <= 0:
        return im.copy()
    W, H = im.size
    out = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    out.alpha_composite(im.crop((0, split, W, H)), (0, split))
    out.alpha_composite(im.crop((0, 0, W, split)), (0, -up))
    for k in range(up):  # the seam filled from the row just above the split
        out.alpha_composite(im.crop((0, split - 1, W, split)), (0, split - 1 - k))
    return out


def walk_frames(body, legged, side):
    W, H = body.size; split = max(2, int(H * 0.7))
    frames = []
    for k in range(4):
        f = stretch_top(body, split, 1 if k % 2 else 0)
        if legged:
            low = body.crop((0, split, W, H)); g = Image.new("RGBA", (W, H), (0, 0, 0, 0))
            g.alpha_composite(f.crop((0, 0, W, split)), (0, 0))
            if side:   # legs swinging forward and back under it
                g.alpha_composite(low, ([1, 0, -1, 0][k], split))
            else:      # each foot lifted in turn
                half = W // 2
                ll, rl = low.crop((0, 0, half, H - split)), low.crop((half, 0, W, H - split))
                g.alpha_composite(ll, (0, split - (1 if k == 1 else 0)))
                g.alpha_composite(rl, (half, split - (1 if k == 3 else 0)))
            f = g
        else:          # a slither or a bounce: squash and stretch
            if k % 2:
                f = Image.new("RGBA", (W, H), (0, 0, 0, 0)); sq = body.resize((W, max(2, H - 1)), Image.NEAREST); f.alpha_composite(sq, (0, 1))
        frames.append(f)
    return frames


def idle_frames(body):
    W, H = body.size
    return [body.copy(), stretch_top(body, max(2, int(H * 0.6)), 1)]


def fly_frames(body):
    W, H = body.size; out = []
    for k in range(4):
        top = int(H * 0.55)
        f = Image.new("RGBA", (W + 2, H), (0, 0, 0, 0))
        f.alpha_composite(body, (1, 0))
        if k in (1, 3):   # the wings' beat: its upper body spreading a pixel each way
            f.alpha_composite(body.crop((0, 0, W, top)).resize((W + 2, top), Image.NEAREST), (0, 0))
        out.append(f)
    return out


def sheet(rows, dur, lift=None):
    """Rows of frames (8 directions x n) laid out as one sheet, each frame with room to bob."""
    n = len(rows[0]); W = max(f.width for r in rows for f in r); H = max(f.height for r in rows for f in r)
    fw, fh = W + 4, H + 8
    im = Image.new("RGBA", (fw * n, fh * 8), (0, 0, 0, 0))
    for ry, r in enumerate(rows):
        for k, f in enumerate(r):
            dy = (lift[k] if lift else 0)
            im.alpha_composite(f, (k * fw + (fw - f.width) // 2, ry * fh + fh - 3 - f.height - dy))
    b = io.BytesIO(); im.save(b, "PNG", optimize=True)
    return {"fw": fw, "fh": fh, "dur": dur, "png": base64.b64encode(b.getvalue()).decode()}


def make_set(img, s):
    H = max(20, min(72, round(size(s) * 1.6)))
    px = pixelise(img, H)
    if px is None:
        return None
    front = edge(lines(px)); back = edge(lines(back_of(px)))
    fl = lambda im: im.transpose(Image.FLIP_LEFT_RIGHT)
    # the large pictures face the viewer's left: down, down-left and left as drawn; the right-hand views turned round
    views = [front, fl(front), fl(front), back, back, fl(back), front, front]   # down, dr, r, ur, u, ul, l, dl
    side = [False, True, True, True, False, True, True, True]
    shape = s.get("shape", "")
    legged = shape not in LEGLESS
    out = {
        "walk": sheet([walk_frames(v, legged, sd) for v, sd in zip(views, side)], [8, 10, 8, 10]),
        "idle": sheet([idle_frames(v) for v in views], [40, 24]),
    }
    if "flying" in s.get("types", []) or shape in ("wings", "bug-wings"):
        out["fly"] = sheet([fly_frames(v) for v in views], [6, 6, 6, 6], lift=[2, 3, 2, 1])
    return out


def main(ids):
    OUT.mkdir(parents=True, exist_ok=True)
    done, bad = 0, []
    for i in ids:
        s = BY_ID.get(i)
        if not s:
            bad.append((i, "not in the list")); continue
        try:
            plain = make_set(source(i, False), s)
            try:
                shiny = make_set(source(i, True), s)
            except Exception as e:  # a costume or form with no shiny picture: the game recolours as before
                shiny = None
            if not plain:
                bad.append((i, "empty picture")); continue
            if shiny:
                plain["shiny"] = shiny
            (OUT / f"{i}.json").write_text(json.dumps(plain, separators=(",", ":")), encoding="utf-8")
            done += 1
        except Exception as e:
            bad.append((i, str(e)[:80]))
    print(done, "sheets made;", len(bad), "not made:", bad)


if __name__ == "__main__":
    args = [int(a) for a in sys.argv[1:]]
    if not args:
        missing = json.load(open(ROOT / "data" / "walk_missing.json"))
        args = [m[0] for m in missing]
    main(args)
