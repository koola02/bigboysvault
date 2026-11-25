# Wild Adventures' floors, realistic and at true scale (the owner, 25 Nov 2026: "Human characters appear so small because
# some floor with tiles or rocks appear way bigger than their natural length ... or just too dark that each division looks
# like a tile. Create a variety of floors texture first: different types of brick floor, mud, soil, grasses, tall
# grasses, sands, all modern and realistic versions of all types of floor we currently have").
#
# Scale: a person on the map is about 20 map pixels tall, so one map square (16 px) is about 1.2 m. Textures are drawn at
# four times the map's size (64 px a square, about 1.9 cm a pixel): a brick 21 x 10 cm is 11 x 5 px, a paving slab 40 cm
# 21 px, a cobble 12 cm 6 px, a plank 14 cm wide 7 px. Every texture tiles seamlessly (made periodic), with natural
# colour variation, soft light from the upper left and no dark grid on the squares.
import math, pathlib
import numpy as np
from PIL import Image
from scipy.spatial import cKDTree

LIGHT = np.array([-0.55, -0.62, 0.56]); LIGHT = LIGHT / np.linalg.norm(LIGHT)

def rng(seed): return np.random.default_rng(seed)

def fbm(n, beta=2.0, seed=0, lo=1.0):
    """Seamless fractal noise in 0..1 (white noise shaped in frequency: periodic by construction)."""
    r = rng(seed); w = r.standard_normal((n, n))
    fx = np.fft.fftfreq(n)[:, None]; fy = np.fft.fftfreq(n)[None, :]
    f = np.sqrt(fx ** 2 + fy ** 2); f[0, 0] = 1
    spec = np.fft.fft2(w) / (np.maximum(f, lo / n) ** (beta / 2)); spec[0, 0] = 0
    out = np.real(np.fft.ifft2(spec)); out -= out.min(); out /= out.max() + 1e-9
    return out

def shade(h, k=2.2, amb=0.62):
    """Light on a height map (from the upper left)."""
    gy, gx = np.gradient(np.pad(h, 1, mode='wrap'))
    gx, gy = gx[1:-1, 1:-1], gy[1:-1, 1:-1]
    nx, ny, nz = -gx * k, -gy * k, np.ones_like(h)
    l = np.sqrt(nx ** 2 + ny ** 2 + nz ** 2)
    d = (nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]) / l
    return amb + (1 - amb) * np.clip(d / LIGHT[2], 0, 1.4)

def hexrgb(h): h = h.lstrip('#'); return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], float)

def mixc(a, b, t):
    a, b = hexrgb(a) if isinstance(a, str) else a, hexrgb(b) if isinstance(b, str) else b
    t = t[..., None] if isinstance(t, np.ndarray) else t
    return a + (b - a) * t

def save(arr, path):
    Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), 'RGB').save(path)

# ---------------------------------------------------------------- units laid in a pattern (bricks, pavers, slabs, planks)
def stamp(n, rects):
    """Label and distance-to-edge maps for rectangles (x, y, w, h) laid on an n x n periodic plane."""
    lab = -np.ones((n, n), int); dist = np.zeros((n, n))
    for i, (x, y, w, h) in enumerate(rects):
        xs = np.arange(int(math.floor(x)), int(math.ceil(x + w))); ys = np.arange(int(math.floor(y)), int(math.ceil(y + h)))
        X, Y = np.meshgrid(xs, ys)
        d = np.minimum.reduce([X + 0.5 - x, x + w - X - 0.5, Y + 0.5 - y, y + h - Y - 0.5])
        lab[Y % n, X % n] = i; dist[Y % n, X % n] = d
    return lab, dist

def units(n, lab, dist, palette, seed, gap=0.9, bevel=2.2, mortar='#b9b2a6', tint=0.12, grain=0.10, rough=0.35, wear=0.0):
    """Colour and light units: each its own tone from the palette, a soft bevel, a thin mortar or gap (not black)."""
    r = rng(seed); k = max(lab.max() + 1, 1)
    pick = r.integers(0, len(palette), k); var = 1 + r.uniform(-tint, tint, k)
    base = np.array([hexrgb(c) for c in palette])[pick] * var[:, None]
    alb = base[np.clip(lab, 0, None)]
    g = fbm(n, 1.6, seed + 1); g2 = fbm(n, 0.8, seed + 2)
    alb = alb * (1 - grain + grain * 2 * g[..., None]) * (1 - 0.06 + 0.12 * g2[..., None])
    inside = np.clip((dist - gap / 2) / bevel, 0, 1)
    h = (inside ** 0.6) + rough * 0.15 * fbm(n, 1.2, seed + 3)
    if wear: h -= wear * fbm(n, 2.6, seed + 4) * inside
    m = (dist < gap / 2) | (lab < 0)
    mcol = hexrgb(mortar) * (0.92 + 0.16 * fbm(n, 1.0, seed + 5))[..., None]
    out = np.where(m[..., None], mcol, alb) * shade(h)[..., None]
    return out

def running_bond(n=256, L=11, H=5.5, seed=1, palette=('#b5583d', '#a94f37', '#c0654a', '#9e4632', '#b86a4f'), mortar='#c9bfae'):
    rects = []
    rows = int(round(n / H)); H = n / rows; cols = int(round(n / L)); L = n / cols
    for j in range(rows):
        off = (L / 2) * (j % 2)
        for i in range(cols): rects.append((i * L + off, j * H, L, H))
    lab, d = stamp(n, rects)
    return units(n, lab, d, palette, seed, mortar=mortar)

def herringbone(n=240, W=6, seed=2, palette=('#c9b49a', '#bba387', '#d3c0a6', '#b09679', '#c4ad8f'), mortar='#a89c8c'):
    rects = []
    for t in range(-2, n // (4 * W) + 3):
        for j in range(-6, n // W + 6):
            x = j * W + 4 * t * W; y = j * W
            rects.append((x, y, 2 * W, W)); rects.append((x, y + W, W, 2 * W))
    lab, d = stamp(n, rects)
    return units(n, lab, d, palette, seed, mortar=mortar, gap=0.8)

def basket(n=240, W=6, seed=3, palette=('#a3573f', '#b4664c', '#96503a', '#ad5e45'), mortar='#c3b8a6'):
    rects = []; c = 2 * W
    for j in range(n // c):
        for i in range(n // c):
            x, y = i * c, j * c
            if (i + j) % 2: rects += [(x, y, c, W), (x, y + W, c, W)]
            else: rects += [(x, y, W, c), (x + W, y, W, c)]
    lab, d = stamp(n, rects)
    return units(n, lab, d, palette, seed, mortar=mortar)

def pavers(n=256, S=21.33, seed=4, palette=('#b4b0a8', '#a9a59c', '#bdb9b1', '#a19d95'), mortar='#8f8b84'):
    k = int(round(n / S)); S = n / k
    rects = [(i * S, j * S + (S / 2 if i % 2 else 0), S, S) for j in range(k + 1) for i in range(k)]
    lab, d = stamp(n, rects)
    return units(n, lab, d, palette, seed, mortar=mortar, gap=1.0, bevel=1.6, grain=0.14)

def terracotta(n=256, S=16, seed=5, palette=('#c46a43', '#b85f3a', '#cf774f', '#ad5a37'), mortar='#d9cbb5'):
    k = n // S; rects = [(i * S, j * S, S, S) for j in range(k) for i in range(k)]
    lab, d = stamp(n, rects)
    return units(n, lab, d, palette, seed, mortar=mortar, gap=1.4, bevel=1.8, tint=0.08)

def ceramic(n=256, S=16, seed=6, palette=('#e9e6df', '#e3dfd6', '#efece6'), mortar='#cfc9be'):
    k = n // S; rects = [(i * S, j * S, S, S) for j in range(k) for i in range(k)]
    lab, d = stamp(n, rects)
    return units(n, lab, d, palette, seed, mortar=mortar, gap=0.8, bevel=0.9, tint=0.03, grain=0.04, rough=0.05)

def planks(n=256, Wd=7.1, seed=7, palette=('#9c7149', '#a87b51', '#8f663f', '#b0855a', '#96693f'), gapc='#4d3824', grainy=True):
    rows = int(round(n / Wd)); Wd = n / rows; r = rng(seed); rects = []
    for j in range(rows):
        x = r.uniform(0, n);
        while x < n * 2:
            Lp = r.uniform(70, 130); rects.append((x - n, j * Wd, Lp, Wd)); x += Lp
    lab, d = stamp(n, rects)
    out = units(n, lab, d, palette, seed, mortar=gapc, gap=0.7, bevel=1.0, tint=0.10, grain=0.0)
    if grainy:   # long wood grain along the planks
        g = fbm(n, 2.4, seed + 9); yy = np.arange(n)[:, None] + 0 * np.arange(n)[None, :]
        streak = 0.5 + 0.5 * np.sin((yy * 2.1 + g * 9.0) * 1.7)
        out *= (0.9 + 0.12 * streak[..., None])
    return out

def cobble(n=256, cell=6.5, seed=8, palette=('#8e8a84', '#7f7b76', '#99958e', '#86817a', '#a29d95'), joint='#5f5a52'):
    """Rounded cobbles (Voronoi cells, periodic), each domed, dark joints between."""
    r = rng(seed); k = int((n / cell) ** 2)
    pts = r.uniform(0, n, (k, 2))
    t = cKDTree(pts, boxsize=n)
    yy, xx = np.mgrid[0:n, 0:n]; P = np.stack([xx.ravel() + 0.5, yy.ravel() + 0.5], 1)
    d, idx = t.query(P, k=2)
    edge = (d[:, 1] - d[:, 0]).reshape(n, n); lab = idx[:, 0].reshape(n, n)
    dome = np.clip(edge / 3.2, 0, 1) ** 0.5
    base = np.array([hexrgb(c) for c in palette])[r.integers(0, len(palette), k)] * (1 + r.uniform(-0.1, 0.1, k))[:, None]
    alb = base[lab] * (0.9 + 0.2 * fbm(n, 1.5, seed + 1))[..., None]
    jcol = hexrgb(joint) * (0.85 + 0.3 * fbm(n, 1.3, seed + 2))[..., None]
    m = edge < 0.9
    return np.where(m[..., None], jcol, alb) * shade(dome * 1.4)[..., None]

def flagstone(n=256, cell=22, seed=9, palette=('#7e8188', '#8b8a86', '#73767c', '#918f88', '#6c7076'), joint='#9c958a'):
    r = rng(seed); k = int((n / cell) ** 2 * 1.2)
    pts = r.uniform(0, n, (k, 2)); t = cKDTree(pts, boxsize=n)
    yy, xx = np.mgrid[0:n, 0:n]; P = np.stack([xx.ravel() + 0.5, yy.ravel() + 0.5], 1)
    d, idx = t.query(P, k=2)
    edge = (d[:, 1] - d[:, 0]).reshape(n, n); lab = idx[:, 0].reshape(n, n)
    flat = np.clip(edge / 2.0, 0, 1) ** 0.7 + 0.25 * fbm(n, 1.4, seed + 3)
    base = np.array([hexrgb(c) for c in palette])[r.integers(0, len(palette), k)] * (1 + r.uniform(-0.08, 0.08, k))[:, None]
    alb = base[lab] * (0.88 + 0.24 * fbm(n, 1.8, seed + 1))[..., None]
    jcol = hexrgb(joint) * (0.9 + 0.2 * fbm(n, 1.0, seed + 2))[..., None]
    m = edge < 1.6
    return np.where(m[..., None], jcol, alb) * shade(flat)[..., None]

# ---------------------------------------------------------------- natural ground
def ground(n, cols, seed, beta=(1.2, 2.2), k=1.8, speck=None, amb=0.66):
    a = fbm(n, beta[0], seed); b = fbm(n, beta[1], seed + 1)
    t = np.clip(0.55 * a + 0.45 * b, 0, 1)
    stops = [hexrgb(c) for c in cols]; seg = t * (len(stops) - 1); i = np.clip(seg.astype(int), 0, len(stops) - 2); f = (seg - i)[..., None]
    S = np.array(stops); alb = S[i] + (S[i + 1] - S[i]) * f
    h = 0.6 * b + 0.4 * fbm(n, 0.9, seed + 2)
    out = alb * shade(h, k, amb)[..., None]
    if speck:
        r = rng(seed + 7); m = r.random((n, n)) < speck[0]
        out[m] = out[m] * speck[1]
    return out

def mud(n=256, seed=11):
    out = ground(n, ['#3d2c1f', '#4e3826', '#5d4430', '#6b513a'], seed, (1.0, 2.4), 3.2)
    wet = fbm(n, 2.2, seed + 5) > 0.72   # shiny wet patches and puddle rims
    out[wet] = out[wet] * 0.78 + np.array([60, 66, 70]) * 0.22
    return out

def soil(n=256, seed=12):
    out = ground(n, ['#6e5038', '#7f5d40', '#8f6b4b', '#9a7856'], seed, (1.1, 2.0), 2.2, speck=(0.05, 0.75))
    r = rng(seed + 3); pts = r.uniform(0, n, (220, 2))   # small pebbles
    for x, y in pts:
        rr = r.uniform(0.8, 1.8); X, Y = np.ogrid[0:n, 0:n]
        dd = ((X - y) % n) ** 2 + ((Y - x) % n) ** 2
        msk = dd < rr * rr; out[msk] = out[msk] * 0.6 + np.array([168, 152, 132]) * 0.4
    return out

def path(n=256, seed=13):
    return ground(n, ['#a8865e', '#b9966b', '#c6a57b', '#cfb088'], seed, (1.0, 1.8), 1.6, speck=(0.06, 0.82))

def grass_blades(n, base_cols, blade_cols, seed, count, length=(4, 8), width=1.0, lean=0.3, clump=0.0):
    """A lawn of blades: a ground of mixed green, then thousands of short blades, each its own green and lean."""
    out = ground(n, base_cols, seed, (1.0, 2.0), 1.2, amb=0.75)
    img = Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).convert('RGBA')
    big = Image.new('RGBA', (n * 3, n * 3)); [big.paste(img, (i * n, j * n)) for i in range(3) for j in range(3)]
    from PIL import ImageDraw
    dr = ImageDraw.Draw(big, 'RGBA'); r = rng(seed + 4)
    cl = fbm(n, 2.0, seed + 6)
    cols = [hexrgb(c) for c in blade_cols]
    for _ in range(count):
        x, y = r.uniform(0, n), r.uniform(0, n)
        if clump and cl[int(y) % n, int(x) % n] < clump: continue
        Ln = r.uniform(*length); a = -math.pi / 2 + r.uniform(-lean, lean)
        c = cols[r.integers(0, len(cols))] * r.uniform(0.85, 1.12)
        col = tuple(int(v) for v in np.clip(c, 0, 255)) + (235,)
        for ox in (0, n, 2 * n):
            for oy in (0, n, 2 * n):
                x0, y0 = x + ox, y + oy
                dr.line([(x0, y0), (x0 + math.cos(a) * Ln, y0 + math.sin(a) * Ln)], fill=col, width=int(width))
    tile = big.crop((n, n, 2 * n, 2 * n)).convert('RGB')
    return np.array(tile, float)

def lawn(n=256, seed=21):
    return grass_blades(n, ['#3f7a2c', '#4b8a33', '#5a9a3b'], ['#5fa43f', '#6fb24a', '#4d9134', '#7dbd55', '#558f36'], seed, 9000, (3, 6), 1, 0.35)

def meadow(n=256, seed=22):
    out = grass_blades(n, ['#46802f', '#55913a', '#6aa448'], ['#6db04a', '#7fbf57', '#5a9a3c', '#8cc862', '#a3c46a'], seed, 8000, (4, 9), 1, 0.45)
    r = rng(seed + 9)   # a few small wild flowers
    for _ in range(40):
        x, y = r.integers(0, n, 2); c = [(245, 245, 240), (250, 214, 80), (226, 120, 170), (170, 150, 230)][r.integers(0, 4)]
        for dx, dy in ((0, 0), (1, 0), (0, 1), (-1, 0), (0, -1)): out[(y + dy) % n, (x + dx) % n] = c
    return out

def dry_grass(n=256, seed=23):
    return grass_blades(n, ['#8a7a43', '#9b8a4e', '#a99858'], ['#c2ad66', '#b39d58', '#d1bd7a', '#a8924d', '#bfae74'], seed, 7000, (4, 8), 1, 0.5)

def tall_grass(n=256, seed=24):
    return grass_blades(n, ['#2f6424', '#3a742b', '#457f31'], ['#4f9a35', '#5fad42', '#3f8a2c', '#6fbd4c', '#86c95f'], seed, 5200, (12, 24), 2, 0.28)

def sand_beach(n=256, seed=31):
    return ground(n, ['#d9c08e', '#e3cc9c', '#ead6a9', '#f0dfb6'], seed, (1.0, 2.4), 1.2, speck=(0.08, 0.86), amb=0.8)

def sand_wet(n=256, seed=32):
    out = ground(n, ['#a8916a', '#b39c74', '#bea980', '#c7b38b'], seed, (1.0, 2.2), 1.6, speck=(0.05, 0.82))
    sheen = fbm(n, 2.6, seed + 3); out *= (0.95 + 0.12 * (sheen > 0.65))[..., None]
    return out

def sand_desert(n=256, seed=33):
    yy, xx = np.mgrid[0:n, 0:n]
    warp = fbm(n, 2.4, seed + 2) * 18
    rip = 0.5 + 0.5 * np.sin((yy * 0.9 + xx * 0.25 + warp) * (2 * math.pi / 8))   # wind ripples ~15 cm apart
    base = ground(n, ['#d9a868', '#e2b678', '#e9c286', '#efcc94'], seed, (1.1, 2.0), 1.0, amb=0.82)
    return base * shade(rip * 0.6 + 0.2 * fbm(n, 1.0, seed), 1.6, 0.72)[..., None]

def snow(n=256, seed=41):
    return ground(n, ['#d8e1ea', '#e4ebf2', '#eef3f8', '#f7fafc'], seed, (1.0, 2.6), 2.4, speck=(0.02, 1.06), amb=0.8)

def ice(n=256, seed=42):
    out = ground(n, ['#9ec6dc', '#acd1e3', '#bcdbea', '#cce4f0'], seed, (0.8, 2.6), 0.8, amb=0.85)
    cr = fbm(n, 1.4, seed + 3); crack = np.abs(cr - 0.5) < 0.008
    out[crack] = out[crack] * 0.7 + np.array([240, 250, 255]) * 0.3
    return out

def marsh(n=256, seed=51):
    out = ground(n, ['#3b3a25', '#4a4a2c', '#565834', '#4b5a37'], seed, (1.0, 2.2), 2.2)
    water = fbm(n, 2.4, seed + 4) > 0.66
    out[water] = out[water] * 0.35 + np.array([70, 96, 92]) * 0.65
    return out

def ash(n=256, seed=61):
    return ground(n, ['#3c3a3a', '#4a4645', '#57524f', '#625c57'], seed, (1.0, 2.4), 2.0, speck=(0.04, 1.3))

def basalt(n=256, seed=62):
    return flagstone(n, 26, seed, ('#3e3d40', '#47454a', '#38373a', '#4f4c50'), '#262427')

def cave(n=256, seed=63):
    out = ground(n, ['#5a4e43', '#665a4d', '#726557', '#7d6f60'], seed, (1.0, 2.3), 2.6, speck=(0.05, 0.75))
    return out

def marble(n=256, seed=71):
    k = 8;   # slabs about 60 cm
    S = n / k; rects = [(i * S, j * S, S, S) for j in range(k) for i in range(k)]
    lab, d = stamp(n, rects)
    out = units(n, lab, d, ('#eeeae2', '#f3f0ea', '#e8e3d9'), seed, gap=0.8, bevel=0.8, mortar='#cfc6b5', tint=0.03, grain=0.03, rough=0.05)
    v = fbm(n, 1.6, seed + 4); vein = np.abs(np.sin(v * 22)) < 0.06
    out[vein] = out[vein] * 0.82 + np.array([170, 160, 150]) * 0.18
    return out

def asphalt(n=256, seed=81):
    out = ground(n, ['#3b3d42', '#43454a', '#4b4d52', '#54565b'], seed, (0.6, 2.6), 1.0, speck=(0.12, 1.35), amb=0.85)
    return out

FLOORS = [
    ('Brick, Running Bond', running_bond), ('Brick, Herringbone', herringbone), ('Brick, Basket Weave', basket),
    ('Cobblestone', cobble), ('Flagstone', flagstone), ('Concrete Pavers', pavers), ('Terracotta Tiles', terracotta),
    ('Asphalt Road', asphalt), ('Wooden Deck', planks), ('Wood Floor', lambda: planks(256, 5.3, 17, ('#b98b5d', '#c4966a', '#ad7f52', '#cc9f72'))),
    ('Ceramic Tiles', ceramic), ('Marble', marble), ('Lawn', lawn), ('Meadow', meadow), ('Dry Grass', dry_grass), ('Tall Grass', tall_grass),
    ('Soil', soil), ('Dirt Path', path), ('Mud', mud), ('Beach Sand', sand_beach), ('Wet Sand', sand_wet), ('Desert Sand', sand_desert),
    ('Snow', snow), ('Ice', ice), ('Marsh', marsh), ('Volcanic Ash', ash), ('Basalt Flagstones', basalt), ('Cave Floor', cave),
]

if __name__ == '__main__':
    import sys
    out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    for name, fn in FLOORS:
        arr = fn(); key = name.lower().replace(', ', '_').replace(' ', '_')
        save(arr, out / f'{key}.png'); print('ok', key, arr.shape)
