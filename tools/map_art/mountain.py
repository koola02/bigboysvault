# Release 40 (the owner, 26 Nov 2026: "The mountain where the cave is located in region 1 became a flat land ... I want
# it to be a realistic rocky mountain. Add elevation, 3D effects, different shapes and shadowing on the bumps and creases
# and color palettes. Add grasses twigs etc"). Each rock mass ('M') of a map is drawn once, offline, as one picture: a
# height field shaped by the mass's outline (high in the middle, low at its edges) and ridged noise (crests, gullies,
# ledges), seen from the south at the game's slant: every point is lifted by its height and drawn back to front, so the
# near slopes hide the far ones and the steep faces show as rock walls. Lit from the north-west: the faces turned to the
# light are warm and bright, the gullies and the faces turned away fall into shadow, the crests catch a light edge.
# Colours by height and steepness: grassy olive at the foot, brown-grey rock with strata on the slopes, pale stone at the
# tops. Grass tufts, twigs, shrubs and pebbles on the gentle ground; a soft contact shadow and a grass fringe at the foot.
#   python mountain.py <map.json> <map id> <out dir>      (map.json: {w, h, t: [rows]}; writes mt_<id>_<n>.webp + index)
import sys, json, math, pathlib
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

R = 48                      # picture pixels per map square (the game draws it at 16)
LIFT = 0.85                 # how far up the screen a point rises per pixel of height (the game's slant)
import os
PALETTE = os.environ.get('MT_PALETTE', '')   # 'sky': Region 8's pale peaks

def fbm(h, w, seed, base=8.0, octaves=5, ridged=False):
    rng = np.random.default_rng(seed); out = np.zeros((h, w)); amp = 1.0; tot = 0.0; f = base
    for _ in range(octaves):
        gh, gw = max(2, int(h / f) + 2), max(2, int(w / f) + 2)
        g = rng.random((gh, gw))
        n = ndimage.zoom(g, (h / (gh - 1), w / (gw - 1)), order=3)[:h, :w]
        if n.shape != (h, w): n = np.pad(n, ((0, h - n.shape[0]), (0, w - n.shape[1])), mode='edge')
        if ridged: n = 1 - np.abs(n * 2 - 1)
        out += n * amp; tot += amp; amp *= 0.5; f /= 2.0
    return np.clip(out / tot, 0, 1)

def components(t, ch='M', extra='N'):
    H, W = len(t), len(t[0]); seen = np.zeros((H, W), bool); out = []
    for y in range(H):
        for x in range(W):
            if t[y][x] != ch or seen[y, x]: continue
            q = [(x, y)]; seen[y, x] = True; cells = []
            while q:
                a, b = q.pop(); cells.append((a, b))
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    i, j = a + dx, b + dy
                    if 0 <= i < W and 0 <= j < H and not seen[j, i] and (t[j][i] == ch or t[j][i] in extra):
                        seen[j, i] = True; q.append((i, j))
            out.append(cells)
    return out

def render(t, cells, seed):
    xs = [c[0] for c in cells]; ys = [c[1] for c in cells]
    x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
    big = len(cells) > 150
    top_pad = 4 if big else 2                       # room above for the peaks
    mx, my = 2, top_pad
    TW, TH = x1 - x0 + 1 + 2 * mx, y1 - y0 + 1 + my + 2
    W, H = TW * R, TH * R
    tile = np.zeros((TH, TW))
    for (a, b) in cells: tile[b - y0 + my, a - x0 + mx] = 1
    # the outline: the squares smoothed, broken up by noise, kept inside its squares (a little skirt allowed)
    m = ndimage.zoom(tile, R, order=1)
    m = ndimage.gaussian_filter(m, R * 0.35)
    wob = fbm(H, W, seed + 1, base=R * 1.6, octaves=4)
    mask = (m + (wob - 0.5) * 0.45) > 0.5
    mask = ndimage.binary_opening(mask, iterations=3)
    # the height: distance in from the edge, with crests and gullies
    d = ndimage.distance_transform_edt(mask)
    dmax = d.max() or 1
    ridge = fbm(H, W, seed + 2, base=R * 4.5, octaves=3, ridged=True)           # the big spurs and gullies
    mid = fbm(H, W, seed + 3, base=R * 1.6, octaves=3, ridged=True)              # smaller crests on them
    fine = fbm(H, W, seed + 7, base=R * 0.5, octaves=3)
    peak = (R * (4.6 if big else 2.0))             # the highest point, in picture pixels
    base = np.clip(d / dmax, 0, 1) ** 0.5
    smooth = fbm(H, W, seed + 13, base=R * 6, octaves=2)
    h = peak * base * (0.5 + 0.55 * ridge ** 1.6 * (0.6 + 0.4 * smooth) + 0.1 * mid) + peak * 0.03 * (fine - 0.5) * base   # one summit, spurs on its flanks, no pits
    h = h / max(1e-6, h.max()) * peak
    # ledges: the height in steps, each step a flat shelf and a steep rock wall up to the next
    step = peak / (4 if big else 2)
    k = h / step; fl = np.floor(k); fr = k - fl
    h = (fl + np.clip((fr - 0.45) / 0.55, 0, 1) ** 2.2) * step * 0.7 + h * 0.3
    h = np.where(mask, np.maximum(h, 0), 0)
    h = ndimage.gaussian_filter(h, 1.6)
    # light from the north-west and above
    gy, gx = np.gradient(h)
    nx, ny, nz = -gx, -gy, np.ones_like(h) * 1.6
    n = np.sqrt(nx ** 2 + ny ** 2 + nz ** 2); nx, ny, nz = nx / n, ny / n, nz / n
    L = np.array([-0.55, -0.62, 0.56]); L = L / np.linalg.norm(L)
    lit = np.clip(nx * L[0] + ny * L[1] + nz * L[2], 0, 1)
    slope = 1 - nz
    curv = ndimage.laplace(ndimage.gaussian_filter(h, 2.5))       # > 0 a gully, < 0 a crest
    # colours
    hn = h / peak
    grass = np.array([104, 132, 62]); moss = np.array([96, 118, 64]); rockA = np.array([164, 150, 132]); rockB = np.array([138, 128, 118])
    stone = np.array([206, 198, 186]); dark = np.array([92, 82, 76])
    if PALETTE == 'sky':   # (release 47: Region 8's Starpeak: pale blue-grey rock, snow on the summits, the highlands' pale meadow)
        grass = np.array([126, 168, 96]); moss = np.array([110, 150, 96]); rockA = np.array([178, 180, 192]); rockB = np.array([150, 152, 166])
        stone = np.array([246, 248, 252]); dark = np.array([96, 98, 112])
    strata = 0.5 + 0.5 * np.sin((np.arange(H)[:, None] + fbm(H, W, seed + 4, base=R * 1.2, octaves=3) * R * 1.4) / (R * 0.16))
    grain = fbm(H, W, seed + 5, base=6, octaves=3)
    rock = rockA[None, None] * (1 - strata[..., None] * 0.3) + rockB[None, None] * (strata[..., None] * 0.3)
    rock = rock * (1 - 0.18 * (fbm(H, W, seed + 11, base=R * 2.5, octaves=2)[..., None] - 0.5))   # warmer and cooler stretches
    rock = rock * (0.86 + grain[..., None] * 0.28)
    top = rock * (1 - np.clip((hn[..., None] - 0.6) / 0.4, 0, 1)) + stone[None, None] * np.clip((hn[..., None] - 0.6) / 0.4, 0, 1)
    if PALETTE == 'sky': top = rock * (1 - np.clip((hn[..., None] - 0.45) / 0.3, 0, 1)) + stone[None, None] * np.clip((hn[..., None] - 0.45) / 0.3, 0, 1)   # more of it under snow
    grassy = np.clip((0.16 - hn) / 0.14, 0, 1) * np.clip((0.5 - slope) / 0.4, 0, 1)
    grassy = np.clip(grassy + np.clip((0.1 - slope) / 0.1, 0, 1) * 0.85 * (hn < 0.45) * (fbm(H, W, seed + 8, base=R * 1.4, octaves=2) > 0.56), 0, 1)
    grassy = ndimage.gaussian_filter(grassy, 2)   # in patches, not specks
    gcol = grass[None, None] * (0.8 + fbm(H, W, seed + 6, base=10, octaves=3)[..., None] * 0.4)
    surf = top * (1 - grassy[..., None]) + gcol * grassy[..., None]
    shade = 0.42 + 0.78 * lit
    shade = shade - np.clip(curv, 0, None)[...] * 0.9 + np.clip(-curv, 0, None) * 0.35           # gullies dark, crests light
    surf = surf * np.clip(shade, 0.25, 1.35)[..., None]
    surf = np.where((curv > 0.18)[..., None] & (hn > 0.2)[..., None], surf * 0.75 + moss[None, None] * 0.25 * shade[..., None], surf)
    cracks = (fbm(H, W, seed + 12, base=R * 0.22, octaves=2) > 0.7)
    face = (rock * 0.78 + dark[None, None] * 0.12) * (0.7 + 0.42 * lit[..., None])
    face = np.where(cracks[..., None], face * 0.72, face)
    # seen from the south: each point lifted by its height, drawn back (north) to front (south)
    out = np.zeros((H, W, 4), np.float32)
    lift = (h * LIFT).astype(int)
    rows = np.where(mask.any(1))[0]
    X = np.arange(W)
    for y in rows:
        xs_ = X[mask[y]]
        if xs_.size == 0: continue
        sy = y - lift[y, xs_]
        span = lift[y, xs_] + 1
        for k in range(int(span.max())):
            sel = k < span
            yy = sy[sel] + k; xx = xs_[sel]
            ok = (yy >= 0) & (yy < H)
            yy, xx = yy[ok], xx[ok]
            col = surf[y, xx] if k == 0 else (surf[y, xx] * 1.08 if k == 1 else face[y, xx] * (1 - 0.3 * (k / np.maximum(span[sel][ok], 1)))[:, None] * (0.95 + 0.05 * np.sin((yy - sy[sel][ok]) * 0.3))[:, None])
            out[yy, xx, :3] = col; out[yy, xx, 3] = 255
    img = Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), 'RGBA')
    # the foot: a soft contact shadow under it and a grass fringe over its edge
    a = np.array(img.getchannel('A')) > 0
    sh = Image.fromarray((ndimage.gaussian_filter(mask.astype(float), R * 0.25) * 120).astype(np.uint8))
    shadow = Image.new('RGBA', img.size, (30, 36, 20, 0)); shadow.putalpha(sh)
    base_img = Image.alpha_composite(shadow, img)
    dr = ImageDraw.Draw(base_img); rng = np.random.default_rng(seed + 9)
    edge = mask & ~ndimage.binary_erosion(mask, iterations=int(R * 0.18))
    ey, ex = np.where(edge)
    for i in rng.choice(len(ey), size=min(len(ey), int(len(ey) / 22)), replace=False):
        x, y = int(ex[i]), int(ey[i]) - int(lift[ey[i], ex[i]])
        for _ in range(int(rng.integers(3, 7))):
            gx_ = x + rng.normal(0, R * 0.08); hgt = R * (0.12 + rng.random() * 0.16); lean = rng.normal(0, R * 0.05)
            c = tuple(int(v) for v in grass * (0.75 + rng.random() * 0.45))
            dr.line([(gx_, y + R * 0.05), (gx_ + lean, y - hgt)], fill=c + (255,), width=max(1, R // 24))
    # tufts, twigs, shrubs and pebbles on the gentle ground of the slopes
    gentle = mask & (slope < 0.35) & (hn > 0.04)
    gy_, gx2 = np.where(gentle)
    for i in rng.choice(len(gy_), size=min(len(gy_), int(len(gy_) / 2600)), replace=False):
        x, y = int(gx2[i]), int(gy_[i]) - int(lift[gy_[i], gx2[i]])
        r = rng.random()
        if r < 0.5:      # a grass tuft
            for _ in range(int(rng.integers(4, 9))):
                c = tuple(int(v) for v in grass * (0.7 + rng.random() * 0.5))
                dr.line([(x + rng.normal(0, R * 0.05), y), (x + rng.normal(0, R * 0.1), y - R * (0.1 + rng.random() * 0.14))], fill=c + (255,), width=max(1, R // 24))
        elif r < 0.7:    # a twig
            ang = rng.random() * math.pi; ln = R * (0.15 + rng.random() * 0.2)
            dr.line([(x, y), (x + math.cos(ang) * ln, y - math.sin(ang) * ln * 0.4)], fill=(92, 66, 44, 255), width=max(1, R // 20))
            dr.line([(x + math.cos(ang) * ln * 0.5, y - math.sin(ang) * ln * 0.2), (x + math.cos(ang) * ln * 0.5 + R * 0.06, y - R * 0.08)], fill=(92, 66, 44, 255), width=max(1, R // 30))
        elif r < 0.85:   # a little shrub
            for _ in range(5):
                ox, oy, rr = rng.normal(0, R * 0.06), rng.normal(0, R * 0.04), R * (0.06 + rng.random() * 0.05)
                c = tuple(int(v) for v in np.array([74, 104, 52]) * (0.75 + rng.random() * 0.5))
                dr.ellipse([x + ox - rr, y - R * 0.1 + oy - rr, x + ox + rr, y - R * 0.1 + oy + rr], fill=c + (255,))
        else:            # a small loose stone, lit from the top left
            rr = R * (0.06 + rng.random() * 0.05); c = stone * (0.75 + rng.random() * 0.2)
            dr.ellipse([x - rr, y - rr * 0.6, x + rr, y + rr * 0.6], fill=tuple(int(v * 0.7) for v in c) + (255,))
            dr.ellipse([x - rr * 0.9, y - rr * 0.75, x + rr * 0.6, y + rr * 0.3], fill=tuple(int(v) for v in c) + (255,))
    return base_img, (x0 - mx, y0 - my, TW, TH)

if __name__ == '__main__':
    t = json.loads(pathlib.Path(sys.argv[1]).read_text())['t']; mid = sys.argv[2]; out = pathlib.Path(sys.argv[3]); out.mkdir(parents=True, exist_ok=True)
    index = []
    for n, cells in enumerate(sorted(components(t), key=len, reverse=True)):
        if len(cells) < 12: continue
        img, (ox, oy, tw, th) = render(t, cells, 100 + n * 17)
        name = f'mt_{mid}_{n}'
        img.save(out / f'{name}.webp', 'WEBP', quality=86, method=6)
        index.append([name, ox, oy, tw, th, [[a, b] for a, b in cells]])
        print(name, len(cells), img.size)
    (out / f'mt_{mid}.json').write_text(json.dumps(index, separators=(',', ':')))
