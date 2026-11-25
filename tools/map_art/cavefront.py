# Set 13, sheet a (renovated; the owner, 26 Nov 2026: "The outer cave facade needs renovation as well"): the natural
# cave entrances carved into the approved cliff faces of their regions (set 9), not a heap of rocks: the brink above,
# the face with its layers, the mouth cut into it with its tunnel walls going in and the cave's own light inside,
# rim stones, scree at the foot, and each region's touch (vines, glowing seams, icicles, roots and mist).
#   python cavefront.py <floors dir> <out dir> <sheet.png>
import sys, math, pathlib
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
sys.path.insert(0, str(pathlib.Path(__file__).parent))
import water as WT
import walls as WL
from water import W, H, YY, XX, C, mix, clip01, darken, rocks, overlay, paste
from walls import layout, finish, rockface, bands, tex

def carve(img, F, G, edge, fhx, cx, w, h, inner, wall, rim='#2a241e', seed=1, glow_a=150, floor_col='#5e5242'):
    """Cut the mouth into the face: an arch from the face's foot, tunnel walls going in, darkness and the cave's light."""
    foot = int(np.round((edge + fhx)[cx]))
    dx = (XX - cx) / (w / 2.0); dy = (foot - YY) / float(h)
    arch = (np.abs(dx) <= 1) & (dy >= 0) & (dy <= 1 - 0.55 * np.clip(dx * dx, 0, 1) ** 1.2 * 0) & ((dx * dx) + np.clip((dy - 0.45) / 0.55, 0, None) ** 2 <= 1)
    arch &= (YY <= foot + 3)
    inner_arch = ((XX - cx) / (w * 0.34)) ** 2 + np.clip((foot - YY - h * 0.3) / (h * 0.55), 0, None) ** 2 <= 1
    inner_arch &= (YY <= foot + 3) & (foot - YY <= h * 0.85)
    t = clip01(np.abs(XX - cx) / (w / 2.0))
    tunnel = C(wall) * (0.55 - 0.3 * (1 - t))[..., None]                       # the rock of the way in, darker going in
    dark = mix(C('#050404') + 0 * img, C(inner) + 0 * img, clip01(1 - np.hypot((XX - cx) / (w * 0.32), (YY - foot + 6) / (h * 0.45))) * 0.9)
    img = np.where(arch[..., None], np.where(inner_arch[..., None], dark, tunnel), img)
    ring = ~arch & WL.shift(arch, 3, 0) | ~arch & WL.shift(arch, -3, 0) | ~arch & WL.shift(arch, 0, 3) | ~arch & WL.shift(arch, 0, -3)
    img = darken(img, ring & ~G, 0.45)
    # the cave floor going in and down: the ground carries on under the arch, darker the deeper it goes
    gnd = C(floor_col)
    depth = clip01((foot - YY) / (h * 0.5))
    floor = (gnd * (1.0 - 0.8 * depth[..., None])) * (0.9 + 0.16 * WT.noise(seed + 9, 1.2)[..., None])
    fade = clip01(1 - depth) ** 0.7 * arch * (YY <= foot + 3)
    img = mix(img, floor, fade)
    # the threshold: a lip of the ground standing out in front of the mouth, its top lit and its front edge in shade
    lip = (((XX - cx) / (w * 0.72)) ** 2 + ((YY - foot - 6) / 15.0) ** 2 <= 1) & (YY >= foot - 2)
    img = np.where(lip[..., None], img * 1.12, img)
    edge_l = lip & ~WL.shift(lip, -4, 0); img = darken(img, edge_l, 0.55)
    img = darken(img, (((XX - cx) / (w * 0.75)) ** 2 + ((YY - foot - 12) / 16.0) ** 2 <= 1) & ~lip & (YY > foot + 6), 0.7)
    r = np.random.default_rng(seed); pts = [(cx + r.uniform(-w * 0.9, w * 0.9), foot + r.uniform(16, 30), r.uniform(3, 7), r.uniform(2, 5)) for _ in range(6)]
    img = rocks(img, pts, seed + 5, wall, foam_ring=False, outline=0.6)
    # the cave's own light spilling out on the ground
    ov = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(ov); ir = tuple(int(inner[i:i + 2], 16) for i in (1, 3, 5))
    d.ellipse([cx - w * 0.7, foot - 10, cx + w * 0.7, foot + 34], fill=ir + (glow_a // 3,)); d.ellipse([cx - w * 0.25, foot - h * 0.5, cx + w * 0.25, foot], fill=ir + (glow_a // 2,))
    return paste(img, ov.filter(ImageFilter.GaussianBlur(10))), foot

def stone(d, rng, cx, cy, rx, ry, col, moss=0, snow=0, glowc=None):
    """A unique faceted rock (its own outline, tone, ridge, cracks), moss, snow or glowing seams when asked."""
    n = int(rng.integers(7, 11)); tone = rng.uniform(0.85, 1.15)
    base = np.array([int(col[i:i + 2], 16) for i in (1, 3, 5)]) * tone
    angs = np.sort(rng.uniform(0, 2 * math.pi, n))
    pts = [(cx + math.cos(a) * rx * rng.uniform(0.78, 1.12), cy + math.sin(a) * ry * rng.uniform(0.78, 1.1)) for a in angs]
    rx0, ry0 = cx - rx * rng.uniform(0.05, 0.3), cy - ry * rng.uniform(0.25, 0.5)
    d.ellipse([cx - rx * 0.9, cy + ry * 0.5, cx + rx * 1.2, cy + ry * 1.0], fill=(0, 0, 0, 80))
    for i in range(n):
        (x1, y1), (x2, y2) = pts[i], pts[(i + 1) % n]
        mx, my = (x1 + x2) / 2 - rx0, (y1 + y2) / 2 - ry0; L = math.hypot(mx, my) or 1
        f = 0.78 + 0.38 * ((-mx / L) * 0.62 + (-my / L) * 0.78) + rng.uniform(-0.05, 0.05)
        c = tuple(int(min(255, max(0, v * f))) for v in base) + (255,)
        d.polygon([(rx0, ry0), (x1, y1), (x2, y2)], fill=c)
    d.line(pts + [pts[0]], fill=tuple(int(v * 0.45) for v in base) + (255,), width=1)
    for _ in range(int(rng.integers(1, 3))):
        x, y = rx0 + rng.uniform(-rx * .2, rx * .3), ry0 + ry * rng.uniform(0.1, 0.4)
        d.line([x, y, x + rng.uniform(-rx * .3, rx * .3), y + rng.uniform(ry * .2, ry * .5)], fill=glowc or tuple(int(v * 0.4) for v in base) + (255,), width=2 if glowc else 1)
    if moss:
        for _ in range(int(3 + moss * 4)):
            mx, my = rx0 + rng.uniform(-rx * .5, rx * .5), ry0 + rng.uniform(-1, ry * .25)
            for _k in range(6):
                px, py, rr = mx + rng.uniform(-4, 4), my + rng.uniform(-2, 2), rng.uniform(1.2, 2.6)
                d.ellipse([px - rr, py - rr * .8, px + rr, py + rr * .8], fill=tuple(int(v) for v in [(52, 96, 40), (79, 128, 52), (104, 150, 64)][int(rng.integers(3))]) + (255,))
    if snow: d.polygon([(rx0 - rx * 0.55, ry0 + ry * 0.25), (rx0 - rx * 0.1, ry0 - ry * 0.15), (rx0 + rx * 0.6, ry0 + ry * 0.15), (rx0 + rx * 0.2, ry0 + ry * 0.35)], fill=(246, 251, 255, 255), outline=(200, 220, 236, 255))

def grass(d, rng, x, y, cols=((79, 138, 58), (95, 154, 68), (63, 110, 46)), n=6, h=12):
    for _ in range(n):
        x0 = x + rng.uniform(-5, 5); ln = rng.uniform(h * .5, h)
        d.line([x0, y, x0 + rng.uniform(-4, 4), y - ln * .5, x0 + rng.uniform(-6, 6), y - ln], fill=tuple(cols[int(rng.integers(len(cols)))]) + (255,), width=2)

def dress(img, foot, edge, cx, w, rock_col, seed, moss=0, snow=0, glowc=None, grass_cols=((79, 138, 58), (95, 154, 68), (63, 110, 46)), tufts=True):
    """Unique rocks either side of the mouth and on the brink, grass at the foot and along the top."""
    ov = overlay(img); d = ImageDraw.Draw(ov); rng = np.random.default_rng(seed + 50)
    spots = [(cx - w * 0.78, foot - 4, 24, 17), (cx - w * 0.62, foot + 10, 13, 9), (cx + w * 0.72, foot - 2, 28, 19), (cx + w * 0.95, foot + 8, 12, 8),
             (cx - w * 1.35, foot + 6, 15, 10), (cx + w * 1.5, foot + 2, 18, 12)]
    for x, y, rx, ry in sorted(spots, key=lambda t: t[1]): stone(d, rng, x, y, rx * rng.uniform(0.85, 1.2), ry * rng.uniform(0.85, 1.2), rock_col, moss * rng.uniform(0.4, 1.2), snow, glowc)
    for x in (40, 150, 260, 330):
        y = int(edge[min(x, W - 1)]) - 4; stone(d, rng, x, y, rng.uniform(9, 16), rng.uniform(6, 10), rock_col, moss, snow, glowc)
    if tufts:
        for x in list(range(10, W, 23)): grass(d, rng, x + rng.uniform(-6, 6), foot + rng.uniform(20, 46), grass_cols, int(rng.integers(3, 7)))
        for x in list(range(16, W, 31)): grass(d, rng, x, int(edge[min(x, W - 1)]) - 1, grass_cols, int(rng.integers(3, 6)), 10)
    return paste(img, ov)

def emberstone(seed=21):
    P, F, G, t, edge, fhx = layout(seed, top=80, right=W + 60, fh=150)
    face = rockface(seed, '#7a7062', 0.45, 0.3)
    moss = F & (bands(seed + 9, 1, 4) > 0.62) & (t < 0.5); face = mix(face, C('#5f7a3a') + 0 * face, moss * 0.55)
    img = np.where(P[..., None], tex('meadow'), np.where(F[..., None], face, tex('lawn')))
    img = finish(img, P, F, G, t, seed, scree='#8e867a', overhang=('#4f8a3a', '#5f9a44', '#3f7a2e'))
    img, foot = carve(img, F, G, edge, fhx, W // 2, 104, 118, '#d8a050', '#6a6052', seed=seed)
    img = dress(img, foot, edge, W // 2, 104, '#8a8272', seed, moss=0.8)
    ov = overlay(img); d = ImageDraw.Draw(ov)
    for x0 in (W // 2 - 56, W // 2 + 48):   # old timber props either side of the mouth
        d.rectangle([x0, foot - 104, x0 + 8, foot + 2], fill='#6a4a30', outline='#3a2a1a')
    d.rectangle([W // 2 - 60, foot - 112, W // 2 + 60, foot - 102], fill='#7a5638', outline='#3a2a1a')
    for x in (150, 176, 214, 236):   # vines over the mouth
        y = int(edge[x]) + 4; pts = [(x + 3 * math.sin(k / 3.0), y + k * 6) for k in range(10)]
        d.line(pts, fill='#3f7a2e', width=2)
        for px, py in pts[::2]: d.ellipse([px - 3, py - 2, px + 3, py + 2], fill='#5f9a44')
    d.rectangle([W // 2 + 70, foot - 30, W // 2 + 74, foot + 4], fill='#5a4030'); d.rectangle([W // 2 + 56, foot - 46, W // 2 + 92, foot - 28], fill='#8a6a44', outline='#3a2a1a')
    return paste(img, ov)

def obsidian(seed=22):
    P, F, G, t, edge, fhx = layout(seed, top=78, right=W + 60, fh=150)
    face = rockface(seed, '#3e3638', 0.5, 0.2, '#110c0c')
    seam = clip01(1 - np.abs(bands(seed + 7, 6, 1) - 0.5) / 0.012) * (WT.noise(seed + 8, 1.4) > 0.55); face = mix(face, C('#ff7a2a') + 0 * face, seam * 0.85)
    img = np.where(P[..., None], tex('volcanic_ash'), np.where(F[..., None], face, tex('volcanic_ash')))
    img = finish(img, P, F, G, t, seed, scree='#3a3234', lip='#a89890', lip_a=0.3)
    img, foot = carve(img, F, G, edge, fhx, W // 2, 108, 120, '#ff6a1a', '#3a3234', seed=seed, glow_a=200, floor_col='#3e3436')
    img = dress(img, foot, edge, W // 2, 108, '#4a4246', seed, glowc=(255, 138, 42, 255), grass_cols=((120, 100, 60), (90, 74, 50), (140, 116, 70)))
    ov = overlay(img); d = ImageDraw.Draw(ov); r = np.random.default_rng(seed)
    for k in range(6):   # obsidian shards by the mouth, catching the glow
        x = W // 2 + r.choice([-1, 1]) * r.uniform(60, 120); y = foot + r.uniform(-4, 10); hh = r.uniform(14, 30)
        d.polygon([(x - 5, y), (x + 5, y), (x + r.uniform(-3, 3), y - hh)], fill=(26, 20, 30, 255), outline=(150, 110, 200, 255))
    return paste(img, ov)

def rimefang(seed=23):
    P, F, G, t, edge, fhx = layout(seed, top=80, right=W + 60, fh=150)
    S1 = bands(seed + 1, 1, 9); ice = mix(C('#d8f0fa') + 0 * S1[..., None], C('#4a98c4') + 0 * S1[..., None], clip01(t * 0.85 + 0.6 * (S1 - 0.5)))
    streak = clip01(1 - np.abs(S1 - 0.62) / 0.03); ice = mix(ice, C('#f4fcff') + 0 * ice, streak * 0.7)
    img = np.where(P[..., None], tex('snow'), np.where(F[..., None], ice, tex('snow')))
    img = finish(img, P, F, G, t, seed, lip_a=0.6)
    img, foot = carve(img, F, G, edge, fhx, W // 2, 104, 118, '#6ae0ff', '#5a8ab0', seed=seed, glow_a=190, floor_col='#8aaec4')
    img = dress(img, foot, edge, W // 2, 104, '#7a8ea4', seed, snow=1, grass_cols=((170, 196, 180), (200, 220, 214), (140, 170, 160)))
    ov = overlay(img); d = ImageDraw.Draw(ov); r = np.random.default_rng(seed)
    for x in range(W // 2 - 48, W // 2 + 52, 8):   # icicles hanging over the mouth
        y0 = foot - 118 + 0.012 * (x - W // 2) ** 2; ln = r.uniform(10, 26)
        d.polygon([(x - 3, y0), (x + 3, y0), (x, y0 + ln)], fill=(225, 244, 255, 235), outline=(150, 190, 215, 255))
    for x in range(14, W, 21):
        y0 = edge[x] + 6; ln = r.uniform(8, 20); d.polygon([(x - 2.5, y0), (x + 2.5, y0), (x, y0 + ln)], fill=(220, 240, 252, 220))
    return paste(img, ov)

def mirebarrow(seed=24):
    """Mire Barrow: the side of a grassy burial mound, an earth face with roots, a stone doorway (two uprights, a lintel)."""
    P, F, G, t, edge, fhx = layout(seed, top=96, right=W + 60, fh=128, wob=16)
    earth = mix(WL.tex('soil') * 0.85, rockface(seed, '#5a4a38', 0.4, 0.3, '#1e160e'), clip01(t * 1.6))
    img = np.where(P[..., None], tex('marsh') * np.array([1.0, 1.08, 0.9]), np.where(F[..., None], earth, tex('marsh')))
    img = finish(img, P, F, G, t, seed, scree='#6a6458', overhang=('#5f7a3a', '#6a8a44', '#4f6a34'))
    img, foot = carve(img, F, G, edge, fhx, W // 2, 84, 104, '#a8e878', '#4a4034', seed=seed, glow_a=120, floor_col='#4a4232')
    img = dress(img, foot, edge, W // 2, 96, '#7a7468', seed, moss=1.0, grass_cols=((95, 122, 58), (110, 140, 70), (80, 104, 50)))
    ov = overlay(img); d = ImageDraw.Draw(ov); cx = W // 2
    for x0 in (cx - 58, cx + 42):   # the standing stones and the lintel, carved with spirals
        d.rectangle([x0, foot - 106, x0 + 16, foot + 2], fill='#7a7870', outline='#3a3834'); d.rectangle([x0 + 2, foot - 104, x0 + 6, foot], fill='#9a9890')
    d.rectangle([cx - 66, foot - 124, cx + 66, foot - 104], fill='#8a8880', outline='#3a3834'); d.rectangle([cx - 64, foot - 122, cx + 64, foot - 118], fill='#a8a69c')
    for x in (cx - 34, cx, cx + 34): d.arc([x - 7, foot - 121, x + 7, foot - 107], 0, 300, fill='#4a4844', width=2); d.arc([x - 3, foot - 117, x + 3, foot - 111], 0, 300, fill='#4a4844', width=2)
    r = np.random.default_rng(seed)
    for x in range(20, W, 26):   # roots hanging over the face
        y0 = edge[min(x, W - 1)] + 4; d.line([(x + 4 * math.sin(k / 2.0), y0 + k * r.uniform(4, 7)) for k in range(8)], fill='#4a3424', width=2)
    mist = Image.new('RGBA', (W, H), (0, 0, 0, 0)); m = ImageDraw.Draw(mist)
    for x, y, rx in ((90, foot + 14, 90), (300, foot + 10, 100), (190, foot + 26, 130)): m.ellipse([x - rx, y - 12, x + rx, y + 12], fill=(232, 240, 232, 90))
    ov.alpha_composite(mist.filter(ImageFilter.GaussianBlur(8)))
    return paste(img, ov)

PLAIN = False
def sprite(f, cx=W // 2):
    """The design as a picture for the game: only what the entrance adds to the cliff (the mouth, a margin of face round
    it, the rocks, grass, timbers, doorway, the glow), found by comparing it with the same cliff drawn plain, so the
    map's own cliff and ground show everywhere else. Its anchor is the face's foot under the mouth."""
    global PLAIN, carve, dress, overlay, paste
    full = np.clip(f(), 0, 255)
    keep = (carve, dress, overlay, paste)
    PLAIN = True
    carve = lambda img, F, G, edge, fhx, cx, w, h, *a, **k: (img, int(np.round((edge + fhx)[cx])))
    dress = lambda img, *a, **k: img
    overlay = lambda img: Image.new('RGBA', (W, H), (0, 0, 0, 0))
    paste = lambda img, ov: img
    try: plain = np.clip(f(), 0, 255)
    finally: carve, dress, overlay, paste = keep; PLAIN = False
    from scipy import ndimage
    diff = np.abs(full - plain).sum(axis=2)
    core = diff > 18
    _, foot = None, None
    col = (full[:, cx].sum(axis=1)); dark = np.where(col < 120)[0]; foot = int(dark.max()) if len(dark) else H - 60
    near = ndimage.binary_dilation(core & (YY < foot - 4), iterations=12) & (YY < foot)          # a margin of the face round the mouth
    a = np.maximum(np.where(core, 1.0, clip01(diff / 40.0)), near * 1.0)
    a = ndimage.gaussian_filter(a, 1.2)
    ys, xs = np.where(a > 0.04)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    rgba = np.dstack([full.astype(np.uint8), (clip01(a) * 255).astype(np.uint8)])
    return Image.fromarray(rgba[y0:y1, x0:x1], 'RGBA'), cx - x0, foot - y0

DESIGNS = [('Emberstone Cave Mouth', emberstone), ('Obsidian Cavern Mouth', obsidian), ('Rimefang Cave Mouth', rimefang), ('Mire Barrow Doorway', mirebarrow)]

if __name__ == '__main__':
    WT.FL = pathlib.Path(sys.argv[1]); out = pathlib.Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True)
    ash = Image.open(pathlib.Path(__file__).resolve().parents[2] / 'static' / 'wild-people' / 'ash.png').convert('RGBA').crop((0, 0, 64, 80))
    pad, lab = 14, 26; sheet = Image.new('RGB', (len(DESIGNS) * (W + pad) + pad, H + pad * 2 + lab), (232, 236, 240)); dr = ImageDraw.Draw(sheet)
    try: font = ImageFont.truetype('arialbd.ttf', 16)
    except Exception: font = ImageFont.load_default()
    for i, (name, f) in enumerate(DESIGNS):
        im = Image.fromarray(np.clip(f(), 0, 255).astype(np.uint8)).convert('RGBA'); im.save(out / (name.lower().replace(' ', '_') + '.png'))
        im.alpha_composite(ash, (24, H - 92))
        sheet.paste(im.convert('RGB'), (pad + i * (W + pad), pad)); dr.text((pad + i * (W + pad), pad + H + 4), name, fill=(30, 33, 40), font=font)
    sheet.save(sys.argv[3]); print('ok cave fronts', len(DESIGNS))
