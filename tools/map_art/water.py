# Set 7, the edges of water (the owner's revamp list, 25 Nov 2026: "edges of the bodies of water"). Each design is a
# patch of the map seen from above at true scale (64 px a square, as the approved floors), where water meets land the way
# it does somewhere in the game today: the sea beach (Regions 3 and 6), the lake bank (Region 1), rocky shores, the marsh
# bank with reeds (Regions 1 and 5), the boardwalk (Region 3), the city's stone edge (Region 6), sheet ice (Region 4),
# lava and hot springs (Region 2), the coral shallows (Region 3), the oasis (Region 7) and cave pools. Hoshiyuki
# Village's frozen pond is left as it is. Water depth shows as colour: light where it is shallow near the edge, deeper
# further out. Foam, ripples and steam are drawn still here; in the game they move.
#   python water.py <floors dir> <out dir> <sheet.png>
import sys, math, pathlib
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
from scipy import ndimage
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from floors import fbm, hexrgb

W, H = 384, 320
YY, XX = np.mgrid[0:H, 0:W]
LIGHT = np.array([-0.55, -0.62, 0.56]); LIGHT /= np.linalg.norm(LIGHT)
FL = None

def tex(key):
    t = np.asarray(Image.open(FL / f'{key}.png').convert('RGB'), float)
    return np.tile(t, (math.ceil(H / t.shape[0]), math.ceil(W / t.shape[1]), 1))[:H, :W]

def noise(seed, beta=2.0): return fbm(512, beta, seed)[:H, :W]
def C(h): return hexrgb(h)[None, None, :]
def mix(a, b, t): return a * (1 - t[..., None]) + b * t[..., None]
def clip01(a): return np.clip(a, 0, 1)

# ---- shapes of the shore
def curve_shore(seed, base=178, amp=36):
    n = fbm(512, 3.0, seed)[7, :W]; ys = base + amp * np.sin(2 * math.pi * XX[0] / W * 1.15 + seed % 7) + 44 * (n - n.mean())
    return YY > ys[None, :]

def straight_shore(y=172): return YY >= y

def pool_shore(cx=232, cy=206, rx=150, ry=96, seed=0):
    a = np.arctan2((YY - cy) / ry, (XX - cx) / rx); wob = 1 + 0.06 * np.sin(a * 5 + seed) + 0.04 * np.sin(a * 9 + 2 * seed)
    return ((XX - cx) / rx) ** 2 + ((YY - cy) / ry) ** 2 < wob ** 2

def dists(water): return ndimage.distance_transform_edt(water), ndimage.distance_transform_edt(~water)

# ---- water
def ripples(seed):
    r = ndimage.zoom(fbm(512, 2.3, seed)[:H // 3 + 2, :W], (3, 1), order=1)[:H, :W]
    return clip01(1 - np.abs(((r * 11) % 1) - 0.5) / 0.05)

def water(dw, shallow, deep, D, seed, bottom=None, bk=0.45, rip=0.22, spark=0.6):
    t = clip01(dw / D) ** 0.75
    col = mix(C(shallow) + 0 * dw[..., None], C(deep) + 0 * dw[..., None], t)
    if bottom is not None:
        k = bk * (1 - t)
        col = col * (1 - k[..., None]) + (bottom * 0.55 + col * 0.45) * k[..., None]
    col += ripples(seed)[..., None] * rip * 255 * (0.35 + 0.65 * t[..., None]) * 0.5
    s = noise(seed + 2, 0.9); col += ((s > 0.86) * spark * 120)[..., None] * (t[..., None] > 0.2)
    return col

def foam(img, dw, wmask, seed, w=(0.5, 4.5), a=0.85, extra=((13, 16.5, 0.38), (30, 33, 0.18))):
    n = noise(seed + 3, 1.5)
    for lo, hi, al in ((w[0], w[1], a),) + tuple(extra):
        band = wmask & (dw >= lo) & (dw <= hi)
        alpha = band * al * clip01((n - 0.3) / 0.25)
        img = mix(img, np.full_like(img, 250), alpha)
    return img

def darken(img, mask, f): return img * np.where(mask, f, 1.0)[..., None]

# ---- things along the edge
def rocks(img, pts, seed, base='#8a857c', dark=None, wmask=None, foam_ring=True, outline=0.55):
    h = np.zeros((H, W))
    for cx, cy, rx, ry in pts:
        d = 1 - ((XX - cx) / rx) ** 2 - ((YY - cy) / ry) ** 2
        h = np.maximum(h, np.sqrt(clip01(d)) * min(rx, ry))
    m = h > 0
    nz = noise(seed + 5, 1.7)
    h2 = h + (nz - 0.5) * 6 * m
    gy, gx = np.gradient(h2)
    nrm = np.dstack([-gx, -gy, np.ones_like(h)]); nrm /= np.linalg.norm(nrm, axis=2, keepdims=True)
    lam = clip01(nrm @ LIGHT)
    rc = C(base) * (0.95 + 0.25 * (nz[..., None] - 0.5)) * (0.42 + 0.85 * lam[..., None])
    if wmask is not None and foam_ring:
        ring = ndimage.binary_dilation(m, iterations=3) & ~m & wmask
        img = mix(img, np.full_like(img, 245), ring * 0.7 * clip01((noise(seed + 6, 1.4) - 0.25) / 0.3))
    sh = np.roll(np.roll(m, 4, 0), 5, 1) & ~m
    img = darken(img, sh, 0.68)
    edge = m & ~ndimage.binary_erosion(m, iterations=1)
    img = np.where(m[..., None], rc, img)
    return darken(img, edge, outline)

def along(wmask, seed, step, off=0, jitter=6):
    """Points along the shore line (on the water side by `off` px)."""
    r = np.random.default_rng(seed); pts = []
    for x in range(int(step / 2), W, step):
        x2 = int(np.clip(x + r.integers(-jitter, jitter + 1), 0, W - 1)); col = np.where(wmask[:, x2])[0]
        if len(col): pts.append((x2, col[0] + off))
    return pts

def overlay(img):
    return Image.new('RGBA', (W, H), (0, 0, 0, 0))

def paste(img, ov):
    base = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).convert('RGBA'); base.alpha_composite(ov)
    return np.asarray(base.convert('RGB'), float)

def reeds(img, bases, seed, cattails=True, cols=('#4f7a2e', '#5f8a3a', '#6f9a44', '#3f6a26'), h=(26, 46), frozen=False):
    r = np.random.default_rng(seed); ov = overlay(img); d = ImageDraw.Draw(ov)
    for bx, by in sorted(bases, key=lambda p: p[1]):
        d.ellipse([bx - 12, by - 3, bx + 12, by + 4], fill=(0, 0, 0, 60))
        for k in range(r.integers(9, 15)):
            x0, y0 = bx + r.uniform(-9, 9), by + r.uniform(-3, 3); ln = r.uniform(*h); lean = r.uniform(-8, 8)
            c = cols[r.integers(len(cols))] if not frozen else ('#b8c8c4', '#9fb4b0', '#d8e4e2')[r.integers(3)]
            d.line([x0, y0, x0 + lean * 0.5, y0 - ln * 0.6, x0 + lean, y0 - ln], fill=c, width=2, joint='curve')
            if cattails and k % 4 == 0 and not frozen:
                tx, ty = x0 + lean * 0.9, y0 - ln * 0.9; d.ellipse([tx - 2.4, ty - 6, tx + 2.4, ty + 3], fill='#6a4424', outline='#3a2414')
    return paste(img, ov)

def lilies(img, pts, seed, flowers=True):
    r = np.random.default_rng(seed); ov = overlay(img); d = ImageDraw.Draw(ov)
    for x, y in pts:
        rad = r.uniform(5, 10); a = r.uniform(0, 360)
        d.ellipse([x - rad + 1.5, y - rad * 0.8 + 2, x + rad + 1.5, y + rad * 0.8 + 2], fill=(0, 0, 0, 55))
        d.pieslice([x - rad, y - rad * 0.8, x + rad, y + rad * 0.8], a + 25, a + 360, fill='#3f7a34', outline='#25521f')
        d.arc([x - rad * 0.6, y - rad * 0.5, x + rad * 0.4, y + rad * 0.3], 180, 280, fill='#7ab05a', width=1)
        if flowers and r.random() < 0.3:
            d.ellipse([x - 3, y - 3, x + 3, y + 3], fill='#f6b8d0', outline='#c06888'); d.ellipse([x - 1, y - 1, x + 1, y + 1], fill='#f6d24a')
    return paste(img, ov)

def tufts(img, bases, seed, cols=('#5f8a3a', '#7aa04a', '#8ab050', '#4a7a30')):
    r = np.random.default_rng(seed); ov = overlay(img); d = ImageDraw.Draw(ov)
    for bx, by in sorted(bases, key=lambda p: p[1]):
        for k in range(r.integers(8, 14)):
            a = math.radians(r.uniform(-60, 60)); ln = r.uniform(8, 16)
            d.line([bx, by, bx + math.sin(a) * ln, by - math.cos(a) * ln], fill=cols[r.integers(len(cols))], width=2)
    return paste(img, ov)

# ---- the designs
def sandy_beach(seed=1):
    wm = curve_shore(seed); dw, dl = dists(wm)
    land = tex('beach_sand'); wet = tex('wet_sand'); n = noise(seed + 9, 1.8)
    img = mix(land, wet, clip01((22 + 10 * n - dl) / 8))
    wat = water(dw, '#7ad8d0', '#1a6aa0', 120, seed, bottom=wet)
    img = np.where(wm[..., None], wat, img)
    img = foam(img, dw, wm, seed)
    swash = (~wm) & (dl < 6 + 6 * n); img = mix(img, img * 0.85 + 30, swash * 0.5)   # the last thin sheet of a wave
    return img

def lake_bank(seed=2):
    wm = curve_shore(seed, base=176, amp=30); dw, dl = dists(wm); n = noise(seed + 9, 1.6)
    grass = tex('lawn'); soil = tex('soil'); lip = 5 + 6 * n
    img = np.where((dl < lip)[..., None], soil * (0.62 + 0.3 * clip01(dl / lip))[..., None], grass)
    wat = water(dw, '#6aa8b0', '#1e4f72', 110, seed, bottom=tex('mud'), bk=0.5)
    img = np.where(wm[..., None], wat, img)
    img = darken(img, wm & (dw < 7), 0.72)
    img = foam(img, dw, wm, seed, w=(0.5, 2.0), a=0.35, extra=())
    edge = [(x, y) for x, y in along(wm, seed, 60, -2)]
    img = tufts(img, [(x, y - 4) for x, y in along(wm, seed + 1, 22, -1)], seed)
    img = lilies(img, [(250 + 16 * math.cos(k * 1.3), 250 + 10 * math.sin(k * 1.7)) for k in range(7)] + [(90, 270), (104, 280)], seed)
    img = reeds(img, edge[4:6], seed, cattails=True)
    return img

def rocky_shore(seed=3):
    wm = curve_shore(seed, base=180, amp=34); dw, dl = dists(wm)
    img = tex('meadow'); dirt = tex('dirt_path'); n = noise(seed + 9, 1.6)
    img = mix(img, dirt, clip01((16 + 8 * n - dl) / 6))
    img = np.where(wm[..., None], water(dw, '#5ab0c0', '#174f86', 120, seed, bottom=dirt), img)
    img = foam(img, dw, wm, seed, extra=((16, 19, 0.3),))
    r = np.random.default_rng(seed); pts = []
    for x, y in along(wm, seed, 34, 0, 10):
        pts.append((x, y + r.uniform(-8, 6), r.uniform(12, 26), r.uniform(9, 18)))
        if r.random() < 0.6: pts.append((x + r.uniform(-14, 14), y + r.uniform(8, 22), r.uniform(5, 11), r.uniform(4, 8)))
    return rocks(img, pts, seed, '#8e8a82', wmask=wm)

def marsh_bank(seed=4):
    wm = curve_shore(seed, base=180, amp=28); dw, dl = dists(wm); n = noise(seed + 9, 1.6)
    img = mix(tex('marsh'), tex('mud'), clip01((14 + 8 * n - dl) / 6))
    wat = water(dw, '#5e7a62', '#1a2e2c', 90, seed, bottom=tex('mud'), bk=0.55, rip=0.3, spark=0.5)
    img = np.where(wm[..., None], wat, img)
    img = mix(img, C('#cfe0d8') + 0 * img, wm * clip01((dw - 3) / 3) * clip01((7 - dw) / 3) * 0.35)   # the water's bright edge
    patch = wm & (noise(seed + 11, 2.6) > 0.7) & (dw > 10)                                          # duckweed in patches
    img = mix(img, C('#7aa83a') * (0.85 + 0.3 * noise(seed + 12, 0.6)[..., None]), patch * 0.85)
    img = lilies(img, [(300, 268), (318, 276), (290, 290), (120, 286)], seed, flowers=False)
    return reeds(img, along(wm, seed, 30, -2, 10) + along(wm, seed + 1, 46, 6, 12), seed)

def boardwalk(seed=5):
    wm = straight_shore(176); dw, dl = dists(wm)
    deck = tex('wooden_deck')
    img = np.where(wm[..., None], water(dw, '#4aa0b8', '#164e80', 130, seed), deck)
    img = darken(img, wm & (dw < 22), 0.55 + 0.45 * clip01(dw / 22))           # shade under the deck
    img = foam(img, dw, wm, seed, w=(18, 20), a=0.25, extra=())
    ov = overlay(img); d = ImageDraw.Draw(ov)
    d.rectangle([0, 166, W, 176], fill='#6a4a2c'); d.line([0, 166, W, 166], fill='#a8805a', width=2)
    d.rectangle([0, 176, W, 184], fill='#3a2818')
    for x in range(20, W, 64):
        d.ellipse([x - 7, 178, x + 7, 192], fill='#4a3420', outline='#24180c'); d.ellipse([x - 7, 176, x + 7, 186], fill='#7a5a3a', outline='#24180c')
        d.ellipse([x - 12, 190, x + 12, 196], outline=(255, 255, 255, 110), width=1)
    d.rectangle([150, 158, 162, 166], fill='#3a3e44'); d.rectangle([146, 162, 166, 166], fill='#2a2e34')   # a mooring cleat
    return paste(img, ov)

def city_edge(seed=6):
    wm = straight_shore(184); dw, dl = dists(wm)
    img = np.where(wm[..., None], water(dw, '#4a8ab0', '#173f6e', 130, seed, rip=0.18), tex('concrete_pavers'))
    img = darken(img, wm & (dw < 10), 0.6 + 0.4 * clip01(dw / 10))
    ov = overlay(img); d = ImageDraw.Draw(ov); r = np.random.default_rng(seed)
    for x in range(0, W, 56):   # the coping stones, then their face down to the water
        tone = int(r.integers(196, 214)); d.rectangle([x, 160, x + 55, 172], fill=(tone, tone - 4, tone - 10)); d.line([x, 160, x + 55, 160], fill=(240, 238, 232), width=2)
        d.line([x + 55, 160, x + 55, 172], fill=(150, 146, 140), width=1)
        d.rectangle([x, 172, x + 55, 184], fill=(130, 126, 118)); d.line([x + 55, 172, x + 55, 184], fill=(96, 92, 86))
    d.line([0, 182, W, 182], fill='#4a6a3a', width=2)
    d.rectangle([0, 150, W, 151], fill=(0, 0, 0, 0))
    for x in (96, 288):   # bollards with a chain between them... rails
        d.rectangle([x - 4, 138, x + 4, 162], fill='#2a2e34'); d.ellipse([x - 5, 134, x + 5, 142], fill='#3a3e44')
    d.line([96, 144, 288, 144], fill='#2a2e34', width=2)
    d.ellipse([196, 172, 210, 182], outline='#3a3e44', width=2)   # a mooring ring
    return paste(img, ov)

def ice_edge(seed=7):
    wm = curve_shore(seed, base=150, amp=26); dw, dl = dists(wm); n = noise(seed + 9, 1.6)
    shelf = wm & (dw < 34 + 26 * n)                                   # ice grown out over the water from the shore
    img = np.where(wm[..., None], water(dw, '#3a6a8a', '#0c2440', 90, seed, rip=0.1, spark=0.3), tex('snow'))
    ice = tex('ice'); img = np.where(shelf[..., None], ice, img)
    img = mix(img, tex('snow'), clip01((10 - dw) / 10) * wm * 0.7)        # snow drifting onto the ice
    lip = shelf & ~ndimage.binary_erosion(shelf, iterations=2) & (dw > 8)
    img = np.where(lip[..., None], C('#f4fbff') + 0 * img, img)
    under = ndimage.binary_dilation(shelf, iterations=6) & wm & ~shelf
    img = mix(img, C('#7ac0d8') + 0 * img, under * 0.55)
    ov = overlay(img); d = ImageDraw.Draw(ov); r = np.random.default_rng(seed)
    for k in range(9):   # floating ice
        cx, cy = r.uniform(30, W - 30), r.uniform(0, H)
        if not (wm[int(min(cy, H - 1)), int(cx)] and not shelf[int(min(cy, H - 1)), int(cx)]) or cy < 200: continue
        pts = [(cx + math.cos(a) * r.uniform(7, 16), cy + math.sin(a) * r.uniform(5, 11)) for a in np.linspace(0, 6.28, 7)[:-1]]
        d.polygon([(x + 2, y + 3) for x, y in pts], fill=(0, 20, 40, 90)); d.polygon(pts, fill='#e4f2fa', outline='#a8c8dc')
    for k in range(6):
        x = r.uniform(20, W - 20); y = r.uniform(150, 220)
        d.line([x, y, x + r.uniform(-20, 20), y + r.uniform(6, 16)], fill='#9cc0d4', width=1)
    return paste(img, ov)

def lava_edge(seed=8):
    wm = curve_shore(seed, base=180, amp=30); dw, dl = dists(wm); n = noise(seed + 9, 1.5)
    img = tex('volcanic_ash')
    img = mix(img, C('#ff7a2a') + 0 * img, clip01((34 - dl) / 34) * 0.32 * (~wm))       # heat glow on the ground
    v = noise(seed + 12, 2.8); veins = clip01(1 - np.abs(v - 0.5) / 0.04)
    molten = mix(C('#d8481a') + 0 * img, C('#ffd060') + 0 * img, clip01(veins * 0.9 + (noise(seed + 13, 2.6) - 0.5) * 1.6))
    plates = (noise(seed + 14, 3.2) > 0.62) | (dw < 10 + 10 * n)                         # black crust, thickest at the edge
    crust = C('#2a201c') * (0.75 + 0.5 * noise(seed + 15, 2.2)[..., None])
    cracks = clip01(1 - np.abs(noise(seed + 16, 2.8) - 0.5) / 0.025)
    crust = mix(crust, C('#ff8a2a') + 0 * crust, cracks * 0.9)
    lava = np.where(plates[..., None], crust, molten)
    img = np.where(wm[..., None], lava, img)
    pts = [(x, y + 2, 10 + 8 * ((x * 7) % 5) / 5, 7 + 6 * ((x * 3) % 4) / 4) for x, y in along(wm, seed, 44, 0, 12)]
    return rocks(img, pts, seed, '#3a3436', wmask=wm, foam_ring=False, outline=0.4)

def hot_spring(seed=9):
    wm = pool_shore(seed=seed); dw, dl = dists(wm)
    img = tex('basalt_flagstones')
    img = np.where(wm[..., None], water(dw, '#a8e8e0', '#3aa8b8', 70, seed, rip=0.12, spark=0.3), img)
    r = np.random.default_rng(seed); pts = []
    a = np.linspace(0, 2 * math.pi, 46)[:-1]
    for t in a:
        rx, ry = 150 * (1 + 0.06 * math.sin(t * 5 + seed) + 0.04 * math.sin(t * 9 + 2 * seed)), 96 * (1 + 0.06 * math.sin(t * 5 + seed) + 0.04 * math.sin(t * 9 + 2 * seed))
        pts.append((232 + math.cos(t) * rx, 206 + math.sin(t) * ry, r.uniform(10, 15), r.uniform(8, 12)))
    img = rocks(img, pts, seed, '#7a6e64', wmask=wm, foam_ring=False)
    ov = overlay(img); d = ImageDraw.Draw(ov)
    for k in range(10):
        x, y = 232 + r.uniform(-110, 110), 206 + r.uniform(-60, 60); s = r.uniform(18, 34)
        d.ellipse([x - s, y - s * 0.6, x + s, y + s * 0.6], fill=(255, 255, 255, 70))
    ov = ov.filter(ImageFilter.GaussianBlur(7))
    return paste(img, ov)

def coral_shallows(seed=10):
    wm = curve_shore(seed, base=150, amp=26); dw, dl = dists(wm)
    sand = tex('beach_sand'); img = mix(sand, tex('wet_sand'), clip01((12 - dl) / 6))
    img = np.where(wm[..., None], water(dw, '#9ef0e0', '#1a5e9a', 220, seed, bottom=sand, bk=0.75, rip=0.16), img)
    img = foam(img, dw, wm, seed, extra=((10, 12, 0.3),))
    r = np.random.default_rng(seed); out = img
    centres = []
    while len(centres) < 9:
        x, y = r.uniform(20, W - 20), r.uniform(0, H - 1)
        if wm[int(y), int(x)] and 40 < dw[int(y), int(x)] < 150: centres.append((x, y))
    ov = overlay(img); d = ImageDraw.Draw(ov)
    for i, (x, y) in enumerate(centres):   # sea grass near the corals
        for k in range(10):
            gx, gy = x + r.uniform(-26, 26), y + r.uniform(-16, 16); d.line([gx, gy, gx + r.uniform(-4, 4), gy - r.uniform(6, 12)], fill=(60, 130, 90, 150), width=2)
    out = paste(out, ov)
    for i, (x, y) in enumerate(centres):   # each coral a cluster of small heads and branches
        base = ('#e8607a', '#f0a050', '#c070d0', '#e8d060', '#ff8a8a')[i % 5]
        pts = [(x + r.uniform(-14, 14), y + r.uniform(-9, 9), r.uniform(2.5, 5.5), r.uniform(2, 4.5)) for _ in range(14)]
        out = rocks(out, pts, seed + i, base, foam_ring=False, outline=0.75)
    under = wm & (dw > 30)
    return mix(img, out, under * 0.8 + (~under) * 1.0)

def oasis(seed=11):
    wm = pool_shore(cx=240, cy=214, rx=160, ry=92, seed=seed); dw, dl = dists(wm); n = noise(seed + 9, 1.6)
    img = tex('desert_sand'); damp = tex('wet_sand')
    img = mix(img, damp, clip01((20 + 10 * n - dl) / 8))
    img = mix(img, tex('lawn'), clip01((9 + 6 * n - dl) / 4) * (~wm))
    img = np.where(wm[..., None], water(dw, '#8ae0d0', '#1e7a9a', 80, seed, bottom=tex('desert_sand'), bk=0.6), img)
    img = foam(img, dw, wm, seed, w=(0.5, 2), a=0.4, extra=())
    edge = []
    for t in np.linspace(0, 2 * math.pi, 26)[:-1]:
        edge.append((240 + math.cos(t) * 168, 214 + math.sin(t) * 100))
    img = tufts(img, [(x, y) for x, y in edge if 0 < x < W and 0 < y < H], seed)
    return reeds(img, [(240 + math.cos(t) * 150, 214 + math.sin(t) * 86) for t in (2.6, 3.0, 0.4)], seed, cattails=False, h=(20, 34))

def cave_pool(seed=12):
    wm = curve_shore(seed, base=184, amp=30); dw, dl = dists(wm); n = noise(seed + 9, 1.6)
    img = tex('cave_floor'); img = darken(img, (~wm) & (dl < 18 + 8 * n), 0.78)
    img = np.where(wm[..., None], water(dw, '#2e4a52', '#081418', 80, seed, rip=0.1, spark=0.5), img)
    r = np.random.default_rng(seed)
    pts = [(x, y + r.uniform(-4, 4), r.uniform(8, 18), r.uniform(6, 13)) for x, y in along(wm, seed, 40, 0, 14)]
    img = rocks(img, pts, seed, '#4a4440', wmask=wm, foam_ring=False, outline=0.45)
    ov = overlay(img); d = ImageDraw.Draw(ov)
    for k in range(5):   # glowing moss on the rocks
        x, y = pts[k * 2 % len(pts)][:2]; d.ellipse([x - 4, y - 8, x + 4, y - 4], fill=(120, 230, 200, 160))
    return paste(img, ov)

DESIGNS = [('Sandy Beach', sandy_beach), ('Lake Bank', lake_bank), ('Rocky Shore', rocky_shore), ('Marsh Bank', marsh_bank),
           ('Boardwalk Edge', boardwalk), ('City Stone Edge', city_edge), ('Ice Edge', ice_edge), ('Lava Edge', lava_edge),
           ('Hot Spring', hot_spring), ('Coral Shallows', coral_shallows), ('Oasis Pool', oasis), ('Cave Pool', cave_pool)]

if __name__ == '__main__':
    FL = pathlib.Path(sys.argv[1]); out = pathlib.Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True); sheet_path = sys.argv[3]
    people = pathlib.Path(__file__).resolve().parents[2] / 'static' / 'wild-people'
    ash = Image.open(people / 'ash.png').convert('RGBA').crop((0, 0, 64, 80))
    cols, pad, lab = 4, 14, 26
    rows = (len(DESIGNS) + cols - 1) // cols
    sheet = Image.new('RGB', (cols * (W + pad) + pad, rows * (H + pad + lab) + pad), (232, 236, 240)); dr = ImageDraw.Draw(sheet)
    try: font = ImageFont.truetype('arialbd.ttf', 16)
    except Exception: font = ImageFont.load_default()
    for i, (name, f) in enumerate(DESIGNS):
        im = Image.fromarray(np.clip(f(), 0, 255).astype(np.uint8))
        im.save(out / (name.lower().replace(' ', '_') + '.png'))
        pic = im.convert('RGBA'); pic.alpha_composite(ash, (24, 30))
        cx, cy = pad + (i % cols) * (W + pad), pad + (i // cols) * (H + pad + lab)
        sheet.paste(pic.convert('RGB'), (cx, cy)); dr.text((cx + 2, cy + H + 4), name, fill=(30, 30, 40), font=font)
        print('ok', name)
    sheet.save(sheet_path)
