# Release 38: the approved map designs made into the game's pictures (static/wild-art/, served only to players by
# /arcade/wild-adventures/art/{file}). 64 px a map square, as designed.
#   python export_game_art.py <floors dir> <work dir>      (floors dir: what floors.py wrote; work dir: scratch space)
# 1. floors: every approved floor as f_<key>.webp (256 px, seamless, four squares a side)
# 2. water ripples, cliff faces and cliff tops, seamless sideways, for wild-art.js to draw shores and cliffs per square
# 3. sprites: every approved tree and prop, cut to its own size, with where its foot stands (index.json)
import sys, json, math, pathlib, subprocess
import numpy as np
from PIL import Image
from scipy import ndimage
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from floors import fbm, hexrgb

HERE = pathlib.Path(__file__).parent
OUT = HERE.parents[1] / 'static' / 'wild-art'

def save(arr, name, alpha=None, q=84):
    a = np.clip(arr, 0, 255).astype(np.uint8)
    im = Image.fromarray(a, 'RGB') if alpha is None else Image.fromarray(np.dstack([a, np.clip(alpha, 0, 255).astype(np.uint8)]), 'RGBA')
    im.save(OUT / f'{name}.webp', 'WEBP', quality=q, method=6)

def C(h): return hexrgb(h)[None, None, :]
def smooth(a, n, axis): return ndimage.uniform_filter1d(a, n, axis=axis, mode='wrap')

def floors(src):
    for p in sorted(src.glob('*.png')):
        save(np.asarray(Image.open(p).convert('RGB'), float), 'f_' + p.stem)

def ripples():
    r = fbm(256, 2.3, 901); r = smooth(r, 9, 1)
    line = np.clip(1 - np.abs(((r * 9) % 1) - 0.5) / 0.06, 0, 1)
    spark = (fbm(256, 0.9, 902) > 0.85) * 1.0
    save(np.full((256, 256, 3), 255.0), 'w_ripple', alpha=np.clip(line * 120 + spark * 160, 0, 255))
    n = fbm(256, 1.6, 903)                                   # the broken edge for foam and soft borders
    save(np.full((256, 256, 3), 255.0), 'w_noise', alpha=n * 255)

def face(kind):
    """A cliff face one square high (64 px) and four wide, seamless sideways; light at the top, darker at the foot."""
    S = 256; t = np.linspace(0, 1, 64)[:, None]
    nz = fbm(S, 1.4, 31)[:64]
    lay = smooth(fbm(S, 2.2, 32), 48, 1)[:64]; stk = smooth(fbm(S, 2.2, 33), 24, 0)[:64]
    crack = np.clip(1 - np.abs(smooth(fbm(S, 2.6, 34), 10, 0) - 0.5) / 0.012, 0, 1)[:64] * (fbm(S, 1.2, 35)[:64] > 0.45)
    def rock(base, L=0.35, Sx=0.25, crk='#2a241e', ca=0.9):
        col = C(base) * (0.8 + L * (lay[..., None] - 0.5) + Sx * (stk[..., None] - 0.5) + 0.18 * (nz[..., None] - 0.5))
        return col * (1 - crack[..., None] * ca) + C(crk) * crack[..., None] * ca
    if kind == 'rock': f = rock('#8a7e6e')
    elif kind == 'snowrock': f = rock('#6a7484', crk='#2a3240'); f[:7] = f[:7] * 0.2 + 220
    elif kind == 'marshrock': f = rock('#5a5446', crk='#1e1a14')
    elif kind == 'volcanic':
        f = rock('#4a4044', 0.5, 0.2, '#16110f'); g = np.clip(1 - np.abs(smooth(fbm(S, 2.6, 36), 40, 1)[:64] - 0.5) / 0.01, 0, 1) * (nz > 0.6)
        f = f * (1 - g[..., None]) + C('#ff7a2a') * g[..., None]
    elif kind == 'basalt':
        r = np.random.default_rng(37); xs = [0]
        while xs[-1] < S - 30: xs.append(xs[-1] + int(r.integers(14, 24)))
        xs.append(S); cid = np.zeros(S, int)
        for i in range(len(xs) - 1): cid[xs[i]:xs[i + 1]] = i
        tone = r.uniform(0.85, 1.15, len(xs)); f = np.repeat((C('#3e383c')[0] * tone[cid][:, None])[None], 64, 0) * (0.92 + 0.12 * nz[..., None])
        for x in xs[:-1]: f[:, x:x + 2] *= 1.55
        for x in xs[1:]: f[:, max(0, x - 1):x] *= 0.5
        f[(np.arange(64)[:, None] + (cid * 7) % 30) % 30 < 2] *= 0.6
    elif kind == 'sandstone':
        pal = np.array([hexrgb(c) for c in ('#c8643a', '#d8804a', '#b8562e', '#e0a060', '#a84a28', '#d07040')])
        yy = np.arange(64)[:, None] + smooth(fbm(S, 2.2, 38), 30, 1)[:64] * 26
        f = pal[(yy // 11).astype(int) % len(pal)] * (0.9 + 0.2 * nz[..., None])
    elif kind == 'white':
        f = rock('#d8dae4', 0.25, 0.3, '#9a96b0', 0.6)
        v = np.clip(1 - np.abs(smooth(fbm(S, 2.4, 39), 6, 0)[:64] - 0.5) / 0.01, 0, 1) * (nz > 0.5); f = f * (1 - v[..., None] * 0.8) + C('#8ae8f0') * v[..., None] * 0.8
    elif kind == 'glacier':
        s1 = smooth(fbm(S, 2.2, 40), 30, 0)[:64]
        f = C('#d8f0fa') * (1 - (t * 0.85 + 0.6 * (s1 - 0.5))[..., None]) + C('#4a98c4') * (t * 0.85 + 0.6 * (s1 - 0.5))[..., None]
        st = np.clip(1 - np.abs(s1 - 0.62) / 0.03, 0, 1); f = f * (1 - st[..., None] * 0.7) + 244 * st[..., None] * 0.7
    elif kind == 'cave': f = rock('#5a4e46', 0.55, 0.3, '#1a1410')
    elif kind == 'icecave': f = rock('#3a5a78', 0.5, 0.35, '#0e1a28', 0.7)
    elif kind == 'castle':
        f = np.zeros((64, S, 3)); r = np.random.default_rng(41)
        for row in range(3):
            off = (row % 2) * 26
            for b in range(-1, S // 52 + 1):
                x0 = b * 52 + off; tone = r.uniform(0.85, 1.12)
                f[row * 22:(row + 1) * 22, max(0, x0):max(0, min(S, x0 + 52))] = C('#6a6670')[0, 0] * tone
            f[row * 22:row * 22 + 2] *= 0.5
        f = f * (0.92 + 0.12 * nz[..., None])
        for row in range(3):
            off = (row % 2) * 26
            for b in range(0, S // 52 + 2):
                x = (b * 52 + off) % S; f[row * 22:(row + 1) * 22, x:x + 2] *= 0.5
    f = f * (1.08 - 0.45 * t)[..., None]
    f[:3] = f[:3] * 0.6 + 255 * 0.4 * (kind not in ('castle',))
    save(f, 'c_' + kind)

def tops(src):
    T = lambda k: np.asarray(Image.open(src / f'{k}.png').convert('RGB'), float)
    nz = fbm(256, 1.8, 51)[..., None]; lump = fbm(256, 2.4, 52)[..., None]
    rocktop = (T('cave_floor') * 0.55 + T('dirt_path') * 0.45) * (0.85 + 0.35 * lump)
    save(rocktop, 't_rock')
    save(T('volcanic_ash') * 0.7 * (0.9 + 0.25 * lump), 't_volcanic')
    save(T('basalt_flagstones') * 0.8, 't_basalt')
    save(T('desert_sand') * np.array([1.0, 0.84, 0.72]) * (0.9 + 0.2 * lump), 't_sandstone')
    save(np.clip(T('cave_floor') * 0.25 + 175 + 40 * (nz - 0.5), 0, 255) * np.array([0.98, 0.98, 1.04]), 't_white')
    save(T('cave_floor') * 0.42, 't_cave')
    save(T('ice') * 0.45 + T('cave_floor') * 0.12, 't_icecave')
    save(T('marsh') * 0.55 + T('mud') * 0.25, 't_marshrock')
    save(T('basalt_flagstones') * 0.62, 't_castle')

def sprites(work):
    """Every approved tree and prop, as its own picture (rendered by export_sprites.mjs)."""
    import props, props2, props3, props4, props5, props5b, props6v
    defs = props.DEFS.replace('</defs>', props2.DEFS2 + props3.DEFS3 + props4.DEFS4 + props6v.DEFS6 + '</defs>')
    items = []
    slug = lambda s: ''.join(ch if (ch.isascii() and ch.isalnum()) else '_' for ch in s.lower().replace('é', 'e')).strip('_')[:36]
    for lst in (props.PROPS, props2.PROPS2, props3.PROPS3, props4.PROPS4, props5.PROPS5, props5b.PROPS5B):
        for n, f in lst: items.append(['p_' + slug(n), f()])
    for rows in props6v.TYPES.values():
        for tname, vs, _, _ in rows:
            for i, (n, f) in enumerate(vs): items.append([f't_{slug(tname)}_{i}', f()])
    seen = set(); uniq = []
    for k, s in items:
        if k in seen: continue
        seen.add(k); uniq.append([k, s])
    (work / 'sprites_in.json').write_text(json.dumps({'defs': defs, 'items': uniq}), encoding='utf-8')
    subprocess.run(['node', str(HERE / 'export_sprites.mjs'), str(work / 'sprites_in.json'), str(work / 'sprites')], check=True)
    index = json.loads((work / 'sprites' / 'index.json').read_text())
    for k in index:
        im = Image.open(work / 'sprites' / f'{k}.png').convert('RGBA')
        im.save(OUT / f's_{k}.webp', 'WEBP', quality=86, method=6)
    (OUT / 'index.json').write_text(json.dumps(index, separators=(',', ':')))
    print('sprites', len(index))

if __name__ == '__main__':
    src, work = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2]); work.mkdir(parents=True, exist_ok=True); OUT.mkdir(parents=True, exist_ok=True)
    floors(src); ripples(); tops(src)
    for k in ('rock', 'snowrock', 'marshrock', 'volcanic', 'basalt', 'sandstone', 'white', 'glacier', 'cave', 'icecave', 'castle'): face(k)
    sprites(work)
    print('done', len(list(OUT.glob('*.webp'))), 'pictures')
