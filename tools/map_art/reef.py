# Set 11, sheet h (the owner, 26 Nov 2026: "Also the shallow sea in region 3 and their corals"): Region 3's shallow reef
# water, where wild Pokémon are met. Clear water over sand: the bottom shows through, light plays on it in a net of
# bright lines (the game moves it), ripples on top, sea grass, shells, starfish and small rocks. A seamless floor
# (reef_water.png, 256 px, four squares a side) for the corals' sheet and the game, and two patches: the lagoon from the
# beach into the reef, and the reef's edge where it drops to deep blue.
#   python reef.py <floors dir> <out dir> <sheet.png>
import sys, math, pathlib
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
from scipy import ndimage
from scipy.spatial import cKDTree
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from floors import fbm, hexrgb

def C(h): return hexrgb(h)[None, None, :]
def clip01(a): return np.clip(a, 0, 1)

def caustics(n, seed, cells=170, width=2.6):
    """The bright net that sunlight makes on a shallow bottom (seamless)."""
    r = np.random.default_rng(seed); pts = r.random((cells, 2)) * n
    yy, xx = np.mgrid[0:n, 0:n].astype(float)
    warp = (fbm(n, 2.4, seed + 1) - 0.5) * 14, (fbm(n, 2.4, seed + 2) - 0.5) * 14
    q = np.stack([(yy + warp[0]) % n, (xx + warp[1]) % n], -1).reshape(-1, 2)
    d, _ = cKDTree(pts, boxsize=n).query(q, k=2)
    edge = clip01(1 - (d[:, 1] - d[:, 0]) / width).reshape(n, n)
    return ndimage.gaussian_filter(edge ** 1.4, 0.9, mode='wrap')

def reef_floor(src, n=256, seed=1, deep=0.0):
    sand = np.asarray(Image.open(src / 'beach_sand.png').convert('RGB'), float)
    sand = np.tile(sand, (n // sand.shape[0] + 1, n // sand.shape[1] + 1, 1))[:n, :n]
    rip = fbm(n, 2.2, seed + 3); bed = sand * (0.85 + 0.3 * (ndimage.uniform_filter1d(rip, 9, 0, mode='wrap')[..., None] - 0.5))   # sand ripples on the bottom
    shallow, deepc = C('#5ee4e4'), C('#1a6aa8')
    water = shallow * (1 - deep) + deepc * deep
    img = bed * (0.5 - 0.35 * deep) + water * (0.5 + 0.35 * deep)
    img = img + caustics(n, seed + 5)[..., None] * (58 * (1 - deep * 0.7))
    surf = clip01(1 - np.abs(((fbm(n, 2.0, seed + 7) * 9) % 1) - 0.5) / 0.04)
    img = img + surf[..., None] * 22
    return np.clip(img, 0, 255)

def overlay_things(img, rng, n_grass=10, n_star=4, n_shell=8, n_rock=10, area=None):
    H, W = img.shape[:2]; im = Image.fromarray(img.astype(np.uint8)).convert('RGBA')
    ov = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(ov)
    ok = (lambda x, y: True) if area is None else area
    def pick():
        for _ in range(60):
            x, y = rng.uniform(10, W - 10), rng.uniform(10, H - 10)
            if ok(x, y): return x, y
        return None
    for _ in range(n_rock):
        p = pick()
        if p: x, y = p; r = rng.uniform(4, 10); d.ellipse([x - r + 2, y - r * .7 + 3, x + r + 2, y + r * .7 + 3], fill=(0, 40, 60, 60)); d.ellipse([x - r, y - r * .7, x + r, y + r * .7], fill=(150, 160, 150, 230)); d.ellipse([x - r * .5, y - r * .6, x + r * .2, y - r * .1], fill=(200, 210, 200, 160))
    for _ in range(n_grass):
        p = pick()
        if p:
            x, y = p
            for k in range(int(rng.integers(8, 14))):
                a = math.radians(rng.uniform(-50, 50)); ln = rng.uniform(10, 22)
                d.line([x, y, x + math.sin(a) * ln * .5 + rng.uniform(-3, 3), y - ln * .5, x + math.sin(a) * ln, y - math.cos(a) * ln], fill=(rng.integers(40, 80), rng.integers(120, 160), 90, 220), width=2, joint='curve')
    for _ in range(n_star):
        p = pick()
        if p:
            x, y = p; r = rng.uniform(7, 11); a0 = rng.uniform(0, 6.3); col = [(232, 110, 60, 240), (240, 160, 60, 240), (200, 80, 120, 240)][int(rng.integers(3))]
            pts = [(x + math.cos(a0 + k * math.pi / 5) * (r if k % 2 == 0 else r * .42), y + math.sin(a0 + k * math.pi / 5) * (r if k % 2 == 0 else r * .42)) for k in range(10)]
            d.polygon([(px + 2, py + 2) for px, py in pts], fill=(0, 40, 60, 60)); d.polygon(pts, fill=col)
    for _ in range(n_shell):
        p = pick()
        if p:
            x, y = p; r = rng.uniform(3, 5); d.pieslice([x - r, y - r, x + r, y + r], 180, 360, fill=(250, 236, 220, 240), outline=(180, 140, 120, 255))
    im.alpha_composite(ov)
    return np.asarray(im.convert('RGB'), float)

W, H = 384, 320
def lagoon(src, seed=11):
    """From the beach into the reef: wet sand, a line of foam, then clear shallow water with the bottom showing."""
    yy, xx = np.mgrid[0:H, 0:W]
    n = fbm(512, 2.8, seed)[5, :W]; shore = 96 + 26 * np.sin(xx[0] / 60.0) + 20 * (n - n.mean())
    wet = yy > shore[None, :]
    dw = ndimage.distance_transform_edt(wet)
    floor = reef_floor(src, 512, seed)[:H, :W]
    beach = np.asarray(Image.open(src / 'beach_sand.png').convert('RGB'), float); beach = np.tile(beach, (2, 2, 1))[:H, :W]
    wsand = np.asarray(Image.open(src / 'wet_sand.png').convert('RGB'), float); wsand = np.tile(wsand, (2, 2, 1))[:H, :W]
    land = beach * (1 - clip01((14 - ndimage.distance_transform_edt(~wet)) / 14)[..., None]) + wsand * clip01((14 - ndimage.distance_transform_edt(~wet)) / 14)[..., None]
    t = clip01(dw / 260)[..., None]
    img = np.where(wet[..., None], floor * (1 - t * 0.35) + C('#2a8ac0') * t * 0.35, land)
    fm = fbm(512, 1.5, seed + 9)[:H, :W]
    for lo, hi, a in ((0.5, 5, 0.85), (16, 19, 0.35)):
        band = wet & (dw >= lo) & (dw <= hi) & (fm > 0.35); img = np.where(band[..., None], img * (1 - a) + 250 * a, img)
    rng = np.random.default_rng(seed)
    return overlay_things(img, rng, area=lambda x, y: wet[int(y), int(x)] and dw[int(y), int(x)] > 30)

def reef_edge(src, seed=21):
    """The reef's edge: shallow water over sand and coral rubble, a drop, then deep blue."""
    yy, xx = np.mgrid[0:H, 0:W]
    n = fbm(512, 2.6, seed)[9, :W]; edge = 200 + 30 * np.sin(xx[0] / 70.0 + 1) + 24 * (n - n.mean())
    deep = yy > edge[None, :]
    dd = ndimage.distance_transform_edt(deep); ds = ndimage.distance_transform_edt(~deep)
    floor = reef_floor(src, 512, seed)[:H, :W]
    deepc = C('#0e3a6a') + 0 * floor
    blue = floor * 0.25 + deepc * 0.75
    t = clip01(dd / 60)[..., None]
    img = np.where(deep[..., None], blue * (1 - t * 0.4) + C('#082a52') * t * 0.4, floor)
    img = img * np.where((~deep & (ds < 14))[..., None], 1 - 0.25 * clip01(1 - ds / 14)[..., None], 1.0)
    rng = np.random.default_rng(seed)
    img = overlay_things(img, rng, n_grass=6, n_star=3, n_shell=6, n_rock=26, area=lambda x, y: not deep[int(y), int(x)])
    sp = fbm(512, 1.2, seed + 4)[:H, :W]
    img = np.where((deep & (sp > 0.82))[..., None], img + 40, img)   # light glinting deep down
    return img

if __name__ == '__main__':
    src = pathlib.Path(sys.argv[1]); out = pathlib.Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True); sheet = sys.argv[3]
    floor = reef_floor(src, 256, 1); Image.fromarray(floor.astype(np.uint8)).save(src / 'reef_water.png')
    rng = np.random.default_rng(3)
    tile = overlay_things(np.tile(floor, (2, 2, 1))[:320, :384], rng)
    patches = [('Shallow Reef Water', tile), ('Lagoon Into The Reef', lagoon(src)), ('Reef Edge', reef_edge(src))]
    ash = Image.open(pathlib.Path(__file__).resolve().parents[2] / 'static' / 'wild-people' / 'ash.png').convert('RGBA').crop((0, 0, 64, 80))
    pad, lab = 14, 26
    sh_ = Image.new('RGB', (3 * (W + pad) + pad, H + pad + lab + pad), (232, 236, 240)); dr = ImageDraw.Draw(sh_)
    try: font = ImageFont.truetype('arialbd.ttf', 16)
    except Exception: font = ImageFont.load_default()
    for i, (name, im) in enumerate(patches):
        pic = Image.fromarray(np.clip(im, 0, 255).astype(np.uint8)).convert('RGBA')
        pic.save(out / (name.lower().replace(' ', '_') + '.png'))
        a = ash.copy()
        if i == 0:   # wading: only the upper part shows, the rest under the water
            a = a.crop((0, 0, 64, 52)); pic.alpha_composite(a, (150, 120))
        else: pic.alpha_composite(ash, (30, 4))
        cx = pad + i * (W + pad); sh_.paste(pic.convert('RGB'), (cx, pad)); dr.text((cx + 2, pad + H + 4), name, fill=(30, 30, 40), font=font)
    sh_.save(sheet); print('ok reef')
