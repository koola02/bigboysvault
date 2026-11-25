# Set 8, roads and paths (the owner, 25 Nov 2026: "Yes proceed" to the pieces the approved floors do not cover yet).
# Patches of the map seen from above at true scale (64 px a square), as the water edges: road markings, kerbs and
# pavements, the pedestrian crossing, a junction, soft worn path edges in grass, sand and snow, stepping stones, a
# cobbled lane with its gutter, bridges (wooden, stone, the Region 8 rope bridge), stone steps, the cave's ledge and way
# out, and a plank walk over the marsh. Every surface is one of the approved floors.
#   python roads.py <floors dir> <out dir> <sheet.png>
import sys, math, pathlib
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
from scipy import ndimage
sys.path.insert(0, str(pathlib.Path(__file__).parent))
import water as WT
from water import W, H, YY, XX, noise, C, mix, clip01, darken, rocks, overlay, paste, tufts, reeds, water

def tex(k): return WT.tex(k)
def shift(m, dy, dx):
    out = np.zeros_like(m)
    ys, yd = (slice(0, H - dy), slice(dy, H)) if dy >= 0 else (slice(-dy, H), slice(0, H + dy))
    xs, xd = (slice(0, W - dx), slice(dx, W)) if dx >= 0 else (slice(-dx, W), slice(0, W + dx))
    out[yd, xd] = m[ys, xs]; return out

def curve(p0, p1, p2, p3, n=120):
    t = np.linspace(0, 1, n)[:, None]; P = [np.array(p, float) for p in (p0, p1, p2, p3)]
    return [tuple(v) for v in ((1 - t) ** 3 * P[0] + 3 * (1 - t) ** 2 * t * P[1] + 3 * (1 - t) * t ** 2 * P[2] + t ** 3 * P[3])]

def line_dist(pts):
    im = Image.new('L', (W, H), 0); ImageDraw.Draw(im).line(pts, fill=255, width=1)
    return ndimage.distance_transform_edt(~(np.asarray(im) > 0))

def paint(img, mask, col, seed, a=0.92):
    """Road paint, a little worn."""
    wear = clip01((noise(seed, 0.6) - 0.15) / 0.5) * (noise(seed + 1, 2.0) < 0.82)
    return mix(img, C(col) + 0 * img, mask * a * (0.65 + 0.35 * wear))

def kerb(img, pave, seed, top='#d2cdc5', face='#8a867f'):
    """Kerb stones along every pavement edge: a light top, the face where the road lies below, a shadow on the road."""
    road = ~pave
    dP = ndimage.distance_transform_edt(pave)
    topm = pave & (dP <= 8)
    n = noise(seed + 30, 1.4)[..., None]
    img = np.where(topm[..., None], C(top) * (0.92 + 0.14 * n), img)
    joints = topm & ((XX % 48) < 1)
    img = darken(img, joints, 0.75)
    facem = road & shift(pave, 6, 0)
    img = np.where(facem[..., None], C(face) * (0.9 + 0.15 * n), img)
    img = darken(img, road & shift(pave, 10, 0) & ~facem, 0.72)
    img = darken(img, pave & (dP <= 1), 0.7)
    return img

def round_corners(pave, r):
    p = np.pad(pave, r + 4, mode='edge')
    yy, xx = np.mgrid[-r:r + 1, -r:r + 1]; disk = xx ** 2 + yy ** 2 <= r * r
    return ndimage.binary_opening(p, structure=disk)[r + 4:-r - 4, r + 4:-r - 4]

def dashes(y0, y1, x0, x1, dash, gap, horizontal=True):
    if horizontal: return (YY >= y0) & (YY < y1) & (XX >= x0) & (XX < x1) & ((XX - x0) % (dash + gap) < dash)
    return (XX >= x0) & (XX < x1) & (YY >= y0) & (YY < y1) & ((YY - y0) % (dash + gap) < dash)

def grate(d, x, y, w=36, h=14):
    d.rectangle([x, y, x + w, y + h], fill='#2a2c30', outline='#4a4c50')
    for k in range(x + 4, x + w - 2, 5): d.line([k, y + 3, k, y + h - 3], fill='#0e0f12', width=2)

def manhole(d, x, y, r=18):
    d.ellipse([x - r, y - r * 0.9, x + r, y + r * 0.9], fill='#3a3c40', outline='#26282c', width=2)
    for k in range(-r + 6, r - 4, 6): d.line([x + k, y - r * 0.6, x + k, y + r * 0.6], fill='#2c2e32', width=1)

# ---- roads
def two_lane_road(seed=1):
    pave = (YY < 44) | (YY >= 284)
    img = np.where(pave[..., None], tex('concrete_pavers'), tex('asphalt_road'))
    img = kerb(img, pave, seed)
    img = paint(img, (YY >= 56) & (YY < 61), '#f0efe8', seed)
    img = paint(img, (YY >= 270) & (YY < 275), '#f0efe8', seed + 2)
    img = paint(img, dashes(161, 167, -40, W + 40, 96, 64), '#f0efe8', seed + 4)
    ov = overlay(img); d = ImageDraw.Draw(ov); grate(d, 300, 62); manhole(d, 110, 214)
    return paste(img, ov)

def crossing(seed=2):
    pave = (YY < 44) | (YY >= 284)
    img = np.where(pave[..., None], tex('concrete_pavers'), tex('asphalt_road'))
    tact = pave & (XX >= 150) & (XX < 290) & (((YY >= 4) & (YY < 44)) | ((YY >= 284) & (YY < 316)))   # the dropped kerb's bumps
    img = np.where(tact[..., None], C('#d8b84a') + 0 * img, img)
    img = kerb(img, pave, seed)
    dots = tact & (((XX - 150) % 8 < 4) & ((YY % 8) < 4)); img = darken(img, dots, 0.8)
    img = paint(img, (YY >= 56) & (YY < 61) & ((XX < 140) | (XX >= 300)), '#f0efe8', seed)
    img = paint(img, (YY >= 270) & (YY < 275) & ((XX < 140) | (XX >= 300)), '#f0efe8', seed + 2)
    img = paint(img, dashes(161, 167, -40, 110, 96, 64) | dashes(161, 167, 330, W + 40, 96, 64), '#f0efe8', seed + 4)
    zebra = (XX >= 160) & (XX < 280) & (YY >= 52) & (YY < 278) & (((YY - 52) % 46) < 26)
    img = paint(img, zebra, '#f4f3ec', seed + 6, 0.95)
    img = paint(img, (XX >= 128) & (XX < 135) & (YY >= 164) & (YY < 270), '#f0efe8', seed + 8)        # give-way lines
    img = paint(img, (XX >= 305) & (XX < 312) & (YY >= 60) & (YY < 160), '#f0efe8', seed + 9)
    return img

def junction(seed=3):
    road = ((YY >= 96) & (YY < 300)) | ((XX >= 112) & (XX < 296) & (YY < 300))
    pave = round_corners(~road, 30)
    img = np.where(pave[..., None], tex('concrete_pavers'), tex('asphalt_road'))
    img = kerb(img, pave, seed)
    img = paint(img, dashes(195, 201, -40, 100, 96, 64) | dashes(195, 201, 310, W + 40, 96, 64), '#f0efe8', seed)
    img = paint(img, dashes(-40, 70, 201, 207, 64, 40, horizontal=False), '#f0efe8', seed + 2)
    img = paint(img, (YY >= 76) & (YY < 84) & (XX >= 112) & (XX < 201), '#f0efe8', seed + 4)            # the stop line
    img = paint(img, (YY >= 52) & (YY < 70) & (XX >= 140) & (XX < 180) & ~((YY >= 58) & (YY < 64) & (XX >= 150) & (XX < 170)), '#f0efe8', seed + 5, 0.0)
    ov = overlay(img); d = ImageDraw.Draw(ov)
    d.polygon([(160, 30), (150, 50), (156, 50), (156, 62), (164, 62), (164, 50), (170, 50)], fill=(240, 239, 232, 220))   # an arrow
    manhole(d, 250, 230); grate(d, 20, 284 - 22)
    return paste(img, ov)

def cobbled_lane(seed=4):
    pave_top, pave_bot = YY < 40, YY >= 284
    img = np.where(pave_top[..., None], tex('brick_running_bond'), np.where(pave_bot[..., None], tex('brick_herringbone'), tex('cobblestone')))
    gut = (YY >= 256) & (YY < 276)
    gs = tex('flagstone') * 0.82
    img = np.where(gut[..., None], gs, img); img = darken(img, gut & ((XX % 44) < 2), 0.6)
    img = darken(img, gut & (YY >= 264) & (YY < 270), 0.78)
    trickle = gut & (YY >= 265) & (YY < 269) & (noise(seed + 3, 1.2) > 0.45)
    img = mix(img, C('#8ab0c8') + 0 * img, trickle * 0.5)
    img = kerb(img, pave_top | pave_bot, seed)
    ov = overlay(img); d = ImageDraw.Draw(ov); grate(d, 200, 258, 40, 16)
    return paste(img, ov)

# ---- paths with soft edges
def soft_path(base, path_tex, seed, pts, hw=40, wob=12, worn=None, edge_tufts=True, pebbles=True):
    dl = line_dist(pts); n = noise(seed + 7, 1.8)
    edge = hw + wob * (n - 0.5) * 2
    inside = clip01((edge - dl) / 6)                        # a soft edge, never a straight line
    grassy = clip01((noise(seed + 8, 0.8) - 0.55) / 0.15) * clip01((dl - (edge - 14)) / 8)
    img = mix(base, path_tex, inside * (1 - grassy))
    if worn is not None: img = img * (1 + worn * clip01(1 - dl / (hw * 0.45)))[..., None]
    if edge_tufts:
        r = np.random.default_rng(seed); spots = []
        for x, y in pts[::6]:
            for s in (-1, 1):
                a = r.uniform(0, 6.28); spots.append((x + math.cos(a) * (hw - 4) * s, y + math.sin(a) * (hw - 4) * s))
        img = tufts(img, spots, seed)
    if pebbles:
        r = np.random.default_rng(seed + 1); ps = []
        for x, y in pts[::5]:
            ps.append((x + r.uniform(-hw * 0.7, hw * 0.7), y + r.uniform(-hw * 0.5, hw * 0.5), r.uniform(2, 4.5), r.uniform(1.6, 3.5)))
        img = rocks(img, ps, seed, '#9a9288', foam_ring=False, outline=0.7)
    return img, dl

def dirt_path(seed=5):
    pts = curve((-20, 60), (180, 40), (160, 300), (400, 270))
    img, _ = soft_path(tex('lawn'), tex('dirt_path'), seed, pts, worn=0.06)
    return img

def desert_track(seed=6):
    pts = curve((-20, 250), (120, 300), (260, 60), (404, 90))
    packed = (tex('dirt_path') * np.array([1.0, 0.9, 0.74]) * 0.7 + tex('desert_sand') * 0.3) * 0.9
    img, dl = soft_path(tex('desert_sand'), packed, seed, pts, hw=40, edge_tufts=False)
    img = darken(img, (np.abs(dl - 15) < 4), 0.86)                     # two worn ruts where carts and feet go
    drift = clip01((noise(seed + 9, 2.4) - 0.62) / 0.12) * (dl < 46)
    img = mix(img, tex('desert_sand'), drift * 0.7)
    ov = overlay(img); d = ImageDraw.Draw(ov); r = np.random.default_rng(seed)
    for x, y in pts[6::10]:
        d.ellipse([x - 3 + r.uniform(-4, 4), y - 4, x + 3 + r.uniform(-4, 4), y + 4], fill=(120, 84, 50, 90))
    return paste(img, ov)

def snow_path(seed=7):
    pts = curve((40, -20), (60, 140), (300, 160), (330, 340))
    trod = tex('snow') * np.array([0.86, 0.9, 0.96])
    img, dl = soft_path(tex('snow'), trod, seed, pts, hw=34, wob=8, edge_tufts=False, pebbles=False)
    img = darken(img, (dl > 22) & (dl < 34), 0.92)
    img = img * np.where(((dl >= 34) & (dl < 42))[..., None], 1.05, 1.0)
    ov = overlay(img); d = ImageDraw.Draw(ov)
    for i, (x, y) in enumerate(pts[4::5]):
        s = 6 if i % 2 else -6; d.ellipse([x + s - 4, y - 6, x + s + 4, y + 6], fill=(150, 170, 196, 120))
    return paste(img, ov)

def slabs(img, pts, seed, stone):
    m = np.zeros((H, W), bool); nz = noise(seed + 20, 1.6)
    for cx, cy, rx, ry in pts: m |= ((XX - cx) / rx) ** 2 + ((YY - cy) / ry) ** 2 < 1 + 0.3 * (nz - 0.5)
    img = darken(img, shift(m, 3, 4) & ~m, 0.68)
    img = np.where(m[..., None], stone, img)
    img = img * np.where((m & ~shift(m, 2, 2))[..., None], 1.22, 1.0)
    return darken(img, m & ~shift(m, -2, -2), 0.68)

def stepping_stones(seed=8):
    pts = curve((40, -10), (40, 200), (320, 120), (340, 330), 9)
    r = np.random.default_rng(seed)
    img = slabs(tex('lawn'), [(x + r.uniform(-6, 6), y, r.uniform(20, 26), r.uniform(14, 19)) for x, y in pts], seed, tex('flagstone') * 1.08)
    return tufts(img, [(x + r.uniform(-30, 30), y + r.uniform(-20, 20)) for x, y in pts for _ in range(2)], seed)

# ---- bridges
def banks_and_water(seed, top=64, bottom=264):
    wm = (YY > top + 10 * np.sin(XX / 50.0)) & (YY < bottom + 8 * np.cos(XX / 40.0))
    dw = ndimage.distance_transform_edt(wm); dl = ndimage.distance_transform_edt(~wm)
    img = np.where(wm[..., None], water(dw, '#6aa8b0', '#1e4f72', 90, seed, bottom=tex('mud')), tex('lawn'))
    n = noise(seed + 9, 1.6); lip = (~wm) & (dl < 5 + 5 * n)
    img = np.where(lip[..., None], tex('soil') * 0.7, img)
    return darken(img, wm & (dw < 6), 0.75), wm

def wooden_bridge(seed=9):
    img, wm = banks_and_water(seed)
    bx0, bx1 = 148, 252; deck = (XX >= bx0) & (XX < bx1) & (YY >= 40) & (YY < 290)
    img = darken(img, shift(deck, 10, 12) & ~deck & wm, 0.55)
    planks = tex('wooden_deck')
    img = np.where(deck[..., None], planks * (0.94 + 0.1 * ((YY // 14) % 2))[..., None], img)
    img = darken(img, deck & ((YY % 14) < 2), 0.55)
    ov = overlay(img); d = ImageDraw.Draw(ov)
    for x in (bx0, bx1 - 9):
        d.rectangle([x, 36, x + 9, 294], fill='#6a4a2c', outline='#3a2818'); d.line([x + 2, 36, x + 2, 294], fill='#a8805a', width=2)
        for y in range(44, 294, 50): d.rectangle([x - 2, y, x + 11, y + 11], fill='#5a3e24', outline='#2a1c10'); d.rectangle([x, y + 1, x + 9, y + 4], fill='#8a6a44')
    return paste(img, ov)

def stone_bridge(seed=10):
    img, wm = banks_and_water(seed + 1)
    bx0, bx1 = 140, 260; deck = (XX >= bx0) & (XX < bx1) & (YY >= 30) & (YY < 300)
    img = darken(img, shift(deck, 12, 14) & ~deck & wm, 0.5)
    img = np.where(deck[..., None], tex('cobblestone'), img)
    ov = overlay(img); d = ImageDraw.Draw(ov); r = np.random.default_rng(seed)
    for x in (bx0, bx1 - 14):   # the parapets: dressed stone blocks with a light top
        for y in range(30, 300, 30):
            t = int(r.integers(150, 176)); d.rectangle([x, y, x + 13, y + 29], fill=(t, t - 6, t - 14), outline=(96, 90, 82))
            d.line([x + 1, y + 1, x + 12, y + 1], fill=(210, 204, 194))
        d.line([x + 13, 30, x + 13, 300], fill=(70, 66, 60), width=2)
    for y in (30, 288):   # the abutments at each bank
        d.rectangle([bx0 - 10, y - 4, bx0 + 6, y + 14], fill='#8a8278', outline='#5a544c'); d.rectangle([bx1 - 6, y - 4, bx1 + 10, y + 14], fill='#8a8278', outline='#5a544c')
    return paste(img, ov)

def rope_bridge(seed=11):
    sky = mix(C('#7ab8e8') + 0 * XX[..., None], C('#d4ecfa') + 0 * XX[..., None], YY / H)
    ov = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(ov); r = np.random.default_rng(seed)
    for k in range(9):
        x, y, s = r.uniform(0, W), r.uniform(80, 280), r.uniform(30, 60); d.ellipse([x - s, y - s * 0.4, x + s, y + s * 0.4], fill=(255, 255, 255, 150))
    img = paste(sky, ov.filter(ImageFilter.GaussianBlur(8)))
    top = YY < 58 + 6 * np.sin(XX / 30.0); bot = YY > 268 + 5 * np.cos(XX / 26.0)
    face = (~top) & shift(top, 34, 0)
    cliff = tex('cave_floor') * (0.9 - 0.4 * clip01((YY - 58) / 40))[..., None]
    img = np.where(top[..., None], tex('meadow'), np.where(face[..., None], cliff, img))
    img = np.where(bot[..., None], tex('meadow'), img)
    img = img * np.where((bot & ~shift(bot, 3, 0))[..., None], 1.2, 1.0)
    ov = overlay(img); d = ImageDraw.Draw(ov)
    x0, x1 = 168, 232
    for y in range(50, 280, 13):
        j = r.uniform(-2, 2); d.rectangle([x0 + j, y, x1 + j, y + 9], fill='#9a7a52', outline='#4a3420'); d.line([x0 + j, y + 1, x1 + j, y + 1], fill='#c8a878')
    for x in (x0 - 6, x1 + 6):
        d.line([(x + 2 * math.sin(y / 20.0), y) for y in range(40, 290, 6)], fill='#d8c8a0', width=3)
        for y in range(56, 280, 26): d.line([x, y, x + (6 if x < 200 else -6), y + 4], fill='#c8b890', width=1)
    for x, y in ((x0 - 12, 34), (x1 + 2, 34), (x0 - 12, 270), (x1 + 2, 270)):
        d.rectangle([x, y, x + 10, y + 18], fill='#6a4a2c', outline='#2a1c10'); d.rectangle([x, y, x + 10, y + 4], fill='#9a7a52')
    return paste(img, ov)

# ---- steps, ledges, walks
def stone_steps(seed=12):
    n = noise(seed + 9, 1.6)
    img = tex('meadow') * (0.86 + 0.18 * (1 - YY / H) + 0.06 * (n - 0.5))[..., None]
    sx0, sx1 = 128, 256
    stairs = (XX >= sx0) & (XX < sx1) & (YY >= 24) & (YY < 304)
    n2 = noise(seed + 11, 1.2)[..., None]
    step = (YY - 24) % 28
    tread = step < 19
    stone = C('#b8b2a6') * (0.92 + 0.14 * n2)
    img = np.where(stairs[..., None], np.where(tread[..., None], stone * (1.08 - 0.012 * step[..., None]), stone * 0.58), img)
    img = img * np.where((stairs & (step <= 1))[..., None], 1.18, 1.0)                    # the worn front edge of each tread
    img = darken(img, stairs & (step == 19), 0.45)
    img = darken(img, stairs & tread & (((XX - sx0 + 32 * ((YY - 24) // 28 % 2)) % 64) < 2), 0.72)   # joints between the slabs
    for x0 in (sx0 - 12, sx1):   # the cheek walls each side
        wall = (XX >= x0) & (XX < x0 + 12) & (YY >= 16) & (YY < 308)
        img = np.where(wall[..., None], tex('flagstone') * 0.85, img)
        img = img * np.where((wall & (XX == x0 + 1))[..., None], 1.3, 1.0)
        img = darken(img, wall & (XX == x0 + 11), 0.55)
    return tufts(img, [(sx0 - 18, y) for y in range(40, 300, 50)] + [(sx1 + 18, y) for y in range(60, 300, 50)], seed)

def cave_ledge(seed=13):
    n = noise(seed + 9, 1.4)
    edge = 176 + 10 * np.sin(XX / 37.0) + 8 * (n[0:1, :] - 0.5)
    upper = YY < edge; face = (~upper) & (YY < edge + 36)
    lower = tex('cave_floor') * 0.55
    seams = clip01(1 - np.abs(noise(seed + 10, 2.6) - 0.5) / 0.025) * (YY > edge + 36)
    lower = mix(lower, C('#ff7a2a') + 0 * lower, seams * 0.7)
    rockface = tex('cave_floor') * (0.62 - 0.4 * clip01((YY - edge) / 36))[..., None]
    img = np.where(upper[..., None], tex('cave_floor'), np.where(face[..., None], rockface, lower))
    img = img * np.where((upper & ~shift(upper, 3, 0))[..., None], 1.25, 1.0)
    ov = overlay(img); d = ImageDraw.Draw(ov)
    lx = 250
    for x in (lx, lx + 30): d.rectangle([x, edge[0, lx] - 30, x + 5, edge[0, lx] + 64], fill='#7a5a36', outline='#3a2814')
    for y in range(int(edge[0, lx] - 24), int(edge[0, lx] + 62), 12): d.rectangle([lx + 5, y, lx + 30, y + 3], fill='#9a7a4a')
    glow = Image.new('RGBA', (W, H), (0, 0, 0, 0)); g = ImageDraw.Draw(glow)
    g.ellipse([200, -140, 520, 120], fill=(255, 236, 190, 120)); glow = glow.filter(ImageFilter.GaussianBlur(30))
    ov.alpha_composite(glow)
    return paste(img, ov)

def marsh_plank_walk(seed=14):
    base = tex('marsh'); wm = (noise(seed + 2, 2.6) > 0.56)
    dw = ndimage.distance_transform_edt(wm)
    img = np.where(wm[..., None], water(dw, '#5e7a62', '#1a2e2c', 40, seed, bottom=tex('mud'), rip=0.25), base)
    pts = curve((180, -20), (60, 120), (320, 200), (220, 340))
    dl = line_dist(pts); walk = dl < 26
    img = darken(img, shift(walk, 8, 10) & ~walk, 0.6)
    ang = np.zeros((H, W))
    img = np.where(walk[..., None], tex('wooden_deck') * 0.95, img)
    img = darken(img, walk & ((YY % 15) < 2), 0.55)
    ov = overlay(img); d = ImageDraw.Draw(ov)
    for i, (x, y) in enumerate(pts[::12]):
        for s in (-1, 1): d.ellipse([x + s * 26 - 5, y - 4, x + s * 26 + 5, y + 6], fill='#4a3420', outline='#1e140a')
    img = paste(img, ov)
    edge = [(x, y) for x, y in zip(*np.where(wm & (dw < 2))[::-1])][::260]
    return reeds(img, [(x, y) for x, y in edge if line_dist_ok(dl, x, y)][:14], seed)

def line_dist_ok(dl, x, y): return dl[int(y), int(x)] > 40

DESIGNS = [('Two-Lane Road', two_lane_road, (20, 90)), ('Pedestrian Crossing', crossing, (180, 96)), ('Road Junction', junction, (16, 230)),
           ('Cobbled Lane With Gutter', cobbled_lane, (30, 120)), ('Dirt Path', dirt_path, (120, 70)),
           ('Desert Track', desert_track, (150, 120)), ('Snow Path', snow_path, (150, 60)), ('Stepping Stones', stepping_stones, (14, 140)),
           ('Wooden Bridge', wooden_bridge, (168, 110)), ('Stone Bridge', stone_bridge, (170, 120)), ('Rope Bridge', rope_bridge, (168, 130)),
           ('Stone Steps', stone_steps, (160, 120)), ('Cave Ledge And Ladder', cave_ledge, (60, 60)), ('Marsh Plank Walk', marsh_plank_walk, (150, 20))]

if __name__ == '__main__':
    WT.FL = pathlib.Path(sys.argv[1]); out = pathlib.Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True); sheet_path = sys.argv[3]
    people = pathlib.Path(__file__).resolve().parents[2] / 'static' / 'wild-people'
    ash = Image.open(people / 'ash.png').convert('RGBA').crop((0, 0, 64, 80))
    cols, pad, lab = 5, 14, 26
    rows = (len(DESIGNS) + cols - 1) // cols
    sheet = Image.new('RGB', (cols * (W + pad) + pad, rows * (H + pad + lab) + pad), (232, 236, 240)); dr = ImageDraw.Draw(sheet)
    try: font = ImageFont.truetype('arialbd.ttf', 16)
    except Exception: font = ImageFont.load_default()
    for i, (name, f, at) in enumerate(DESIGNS):
        im = Image.fromarray(np.clip(f(), 0, 255).astype(np.uint8)); im.save(out / (name.lower().replace(' ', '_') + '.png'))
        pic = im.convert('RGBA'); pic.alpha_composite(ash, at)
        cx, cy = pad + (i % cols) * (W + pad), pad + (i // cols) * (H + pad + lab)
        sheet.paste(pic.convert('RGB'), (cx, cy)); dr.text((cx + 2, cy + H + 4), name, fill=(30, 30, 40), font=font)
        print('ok', name)
    sheet.save(sheet_path)
