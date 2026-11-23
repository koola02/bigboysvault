"""The costume Pokemon's pictures, drawn properly (release 27c; the owner, 24 Nov 2026: "Mewtwo currently doesnt look like
wearing an armore. Poncho costumes arent identifiable - no hoodie or something and the body looks like they were just
painted").

Drawn on their Pokemon's own pictures (PokeAPI's 96 x 96 sprites, front and back, plain and shiny), at the places those
pictures have their head, face, ears, body and tail (found once by eye; `PIKACHU` and `MEWTWO` below), so every view
gets the same costume:
  Poncho Pikachu    a hood over the head in the Pokemon's colours (Pikachu's face showing in its opening, its ears
                    turned into the hood's ears: Charizard's horns, Magikarp's fins, Leafeon's leaves ...), a poncho
                    draped wider than the body to a trimmed hem, and the Pokemon's own marks; a shiny one in that
                    Pokemon's shiny colours (a black Charizard poncho, a red Gyarados one ...)
  Armored Mewtwo    a helmet with a crest and a visor, shoulder plates, a chest plate with a gem, arm bracers, knee
                    plates and rings round the tail, in purple steel (a shiny one in gold-trimmed green steel)
  Detective Pikachu a checked deerstalker with its front and back peaks and tied ear flaps, the ears through it
Used by tools/wild_costumes.py.
"""
import math
from PIL import Image, ImageDraw

# ---------------------------------------------------------------------------------------------------------------- tools
def lum(c): return (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255
def mix(a, b, t): return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))
def dark(c, t): return mix(c, (0, 0, 0), t)
def light(c, t): return mix(c, (255, 255, 255), t)
def bbox(im):
    return im.getchannel("A").point(lambda a: 255 if a > 40 else 0).getbbox()

def outline(im, ink=(24, 20, 28)):
    """A dark line round the picture's edge where it has none (after drawing outside the old outline)."""
    px = im.load(); W, H = im.size
    solid = [[px[x, y][3] > 40 for x in range(W)] for y in range(H)]
    out = []
    for y in range(H):
        for x in range(W):
            if not solid[y][x]: continue
            edge = any(not (0 <= x + a < W and 0 <= y + b < H) or not solid[y + b][x + a] for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1)))
            if edge and lum(px[x, y][:3]) > 0.2: out.append((x, y))
    for x, y in out: px[x, y] = (*ink, 255)

def shade(pal, l, x=0.0):
    """One of a palette's three tones (light, middle, dark) by the picture's own brightness there, a little darker
    toward the right (the light comes from the top left)."""
    v = l - 0.08 * x
    return pal[0] if v > 0.62 else pal[1] if v > 0.42 else pal[2]

def in_ellipse(x, y, cx, cy, rx, ry, k=1.0):
    return ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= k * k

# ------------------------------------------------------------------------------------------------------------- Pikachu
# Where things are in Pikachu's pictures (PokeAPI 25), relative to the picture's own box (`bbox`).
PIKACHU = {
    # front: three-quarter, facing left; the head on the left, the tail on the right
    "front": {"head_rows": 22, "ear_rows": 13, "tail_x": 22, "tail_from": 11, "face": (8.5, 16.5, 9.6, 5.2),
              "body": (23, 40), "body_x": (0, 23), "feet": 41},
    # back: the tail on the left, the head on the right
    "back": {"head_rows": 28, "ear_rows": 13, "head_x": 12, "tail_x": 15, "body": (29, 43), "body_x": (8, 33), "feet": 44},
}
# (light, middle, dark, trim) for each poncho, plain and shiny (the Pokemon's own shiny colours).
PONCHO = {
    "charizard": [((248, 144, 64), (220, 104, 40), (160, 64, 24), (250, 220, 120)), ((80, 76, 88), (52, 50, 60), (30, 28, 36), (224, 60, 60))],
    "rayquaza": [((84, 176, 104), (56, 136, 72), (32, 96, 48), (240, 208, 64)), ((70, 70, 80), (46, 46, 56), (26, 26, 34), (240, 208, 64))],
    "gyarados": [((84, 148, 224), (56, 112, 184), (36, 76, 136), (250, 240, 200)), ((232, 84, 72), (196, 52, 44), (140, 32, 28), (250, 240, 200))],
    "magikarp": [((240, 96, 64), (208, 64, 40), (150, 40, 24), (250, 220, 120)), ((250, 210, 90), (228, 176, 48), (176, 128, 24), (250, 250, 230))],
    "vaporeon": [((108, 184, 232), (72, 144, 208), (44, 100, 160), (250, 240, 196)), ((196, 156, 232), (160, 116, 208), (112, 76, 160), (250, 240, 196))],
    "jolteon": [((250, 224, 96), (232, 188, 48), (176, 136, 24), (252, 252, 252)), ((200, 236, 120), (160, 208, 72), (112, 156, 40), (252, 252, 252))],
    "flareon": [((248, 148, 72), (224, 108, 40), (168, 72, 24), (252, 236, 180)), ((236, 200, 104), (212, 164, 64), (160, 120, 40), (252, 244, 220))],
    "espeon": [((232, 180, 232), (200, 140, 210), (150, 96, 160), (230, 50, 70)), ((160, 216, 140), (120, 184, 100), (80, 136, 64), (60, 150, 230))],
    "umbreon": [((76, 76, 88), (52, 52, 62), (30, 30, 38), (250, 214, 72)), ((76, 76, 88), (52, 52, 62), (30, 30, 38), (90, 170, 250))],
    "leafeon": [((236, 236, 184), (212, 208, 140), (160, 152, 96), (96, 172, 76)), ((246, 238, 200), (226, 210, 150), (176, 156, 96), (200, 160, 60))],
    "glaceon": [((150, 216, 236), (104, 180, 214), (64, 132, 172), (40, 70, 150)), ((226, 232, 242), (196, 206, 224), (150, 160, 186), (110, 150, 220))],
    "sylveon": [((252, 200, 222), (236, 156, 192), (192, 104, 150), (90, 160, 232)), ((252, 248, 250), (230, 226, 236), (186, 180, 200), (240, 130, 180))],
}

def poncho(im, kind, back, shiny):
    pal = PONCHO[kind][1 if shiny else 0]
    L, M, D, T = pal
    x0, y0, x1, y1 = bbox(im)
    g = PIKACHU["back" if back else "front"]
    px = im.load()
    W, H = im.size
    orig = im.copy(); op = orig.load()
    def rel(x, y): return x - x0, y - y0
    def is_tail(rx, ry):
        if back: return rx < g["tail_x"] and g["ear_rows"] <= ry <= g["head_rows"]
        return rx >= g["tail_x"] and ry >= g["tail_from"]
    fx, fy, frx, fry = g.get("face", (0, 0, 1, 1))
    # 1. The hood: the head and the ears in the poncho's colours; the face (front) stays, framed by the hood's rim.
    for y in range(y0, y1):
        for x in range(x0, x1):
            r, gg, b, a = op[x, y]
            if a < 40: continue
            rx, ry = rel(x, y)
            if ry > g["head_rows"] or is_tail(rx, ry): continue
            if back and ry > g["ear_rows"] and rx < g["head_x"]: continue
            if not back and in_ellipse(rx, ry, fx, fy, frx, fry): continue
            l = lum((r, gg, b))
            ear = ry < g["ear_rows"]
            if l < 0.16 and not ear: continue  # the outline (the ears' black tips become the hood's)
            c = shade((L, M, D), max(l, 0.45) if ear else l, rx / max(1, x1 - x0))
            if not back and in_ellipse(rx, ry, fx, fy, frx * 1.22, fry * 1.32): c = D  # the rim round the face
            px[x, y] = (*c, a)
    # 2. The poncho: over the body, a little wider each side toward the hem, which is trimmed; the feet show below.
    b0, b1 = g["body"]
    bx0, bx1 = g["body_x"]
    for y in range(y0 + b0, y0 + b1 + 1):
        ry = y - y0
        f = (ry - b0) / max(1, b1 - b0)
        flare = int(round(f * 3))
        xs = [x for x in range(x0 + bx0, x0 + bx1 + 1) if op[x, y][3] > 40 and not is_tail(x - x0, ry)]
        if not xs: continue
        lo, hi = min(xs) - flare, max(xs) + flare
        for x in range(lo, hi + 1):
            if not (0 <= x < W): continue
            if op[x, y][3] > 40 and is_tail(x - x0, ry): continue
            t = (x - lo) / max(1, hi - lo)
            c = L if t < 0.3 else M if t < 0.78 else D
            if ry >= b1 - 1: c = T  # the hem's trim
            elif ry == b1 - 2: c = dark(M, 0.2)
            px[x, y] = (*c, 255)
    # 3. The Pokemon's own marks.
    d = ImageDraw.Draw(im)
    cxb = x0 + (bx0 + bx1) // 2
    mid = y0 + (b0 + b1) // 2
    hx = x0 + (int(fx) if not back else (g["head_x"] + 34) // 2)  # the hood's middle
    htop = y0 + (g["ear_rows"] - 1 if not back else g["ear_rows"] - 2)
    def dot(x, y, c, r=1): d.ellipse([x - r, y - r, x + r, y + r], fill=(*c, 255))
    if kind == "charizard":
        wing = (72, 172, 176) if not shiny else (210, 60, 60)
        for s in ((-1, 1) if not back else (-1, 1)):
            wx = (x0 + bx0 if s < 0 else x0 + bx1) + s * 1
            d.polygon([(wx, y0 + b0 + 2), (wx + s * 9, y0 + b0 - 6), (wx + s * 7, y0 + b0 + 4), (wx + s * 10, y0 + b0 + 6), (wx + s * 2, y0 + b0 + 10)], fill=(*wing, 255), outline=(*dark(wing, 0.55), 255))
        if not back: d.ellipse([cxb - 5, mid - 4, cxb + 4, mid + 6], fill=(*T, 255))
        dot(hx + 1, htop + 1, (250, 200, 60), 1) if not back else None
    elif kind == "rayquaza":
        for yy in range(y0 + b0 + 3, y0 + b1 - 2, 5): d.line([(x0 + bx0 - 1, yy), (x0 + bx1 + 1, yy)], fill=(*T, 255))
        d.line([(cxb, y0 + b0 + 1), (cxb, y0 + b1 - 3)], fill=(220, 50, 50, 255))
    elif kind == "gyarados":
        if not back: d.rectangle([cxb - 4, y0 + b0 + 2, cxb + 3, y0 + b1 - 3], fill=(*T, 255))
        d.polygon([(hx - 5, htop + 2), (hx - 1, htop - 7), (hx + 1, htop + 1), (hx + 4, htop - 5), (hx + 6, htop + 3)], fill=(*light(L, 0.5), 255), outline=(*D, 255))
        if not back:  # its whiskers, curling from the hood's cheeks
            for s in (1,): d.arc([hx + s * 9 - 2, y0 + int(fy) + 1, hx + s * 9 + 3, y0 + int(fy) + 6], 270, 180, fill=(250, 250, 250, 255))
    elif kind == "magikarp":
        for i in range(-2, 3): d.polygon([(hx + i * 4 - 2, htop + 3), (hx + i * 4, htop - 4), (hx + i * 4 + 2, htop + 3)], fill=(*T, 255), outline=(*dark(T, 0.4), 255))
        if not back:
            for s in (-1, 1): d.line([(hx + s * 9, y0 + int(fy) + 2), (hx + s * 13, y0 + int(fy) + 8)], fill=(*T, 255), width=2)
            for yy in range(y0 + b0 + 3, y0 + b1 - 3, 4):
                for xx in range(x0 + bx0 + 2, x0 + bx1 - 1, 5): d.arc([xx - 2, yy - 2, xx + 2, yy + 2], 20, 160, fill=(*light(L, 0.35), 255))
    elif kind in ("vaporeon", "jolteon", "flareon"):
        # A ruff round the neck: Vaporeon's fin frill, Jolteon's spikes, Flareon's fluff.
        y = y0 + b0
        for i in range(x0 + bx0 - 2, x0 + bx1 + 3, 4):
            if kind == "jolteon": d.polygon([(i - 2, y), (i, y - 4), (i + 2, y), (i + 1, y + 4)], fill=(*T, 255), outline=(*dark(T, 0.4), 255))
            elif kind == "flareon": d.ellipse([i - 3, y - 3, i + 3, y + 3], fill=(*T, 255))
            else: d.polygon([(i - 2, y + 2), (i, y - 3), (i + 2, y + 2)], fill=(*T, 255))
        if kind == "vaporeon":
            d.polygon([(hx - 3, htop + 1), (hx, htop - 6), (hx + 3, htop + 1)], fill=(*T, 255), outline=(*D, 255))
    elif kind == "espeon":
        if not back: dot(hx, htop + 3, T, 2)
        d.line([(x0 + bx1 - 2, y0 + b1 - 4), (x0 + bx1 + 4, y0 + b1 - 9)], fill=(*M, 255), width=2)
    elif kind == "umbreon":
        if not back: d.ellipse([hx - 3, htop + 1, hx + 3, htop + 6], outline=(*T, 255))
        for yy in (y0 + b0 + 4, y0 + b0 + 10): d.ellipse([cxb - 4, yy, cxb + 4, yy + 4], outline=(*T, 255))
        for x, y in [(x, y) for y in range(y0, y0 + g["ear_rows"]) for x in range(x0, x1) if (y - y0) % 5 == 2 and px[x, y][3] > 40 and px[x, y][:3] in (L, M, D)]:
            px[x, y] = (*T, 255)
    elif kind == "leafeon":
        leaf = T
        for x, y in [(x, y) for y in range(y0, y0 + g["ear_rows"]) for x in range(x0, x1) if px[x, y][3] > 40 and px[x, y][:3] in (L, M, D)]:
            px[x, y] = (*(leaf if (x + y) % 3 else dark(leaf, 0.25)), 255)
        if not back: d.polygon([(hx, htop - 1), (hx + 4, htop + 3), (hx, htop + 7), (hx - 4, htop + 3)], fill=(*leaf, 255), outline=(*dark(leaf, 0.45), 255))
    elif kind == "glaceon":
        for s in (-1, 0, 1):
            cx = cxb + s * 7
            d.polygon([(cx, mid - 4), (cx + 3, mid), (cx, mid + 4), (cx - 3, mid)], fill=(*T, 255))
        if not back: d.polygon([(hx, htop), (hx + 3, htop + 3), (hx, htop + 6), (hx - 3, htop + 3)], fill=(*T, 255))
    elif kind == "sylveon":
        bx, by = (hx + 7, htop + 2) if not back else (hx - 6, htop + 2)
        d.ellipse([bx - 6, by - 3, bx, by + 3], fill=(252, 252, 252, 255), outline=(*D, 255))
        d.ellipse([bx, by - 3, bx + 6, by + 3], fill=(252, 252, 252, 255), outline=(*D, 255))
        dot(bx, by, T, 2)
        for s in (-1, 1): d.line([(cxb + s * 3, y0 + b0 + 2), (cxb + s * 9, y0 + b1 + 1)], fill=(252, 252, 252, 255), width=2)
    outline(im)
    return im

# ------------------------------------------------------------------------------------------------------- Detective cap
def detective(im, back):
    x0, y0, x1, y1 = bbox(im)
    d = ImageDraw.Draw(im)
    if not back:
        cx, top, w = x0 + 10, y0 + 9, 20   # facing left: the front peak points left
        lean = -1
    else:
        cx, top, w = x0 + 23, y0 + 9, 20
        lean = 1
    tweed, tweed2, ink = (150, 104, 62), (118, 80, 46), (52, 32, 18)
    # the crown
    d.chord([cx - w // 2, top - 8, cx + w // 2, top + 8], 180, 360, fill=(*tweed, 255), outline=(*ink, 255))
    d.rectangle([cx - w // 2, top, cx + w // 2, top + 3], fill=(*tweed, 255))
    # the check
    for x in range(cx - w // 2 + 2, cx + w // 2 - 1, 3): d.line([(x, top - 6), (x, top + 2)], fill=(*tweed2, 255))
    for y in range(top - 5, top + 3, 3): d.line([(cx - w // 2 + 1, y), (cx + w // 2 - 1, y)], fill=(*tweed2, 255))
    # the peaks (front and back) and the tied flaps on top
    for s in (-1, 1):
        px0 = cx + s * (w // 2)
        d.polygon([(px0 - s * 2, top + 1), (px0 + s * 6, top + 3 + (1 if s == lean else 0)), (px0 - s * 1, top + 5)], fill=(*tweed2, 255), outline=(*ink, 255))
    d.line([(cx - 3, top - 8), (cx + 3, top - 8)], fill=(*ink, 255))
    d.ellipse([cx - 2, top - 10, cx + 2, top - 7], fill=(*tweed2, 255), outline=(*ink, 255))
    d.line([(cx - w // 2, top + 3), (cx + w // 2, top + 3)], fill=(*ink, 255))
    return im

# ------------------------------------------------------------------------------------------------------ Armored Mewtwo
MEWTWO = {
    # relative to the box: the head, the tail, the shoulders, the chest, the arms, the knees
    "front": {"head": (20, 0, 43, 21), "tail_x": 44, "tail_y": 47, "shoulders": [(22, 24), (39, 24)], "chest": (24, 23, 38, 34),
              "arms": (0, 26, 18, 40), "knees": [(25, 50), (42, 51)], "eyes_y": 14},
    "back": {"head": (28, 0, 53, 20), "tail_x": 23, "tail_y": 26, "shoulders": [(29, 23), (47, 24)], "chest": None,
             "arms": (50, 24, 70, 37), "knees": [(25, 53), (43, 53)], "eyes_y": None},
}
def armor(im, back, shiny):
    steel = [(206, 202, 224), (150, 142, 178), (98, 90, 128)] if not shiny else [(206, 224, 196), (146, 176, 138), (88, 120, 84)]
    trim = (184, 92, 200) if not shiny else (232, 184, 72)
    helm = [(150, 136, 186), (108, 94, 146), (70, 60, 104)] if not shiny else [(150, 186, 140), (106, 146, 98), (66, 104, 62)]
    g = MEWTWO["back" if back else "front"]
    x0, y0, x1, y1 = bbox(im)
    px = im.load()
    hx0, hy0, hx1, hy1 = g["head"]
    def tail(rx, ry): return (rx >= g["tail_x"] and ry <= g["tail_y"]) if not back else (rx <= g["tail_x"] and ry <= g["tail_y"])
    for y in range(y0, y1):
        for x in range(x0, x1):
            r, gg, b, a = px[x, y]
            if a < 40: continue
            rx, ry = x - x0, y - y0
            l = lum((r, gg, b))
            if l < 0.18: continue  # the outline
            if tail(rx, ry):
                if ry % 7 in (0, 1): px[x, y] = (*(steel[0] if ry % 7 == 0 else steel[2]), a)  # rings round the tail
                continue
            if hx0 <= rx <= hx1 and hy0 <= ry <= hy1:
                c = helm[0] if l > 0.7 else helm[1] if l > 0.45 else helm[2]
                if g["eyes_y"] is not None and abs(ry - g["eyes_y"]) <= 1 and hx0 + 3 <= rx <= hx1 - 6: c = (26, 22, 40)  # the visor
                px[x, y] = (*c, a)
                continue
            h_purple = b > r + 12 and r > 90
            if h_purple and not back: continue  # Mewtwo's own purple belly shows between the plates
            c = steel[0] if l > 0.66 else steel[1] if l > 0.42 else steel[2]
            if (rx + ry) % 11 == 0: c = dark(c, 0.25)  # panel lines
            px[x, y] = (*c, a)
    d = ImageDraw.Draw(im)
    ink = (28, 24, 40, 255)
    # the crest on the helmet
    cx = x0 + (hx0 + hx1) // 2
    d.polygon([(cx - 3, y0 + hy0 + 4), (cx, y0 + hy0 - 7), (cx + 3, y0 + hy0 + 4)], fill=(*trim, 255), outline=ink)
    # shoulder plates
    for sx, sy in g["shoulders"]:
        d.ellipse([x0 + sx - 6, y0 + sy - 4, x0 + sx + 6, y0 + sy + 4], fill=(*steel[1], 255), outline=ink)
        d.arc([x0 + sx - 5, y0 + sy - 3, x0 + sx + 5, y0 + sy + 3], 200, 340, fill=(*steel[0], 255))
        d.line([(x0 + sx - 5, y0 + sy + 1), (x0 + sx + 5, y0 + sy + 1)], fill=(*trim, 255))
    # the chest plate and its gem
    if g["chest"]:
        a0, b0, a1, b1 = g["chest"]
        d.polygon([(x0 + a0, y0 + b0), (x0 + a1, y0 + b0), (x0 + a1 - 2, y0 + b1), (x0 + (a0 + a1) // 2, y0 + b1 + 3), (x0 + a0 + 2, y0 + b1)], fill=(*steel[1], 255), outline=ink)
        d.line([(x0 + (a0 + a1) // 2, y0 + b0 + 1), (x0 + (a0 + a1) // 2, y0 + b1 + 1)], fill=(*steel[2], 255))
        d.ellipse([x0 + (a0 + a1) // 2 - 2, y0 + b0 + 3, x0 + (a0 + a1) // 2 + 2, y0 + b0 + 7], fill=(*trim, 255), outline=ink)
    # bracers on the arms
    a0, b0, a1, b1 = g["arms"]
    for y in range(y0 + b0, y0 + b1, 4):
        for x in range(x0 + a0, x0 + a1):
            if px[x, y][3] > 40 and lum(px[x, y][:3]) > 0.18: px[x, y] = (*trim, 255)
    # knee plates
    for kx, ky in g["knees"]:
        d.ellipse([x0 + kx - 3, y0 + ky - 3, x0 + kx + 3, y0 + ky + 3], fill=(*steel[1], 255), outline=ink)
    return im
