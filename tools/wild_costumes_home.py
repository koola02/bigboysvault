"""Release 41 (the owner, 27 Nov 2026: every Pokemon on the map from one sharp picture set, sized against the trainer).
The map draws each Pokemon from its large Pokemon HOME picture (other/home/...). The costume Pokemon (30000 and up) have
none, so theirs are made here: their Pokemon's large picture (front and shiny; the map has no back view) with the costume
drawn on in smooth shapes (drawn at four times the size and shrunk, so its edges are clean): Detective Pikachu's
deerstalker, the ponchos in their Pokemon's colours with its mark, Mewtwo's steel armour. Saved where the game's picture
route finds them (static/wild-costumes/other/home/...).
Run: python tools/wild_costumes_home.py
"""
import pathlib, sys, math
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from PIL import Image, ImageDraw, ImageFilter
import wild_costumes as WC

WORK = 192
SS = 4

def base(num, view):
    im = WC.fetch(f"other/home/{view}{num}.png")
    im = im.crop(WC.bbox(im))
    k = WORK / max(im.size)
    im = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)
    pad = Image.new("RGBA", (im.width + 24, im.height + 24), (0, 0, 0, 0)); pad.alpha_composite(im, (12, 12))
    return pad

def shade(c, k): return tuple(max(0, min(255, int(v * k))) for v in c[:3]) + (255,)

class Pen:
    """Shapes in the picture's own fractions (of the Pokemon's box), drawn big and shrunk."""
    def __init__(self, im):
        self.im = im; self.W, self.H = im.size
        self.L = Image.new("RGBA", (self.W * SS, self.H * SS), (0, 0, 0, 0)); self.d = ImageDraw.Draw(self.L)
        self.x0, self.y0, self.bw, self.bh = 12, 12, self.W - 24, self.H - 24
    def p(self, fx, fy): return ((self.x0 + fx * self.bw) * SS, (self.y0 + fy * self.bh) * SS)
    def poly(self, pts, fill, line=None, w=1.2):
        q = [self.p(*a) for a in pts]; self.d.polygon(q, fill=fill)
        if line: self.d.line(q + [q[0]], fill=line, width=max(1, int(w * SS)), joint="curve")
    def ell(self, cx, cy, rx, ry, fill, line=None, w=1.2):
        a, b = self.p(cx - rx, cy - ry), self.p(cx + rx, cy + ry); self.d.ellipse([a, b], fill=fill, outline=line, width=max(1, int(w * SS)) if line else 0)
    def line(self, pts, fill, w=1.2): self.d.line([self.p(*a) for a in pts], fill=fill, width=max(1, int(w * SS)), joint="curve")
    def done(self):
        small = self.L.resize((self.W, self.H), Image.LANCZOS)
        out = self.im.copy(); out.alpha_composite(small); return out

def curve(a, b, c, n=10):
    return [((1 - t) ** 2 * a[0] + 2 * (1 - t) * t * b[0] + t * t * c[0], (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * b[1] + t * t * c[1]) for t in [i / n for i in range(n + 1)]]

def detective(im):
    P = Pen(im); ink = (58, 40, 24, 255)
    brown, dark, light = (138, 104, 62, 255), (104, 76, 44, 255), (170, 136, 88, 255)
    P.poly([(0.10, 0.215), (0.52, 0.20), (0.56, 0.235), (0.07, 0.25)], dark, ink)                     # the two brims, front and back
    P.poly(curve((0.13, 0.22), (0.30, 0.04), (0.50, 0.21), 14), brown, ink)                            # the crown
    for k in range(1, 6): P.line(curve((0.13 + k * 0.06, 0.215), (0.13 + k * 0.06 + 0.02, 0.10), (0.30, 0.07), 6), light, 0.6)   # the tweed's panels
    P.ell(0.30, 0.075, 0.025, 0.018, dark, ink)                                                        # the button on top
    P.line([(0.18, 0.12), (0.30, 0.09), (0.42, 0.12)], dark, 1.4)                                       # the flaps tied up
    return P.done()

MARK = {
    "charizard": "wings", "rayquaza": "rings", "gyarados": "belly", "magikarp": "crest", "vaporeon": "fin", "jolteon": "spikes",
    "flareon": "ruff", "espeon": "gem", "umbreon": "rings", "leafeon": "leaf", "glaceon": "diamond", "sylveon": "bow",
}
def poncho(im, kind, shiny):
    P = Pen(im); c0, c1, c2 = [c + (255,) for c in WC.PONCHO[kind]]
    if shiny: c0, c1, c2 = shade(c0, 0.85), shade(c1, 0.85), shade(c2, 0.85)
    ink = shade(c2, 0.55)
    mark = MARK.get(kind)
    if mark == "wings":                                                                                 # small wings at its back
        P.poly([(0.52, 0.52), (0.80, 0.36), (0.74, 0.50), (0.84, 0.47), (0.70, 0.60)], c1, ink)
    body = [(0.17, 0.50)] + curve((0.17, 0.50), (0.36, 0.45), (0.58, 0.50), 8)[1:] + [(0.70, 0.84)] + curve((0.70, 0.84), (0.40, 0.95), (0.08, 0.84), 10)[1:]
    P.poly(body, c0, ink, 1.4)                                                                          # the poncho, draped from its shoulders
    P.poly([(0.44, 0.50), (0.58, 0.50), (0.70, 0.84), (0.50, 0.90)], c1)                                # its shaded side
    P.line(curve((0.10, 0.82), (0.40, 0.92), (0.68, 0.82), 10), c2, 2.2)                                 # the hem band
    P.poly(curve((0.15, 0.50), (0.37, 0.58), (0.60, 0.50), 8), c2, ink)                                  # the collar
    cx, cy = 0.38, 0.70
    if mark == "rings": [P.ell(cx + dx, cy + dy, 0.045, 0.03, None, (250, 220, 80, 255), 1.6) for dx, dy in ((-0.12, 0.02), (0.0, 0.06), (0.12, 0.02))]
    elif mark == "belly": P.poly(curve((0.26, 0.62), (0.38, 0.92), (0.52, 0.62), 10), (240, 228, 190, 255))
    elif mark == "crest": P.poly([(0.30, 0.56), (0.38, 0.47), (0.46, 0.56), (0.42, 0.53), (0.38, 0.58), (0.34, 0.53)], (246, 214, 80, 255), ink)
    elif mark == "fin": P.poly([(0.28, 0.58), (0.38, 0.52), (0.48, 0.58), (0.38, 0.62)], (240, 244, 250, 255), ink)
    elif mark == "spikes": [P.poly([(cx + k * 0.06 - 0.03, 0.56), (cx + k * 0.06, 0.48), (cx + k * 0.06 + 0.03, 0.56)], (250, 248, 230, 255), ink) for k in (-2, -1, 0, 1, 2)]
    elif mark == "ruff": [P.ell(cx + k * 0.05, 0.55, 0.04, 0.035, (250, 236, 190, 255), shade((250, 236, 190), 0.7)) for k in (-2, -1, 0, 1, 2)]
    elif mark == "gem": P.ell(cx, 0.60, 0.035, 0.035, (230, 40, 70, 255), (120, 20, 40, 255))
    elif mark == "leaf": P.poly(curve((0.32, 0.66), (0.38, 0.54), (0.46, 0.66), 8) + curve((0.46, 0.66), (0.38, 0.78), (0.32, 0.66), 8)[1:], (120, 170, 70, 255), (60, 100, 40, 255))
    elif mark == "diamond": [P.poly([(cx + dx, cy - 0.04 + dy), (cx + dx + 0.03, cy + dy), (cx + dx, cy + 0.04 + dy), (cx + dx - 0.03, cy + dy)], (70, 140, 190, 255)) for dx, dy in ((-0.1, 0), (0, 0.04), (0.1, 0))]
    elif mark == "bow": P.poly([(0.30, 0.56), (0.38, 0.60), (0.30, 0.64)], (240, 150, 190, 255), ink); P.poly([(0.46, 0.56), (0.38, 0.60), (0.46, 0.64)], (240, 150, 190, 255), ink); P.ell(0.38, 0.60, 0.02, 0.02, (120, 190, 230, 255))
    return P.done()

def armor(im, shiny):
    P = Pen(im)
    steel, dark, light, ink = (128, 134, 146, 255), (88, 92, 104, 255), (196, 202, 212, 255), (40, 42, 50, 255)
    P.poly(curve((0.50, 0.12), (0.58, -0.04), (0.70, 0.11), 10) + [(0.66, 0.15), (0.53, 0.15)], steel, ink)   # the helmet
    P.poly([(0.58, 0.02), (0.62, -0.03), (0.63, 0.05)], dark, ink)                                         # its crest
    P.line([(0.53, 0.10), (0.67, 0.10)], light, 1.0)
    P.poly([(0.50, 0.22), (0.74, 0.22), (0.76, 0.34), (0.70, 0.46), (0.54, 0.46), (0.48, 0.34)], steel, ink, 1.4)   # the breastplate
    P.poly([(0.54, 0.24), (0.62, 0.24), (0.58, 0.40)], light)
    for y in (0.30, 0.37): P.line([(0.50, y), (0.74, y)], dark, 0.9)
    P.ell(0.47, 0.25, 0.06, 0.04, dark, ink); P.ell(0.77, 0.26, 0.06, 0.04, dark, ink)                   # the shoulder plates
    P.poly([(0.27, 0.27), (0.40, 0.25), (0.41, 0.31), (0.28, 0.33)], steel, ink)                          # the forearm guards
    P.poly([(0.78, 0.36), (0.86, 0.38), (0.84, 0.44), (0.76, 0.42)], steel, ink)
    P.poly([(0.57, 0.70), (0.66, 0.70), (0.67, 0.84), (0.58, 0.84)], steel, ink)                          # a greave
    return P.done()

if __name__ == "__main__":
    BASE_NUM = {"pikachu": 25, "mewtwo": 150, "mimikyu-disguised": 778}
    n = 0
    for slug, (num, name, b, tier, stier, how) in WC.COSTUMES.items():
        if not how or b not in BASE_NUM:
            continue   # (Pikachu Libre is a form with its own large picture, No. 10084)
        for view in ("", "shiny/"):
            im = base(BASE_NUM[b], view)
            if how.startswith("poncho:"): im = poncho(im, how.split(":")[1], bool(view))
            elif how == "detective": im = detective(im)
            elif how == "armor": im = armor(im, bool(view))
            p = WC.OUT / "other" / "home" / view / f"{num}.png"; p.parent.mkdir(parents=True, exist_ok=True); im.save(p); n += 1
    print(n, "costume pictures (large)")
