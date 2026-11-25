# Set 9, walls and cliffs (the owner, 25 Nov 2026: "Approved all. Next"). Every wall and cliff the map has today, seen
# from above at true scale (64 px a square) the way the map shows them: the top of the high ground, the face dropping
# to the ground below (only faces looking south show, as on the map), a corner where the cliff turns, the cast shadow
# and what gathers at the foot. Region 1 mountain rock and cave walls; Region 2 basalt columns and volcanic rock;
# Region 4 snowy rock, glacier ice and ice-cave walls; Region 7 red sandstone; Region 8 white stone peaks and the edge
# of a floating island; Team Rocket's keep. House walls belong to the buildings set.
#   python walls.py <floors dir> <out dir> <sheet.png>
import sys, math, pathlib
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
from scipy import ndimage
sys.path.insert(0, str(pathlib.Path(__file__).parent))
import water as WT
from water import W, H, YY, XX, noise, C, mix, clip01, darken, rocks, overlay, paste, tufts
from roads import shift
from floors import fbm

def tex(k): return WT.tex(k)
def bands(seed, sy=8, sx=1, beta=2.2):
    """Noise stretched sideways (layers) or upwards (streaks)."""
    small = fbm(512, beta, seed)[:H // sy + 2, :W // sx + 2]
    return ndimage.zoom(small, (sy, sx), order=1)[:H, :W]

def layout(seed, top=104, right=300, fh=112, wob=10):
    """The high ground (top left, turning down at the right), its face and the ground below."""
    n = fbm(512, 2.8, seed)[3, :]
    edge = top + wob * np.sin(XX[0] / 47.0 + seed) + 14 * (n[:W] - n[:W].mean())
    redge = right + 8 * np.sin(YY[:, 0] / 23.0 + seed)
    P = (YY < edge[None, :]) & (XX < redge[:, None])
    fhx = fh + 10 * np.sin(XX[0] / 31.0 + 2 * seed)
    F = np.zeros_like(P)
    for k in range(1, int(fhx.max()) + 1): F |= shift(P, k, 0) & (k <= fhx)[None, :]
    F &= ~P
    t = clip01((YY - edge[None, :]) / fhx[None, :])
    G = ~(P | F)
    return P, F, G, t, edge, fhx

def finish(img, P, F, G, t, seed, lip='#ffffff', lip_a=0.3, scree=None, overhang=None):
    """Light along the top edge, the face darker toward its foot, the cast shadow, scree at the foot."""
    img = img * np.where(F[..., None], (1.08 - 0.5 * t)[..., None], 1.0)
    rim = P & ~shift(P, -3, 0)                                   # the brink, catching the light
    img = mix(img, C(lip) + 0 * img, rim * lip_a)
    foot = G & shift(F, 6, 0); img = darken(img, foot, 0.62)
    cast = G & shift(P | F, 8, 7) & ~foot; img = darken(img, cast, 0.84)
    east = P & ~shift(P, 0, -2); img = darken(img, east, 0.62)                    # the high ground's east edge, away from the light
    west = P & ~shift(P, 0, 2); img = img * np.where(west[..., None], 1.15, 1.0)
    if overhang is not None:
        r = np.random.default_rng(seed); ov = overlay(img); d = ImageDraw.Draw(ov)
        ys = np.argmax(F, axis=0)
        for x in range(4, W, 7):
            if not F[:, x].any(): continue
            y0 = ys[x]
            for k in range(r.integers(1, 4)):
                ln = r.uniform(4, 14); xx = x + r.uniform(-3, 3)
                d.line([xx, y0 - 2, xx + r.uniform(-2, 2), y0 + ln], fill=overhang[r.integers(len(overhang))], width=2)
        img = paste(img, ov)
    if scree is not None:
        r = np.random.default_rng(seed + 1); pts = []
        base = np.where(F.any(axis=0), H - 1 - np.argmax(F[::-1], axis=0), -1)
        for x in range(6, W, 13):
            if base[x] < 0: continue
            for k in range(r.integers(1, 3)):
                pts.append((x + r.uniform(-6, 6), base[x] + r.uniform(2, 14), r.uniform(3, 8), r.uniform(2.5, 6)))
        img = rocks(img, pts, seed, scree, foam_ring=False, outline=0.65)
    return img

def rockface(seed, base, layers=0.35, streak=0.25, crack='#2a241e', cracks=0.9):
    L1 = bands(seed, 7, 1); S1 = bands(seed + 1, 1, 5)
    nz = WT.noise(seed + 2, 1.4)
    col = C(base) * (0.8 + layers * (L1[..., None] - 0.5) + streak * (S1[..., None] - 0.5) + 0.18 * (nz[..., None] - 0.5))
    cr = clip01(1 - np.abs(bands(seed + 3, 1, 3, 2.6) - 0.5) / 0.012) * (WT.noise(seed + 4, 1.2) > 0.45)
    hz = clip01(1 - np.abs(L1 - 0.5) / 0.01) * (nz > 0.5)
    return mix(col, C(crack) + 0 * col, clip01(cr + hz * 0.7) * cracks)

# ---- the designs
def grassy_cliff(seed=1):
    P, F, G, t, *_ = layout(seed)
    img = np.where(P[..., None], tex('meadow'), np.where(F[..., None], rockface(seed, '#8a7e6e'), tex('lawn')))
    moss = F & (bands(seed + 9, 1, 4) > 0.62) & (t < 0.6); img = mix(img, C('#5f7a3a') + 0 * img, moss * 0.55)
    img = finish(img, P, F, G, t, seed, scree='#8e867a', overhang=('#4f8a3a', '#5f9a44', '#3f7a2e'))
    r = np.random.default_rng(seed); ov = overlay(img); d = ImageDraw.Draw(ov)
    for x in (60, 170, 240):   # vines hanging down the face
        y = 110; pts = [(x + 3 * math.sin(k / 3.0), y + k * 6) for k in range(12)]
        d.line(pts, fill='#3f7a2e', width=2)
        for px, py in pts[::2]: d.ellipse([px - 3, py - 2, px + 3, py + 2], fill='#5f9a44')
    return paste(img, ov)

def mountain_rock(seed=2):
    P, F, G, t, *_ = layout(seed, top=96, fh=120)
    top = tex('dirt_path') * 0.6 + tex('cave_floor') * 0.4
    img = np.where(P[..., None], top, np.where(F[..., None], rockface(seed, '#7a756e', 0.45, 0.35), tex('meadow')))
    img = finish(img, P, F, G, t, seed, scree='#8a847a')
    r = np.random.default_rng(seed)
    pts = [(r.uniform(10, 280), r.uniform(10, 80), r.uniform(10, 22), r.uniform(8, 16)) for _ in range(9)]
    return rocks(img, pts, seed + 3, '#8a847c', foam_ring=False)

def snowy_cliff(seed=3):
    P, F, G, t, edge, fhx = layout(seed)
    img = np.where(P[..., None], tex('snow'), np.where(F[..., None], rockface(seed, '#6a7484', 0.35, 0.3, '#2a3240'), tex('snow')))
    img = finish(img, P, F, G, t, seed, lip_a=0.5)
    corn = F & (YY < edge[None, :] + 10 + 5 * np.sin(XX / 9.0))   # the cornice of snow over the brink
    img = np.where(corn[..., None], tex('snow') * 1.02, img)
    img = darken(img, F & shift(corn, 2, 0) & ~corn, 0.75)
    ledge = F & (np.abs(t - 0.55) < 0.018) & (bands(seed + 5, 1, 6) > 0.55); img = mix(img, C('#e8f0f8') + 0 * img, ledge * 0.7)
    foot = G & ~shift(G, -14, 0); img = mix(img, C('#e8f0f8') + 0 * img, foot * 0.4)
    ov = overlay(img); d = ImageDraw.Draw(ov); r = np.random.default_rng(seed)
    for x in range(10, 300, 17):
        y0 = edge[min(x, W - 1)] + 10; ln = r.uniform(8, 22)
        d.polygon([(x - 2.5, y0), (x + 2.5, y0), (x, y0 + ln)], fill=(220, 240, 252, 230), outline=(160, 190, 210, 255))
    return paste(img, ov)

def glacier_cliff(seed=4):
    P, F, G, t, edge, fhx = layout(seed, fh=124)
    S1 = bands(seed + 1, 1, 9); S2 = bands(seed + 2, 1, 4, 2.6)
    ice = mix(C('#d8f0fa') + 0 * S1[..., None], C('#4a98c4') + 0 * S1[..., None], clip01(t * 0.85 + 0.6 * (S1 - 0.5)))
    streak = clip01(1 - np.abs(S1 - 0.62) / 0.03); ice = mix(ice, C('#f4fcff') + 0 * ice, streak * 0.7)      # seracs catching the light
    crack = clip01(1 - np.abs(S2 - 0.5) / 0.012) * (t > 0.1); ice = mix(ice, C('#1e5a84') + 0 * ice, crack * 0.8)
    img = np.where(P[..., None], tex('snow'), np.where(F[..., None], ice, tex('ice')))
    img = finish(img, P, F, G, t, seed, lip_a=0.6)
    return img

def basalt_columns(seed=5):
    P, F, G, t, edge, fhx = layout(seed, fh=116)
    r = np.random.default_rng(seed); colid = np.zeros(W, int); xs = [0]
    while xs[-1] < W: xs.append(xs[-1] + int(r.integers(12, 24)))
    tones = r.uniform(0.85, 1.15, len(xs)); offs = r.integers(0, 14, len(xs))
    for i in range(len(xs) - 1): colid[xs[i]:xs[i + 1]] = i
    cid = colid[None, :] + 0 * YY; left = np.isin(XX, xs[:-1]) | np.isin(XX - 1, xs[:-1]); right = np.isin(XX + 1, xs[1:])
    base = C('#3e383c') * tones[cid][..., None]
    face = base * (0.92 + 0.12 * WT.noise(seed + 3, 1.3)[..., None])
    face = np.where(left[..., None], face * 1.55, face); face = np.where(right[..., None], face * 0.5, face)
    joints = ((YY + offs[cid]) % 34) < 2; face = darken(face, joints, 0.6)
    seam = (cid % 7 == 3) & (WT.noise(seed + 5, 2.0) > 0.55); face = mix(face, C('#ff7a2a') + 0 * face, seam * (XX % 24 == 0) * 0.0)
    img = np.where(P[..., None], tex('volcanic_ash') * 0.35 + tex('basalt_flagstones') * 0.65, np.where(F[..., None], face, tex('volcanic_ash')))
    img = finish(img, P, F, G, t, seed, scree='#3a3436', lip='#c8b8b0', lip_a=0.35)
    ov = overlay(img); d = ImageDraw.Draw(ov)
    for x, y in ((90, 170), (212, 150)): d.line([x, y, x + 2, y + 22], fill='#ff8a2a', width=2); d.ellipse([x - 5, y + 4, x + 7, y + 20], fill=(255, 120, 40, 30))
    return paste(img, ov)

def volcanic_rock(seed=6):
    P, F, G, t, *_ = layout(seed, fh=120)
    face = rockface(seed, '#4a4044', 0.5, 0.2, '#16110f')
    glow = clip01(1 - np.abs(bands(seed + 7, 6, 1) - 0.5) / 0.01) * (WT.noise(seed + 8, 1.4) > 0.6)
    face = mix(face, C('#ff7a2a') + 0 * face, glow * 0.85)
    img = np.where(P[..., None], tex('volcanic_ash'), np.where(F[..., None], face, tex('volcanic_ash')))
    return finish(img, P, F, G, t, seed, scree='#3a3234', lip='#a89890', lip_a=0.3)

def red_sandstone(seed=7):
    P, F, G, t, edge, fhx = layout(seed, fh=128)
    wav = bands(seed + 1, 1, 12) * 30
    yy = YY + wav
    pal = [C(c)[0, 0] for c in ('#c8643a', '#d8804a', '#b8562e', '#e0a060', '#a84a28', '#d07040')]
    idx = ((yy // 13).astype(int)) % len(pal)
    face = np.array(pal)[idx] * (0.9 + 0.2 * WT.noise(seed + 2, 1.3)[..., None])
    groove = clip01(1 - np.abs(((yy % 13) / 13) - 0.04) / 0.04); face = darken(face, groove > 0.5, 0.82)
    img = np.where(P[..., None], tex('desert_sand') * np.array([1.0, 0.86, 0.74]), np.where(F[..., None], face, tex('desert_sand')))
    img = finish(img, P, F, G, t, seed, scree='#b8643a', lip='#f4d8a8', lip_a=0.4)
    drift = G & ~shift(G, -10, 0); return mix(img, tex('desert_sand'), drift * 0.5)

def white_peak(seed=8):
    P, F, G, t, *_ = layout(seed, fh=118)
    face = rockface(seed, '#d8dae4', 0.25, 0.3, '#9a96b0', 0.6)
    face = face * (1 - 0.18 * t[..., None]) + C('#8a80b8') * 0.12 * t[..., None]
    vein = clip01(1 - np.abs(bands(seed + 5, 2, 2, 2.4) - 0.5) / 0.01) * (WT.noise(seed + 6, 1.2) > 0.5)
    face = mix(face, C('#8ae8f0') + 0 * face, vein * 0.8)
    img = np.where(P[..., None], tex('meadow') * np.array([0.95, 1.04, 1.02]) * 1.08, np.where(F[..., None], face, tex('meadow') * np.array([0.92, 1.0, 1.0])))
    return finish(img, P, F, G, t, seed, scree='#c8c8d4', lip_a=0.5)

def island_edge(seed=9):
    sky = mix(C('#7ab8e8') + 0 * XX[..., None], C('#d4ecfa') + 0 * XX[..., None], YY / H)
    ov = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(ov); r = np.random.default_rng(seed)
    for k in range(10):
        x, y, s = r.uniform(0, W), r.uniform(120, 320), r.uniform(30, 70); d.ellipse([x - s, y - s * 0.4, x + s, y + s * 0.4], fill=(255, 255, 255, 160))
    img = paste(sky, ov.filter(ImageFilter.GaussianBlur(9)))
    n = fbm(512, 2.8, seed)[3, :W]
    edge = 120 + 12 * np.sin(XX[0] / 40.0) + 16 * (n - n.mean())
    top = YY < edge[None, :]
    depth = 70 + 90 * np.exp(-((XX[0] - 190) / 120.0) ** 2)                         # deepest in the middle, tapering
    und = (~top) & (YY < edge[None, :] + depth[None, :] * (0.55 + 0.45 * np.cos(np.clip((XX - 190) / 230.0, -1.5, 1.5) * 1.0)))
    t = clip01((YY - edge[None, :]) / depth[None, :])
    earth = mix(tex('soil') * 0.9, rockface(seed, '#7a6e62', 0.4, 0.3), clip01(t * 1.8))
    earth = earth * (1.05 - 0.55 * t)[..., None]
    img = np.where(top[..., None], tex('meadow'), np.where(und[..., None], earth, img))
    img = img * np.where((top & ~shift(top, -3, 0))[..., None], 1.2, 1.0)
    ov = overlay(img); d = ImageDraw.Draw(ov)
    for x in range(14, W, 19):   # roots hanging from the underside
        y0 = edge[x] + 6; ln = r.uniform(20, 60)
        d.line([(x + 4 * math.sin(k / 2.0), y0 + k * ln / 8) for k in range(9)], fill='#5a4030', width=2)
    for k in range(3):
        x = r.uniform(80, 300); d.line([x, edge[int(x)] + 2, x, H], fill=(230, 245, 255, 70), width=3)   # a trickle of water falling
    return paste(img, ov)

def cave_wall(seed=10):
    P, F, G, t, *_ = layout(seed, fh=112)
    face = rockface(seed, '#5a4e46', 0.55, 0.3, '#1a1410')
    blocky = (bands(seed + 6, 5, 9) * 6).astype(int) / 6.0
    face = face * (0.85 + 0.3 * blocky[..., None])
    damp = F & (bands(seed + 7, 1, 4) > 0.66); face = darken(face, damp, 0.8)
    top = tex('cave_floor') * 0.45
    img = np.where(P[..., None], top, np.where(F[..., None], face, tex('cave_floor')))
    img = finish(img, P, F, G, t, seed, scree='#5a5048', lip='#c8b8a0', lip_a=0.25)
    glow = Image.new('RGBA', (W, H), (0, 0, 0, 0)); g = ImageDraw.Draw(glow); g.ellipse([60, 150, 360, 380], fill=(255, 230, 190, 40))
    return paste(img, glow.filter(ImageFilter.GaussianBlur(30)))

def ice_cave_wall(seed=11):
    P, F, G, t, *_ = layout(seed, fh=112)
    face = rockface(seed, '#3a5a78', 0.5, 0.35, '#0e1a28', 0.7)
    shine = clip01(1 - np.abs(bands(seed + 4, 1, 6) - 0.5) / 0.03) * 0.5; face = mix(face, C('#bfe8ff') + 0 * face, shine)
    frost = F & (WT.noise(seed + 5, 0.5) > 0.7); face = mix(face, C('#e8f6ff') + 0 * face, frost * 0.5)
    img = np.where(P[..., None], tex('ice') * 0.5, np.where(F[..., None], face, tex('cave_floor') * 0.5 + tex('ice') * 0.35))
    img = finish(img, P, F, G, t, seed, scree='#6a8aa8', lip='#e8f6ff', lip_a=0.4)
    ov = overlay(img); d = ImageDraw.Draw(ov); r = np.random.default_rng(seed)
    ys = np.argmax(F, axis=0)
    for x in range(12, 290, 23):
        y0 = ys[x]; ln = r.uniform(10, 26); d.polygon([(x - 3, y0), (x + 3, y0), (x, y0 + ln)], fill=(210, 236, 252, 220))
    return paste(img, ov)

def castle_wall(seed=12):
    P, F, G, t, edge, fhx = layout(seed, top=100, fh=118, wob=0)
    P = (YY < 100) & (XX < 300); F = (YY >= 100) & (YY < 218) & (XX < 300); G = ~(P | F); t = clip01((YY - 100) / 118)
    r = np.random.default_rng(seed); face = np.zeros((H, W, 3))
    row = (YY - 100) // 26; off = (row % 2) * 26
    bw = 52; bid = (XX + off) // bw + row * 37
    tone = r.uniform(0.85, 1.12, int(bid.max()) + 2)
    face = C('#6a6670') * tone[bid][..., None] * (0.92 + 0.12 * WT.noise(seed + 3, 1.3)[..., None])
    jy = ((YY - 100) % 26) < 2; jx = ((XX + off) % bw) < 2
    face = darken(face, jy | jx, 0.5)
    face = face * np.where(((YY - 100) % 26 == 2)[..., None], 1.25, 1.0)
    top = tex('basalt_flagstones') * 0.8
    img = np.where(P[..., None], top, np.where(F[..., None], face, tex('basalt_flagstones') * 0.62))
    img = finish(img, P, F, G, t, seed, lip='#d0ccd8', lip_a=0.4)
    ov = overlay(img); d = ImageDraw.Draw(ov)
    bx = 140; d.rectangle([bx, 108, bx + 46, 190], fill='#b8202a', outline='#6a0e14'); d.polygon([(bx, 190), (bx + 23, 200), (bx + 46, 190)], fill='#b8202a', outline='#6a0e14')
    d.rectangle([bx - 4, 104, bx + 50, 110], fill='#c8a040')
    try: f = ImageFont.truetype('arialbd.ttf', 30)
    except Exception: f = ImageFont.load_default()
    d.text((bx + 13, 130), 'R', fill='#f4f0e8', font=f)
    for x in (60, 250):   # torches in iron holders, their light on the wall
        d.rectangle([x - 3, 140, x + 3, 160], fill='#2a2a2e'); d.ellipse([x - 6, 126, x + 6, 142], fill='#ffb347'); d.ellipse([x - 3, 130, x + 3, 140], fill='#fff0a0')
    glow = Image.new('RGBA', (W, H), (0, 0, 0, 0)); g = ImageDraw.Draw(glow)
    for x in (60, 250): g.ellipse([x - 50, 90, x + 50, 200], fill=(255, 160, 60, 70))
    ov.alpha_composite(glow.filter(ImageFilter.GaussianBlur(18)))
    return paste(img, ov)

DESIGNS = [('Grassy Cliff', grassy_cliff), ('Mountain Rock', mountain_rock), ('Snowy Cliff', snowy_cliff), ('Glacier Ice Cliff', glacier_cliff),
           ('Basalt Columns', basalt_columns), ('Volcanic Rock', volcanic_rock), ('Red Sandstone Canyon', red_sandstone), ('White Stone Peak', white_peak),
           ('Floating Island Edge', island_edge), ('Cave Wall', cave_wall), ('Ice Cave Wall', ice_cave_wall), ('Castle Wall', castle_wall)]

if __name__ == '__main__':
    WT.FL = pathlib.Path(sys.argv[1]); out = pathlib.Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True); sheet_path = sys.argv[3]
    people = pathlib.Path(__file__).resolve().parents[2] / 'static' / 'wild-people'
    ash = Image.open(people / 'ash.png').convert('RGBA').crop((0, 0, 64, 80))
    cols, pad, lab = 4, 14, 26
    rows = (len(DESIGNS) + cols - 1) // cols
    sheet = Image.new('RGB', (cols * (W + pad) + pad, rows * (H + pad + lab) + pad), (232, 236, 240)); dr = ImageDraw.Draw(sheet)
    try: font = ImageFont.truetype('arialbd.ttf', 16)
    except Exception: font = ImageFont.load_default()
    for i, (name, f) in enumerate(DESIGNS):
        im = Image.fromarray(np.clip(f(), 0, 255).astype(np.uint8)); im.save(out / (name.lower().replace(' ', '_') + '.png'))
        pic = im.convert('RGBA')
        if name == 'Floating Island Edge': pic.alpha_composite(ash, (40, 26))
        else: pic.alpha_composite(ash, (316, 236))
        cx, cy = pad + (i % cols) * (W + pad), pad + (i // cols) * (H + pad + lab)
        sheet.paste(pic.convert('RGB'), (cx, cy)); dr.text((cx + 2, cy + H + 4), name, fill=(30, 30, 40), font=font)
        print('ok', name)
    sheet.save(sheet_path)
