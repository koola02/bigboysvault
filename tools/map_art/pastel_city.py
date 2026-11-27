"""Release 48 (the owner, 28 Nov 2026: "Buildings on each block should have a matching colors and avoid using brights colors
- use subtle calm neutral pastel palette for the buildings and shops - those with dark gray black etc colors already, retain
them"): the city's coloured homes-over-shops (condo_cafe, condo_bakery, condo_flowers) and apartment blocks, their
facades turned to four calm pastels, one for each colour variant: cream (''), sage (_v1), powder blue-grey (_v2) and
blush sand (_v3). Only the painted facade changes: its shading and brick lines are kept (each pixel keeps its lightness
relative to the facade), the glass, the signs, the roofs and everything grey or dark stay as they are. static/wild-map.js
then gives every such building in a block the same variant, so a block's buildings match.
Run once: python tools/map_art/pastel_city.py   (rewrites static/wild-art/b_<design>*.webp in place; git keeps the old)
"""
import colorsys, pathlib, re
import numpy as np
from PIL import Image

ART = pathlib.Path(__file__).resolve().parents[2] / 'static' / 'wild-art'
TARGET = {'': (233, 220, 198), '_v1': (201, 213, 191), '_v2': (200, 211, 220), '_v3': (230, 207, 196)}

def pastel(path, target):
    im = Image.open(path).convert('RGBA'); a = np.asarray(im).astype(np.float32)
    rgb, al = a[..., :3] / 255, a[..., 3]
    mx, mn = rgb.max(-1), rgb.min(-1); sat = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    hue = np.zeros_like(mx); d = np.maximum(mx - mn, 1e-6)
    hue = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) * 60
    lum = 0.3 * r + 0.59 * g + 0.11 * b
    # the facade's own colour: the commonest hue among the coloured pixels of the wall area (the middle of the picture,
    # between the roof and the shop front), and its usual lightness
    H, W = lum.shape; band = np.zeros_like(lum, bool); band[int(H * 0.3):int(H * 0.62), int(W * 0.08):int(W * 0.55)] = True
    sel = band & (sat > 0.12) & (al > 200) & (mx > 0.2)
    if sel.sum() < 50: return False
    hist, edges = np.histogram(hue[sel], bins=36, range=(0, 360)); fh = (edges[hist.argmax()] + 5)
    near = (np.abs(((hue - fh + 180) % 360) - 180) < 22)
    fl = float(np.median(lum[sel & near]))
    # how much of a pixel is painted facade: its hue close to the facade's, coloured, and about as light as the wall (the
    # glass and its highlights are much lighter, the frames and the shop band darker or grey); blended, so no speckles
    xs = np.arange(W)[None, :] / W; ys = np.arange(H)[:, None] / H
    side = xs > 0.5                                      # the shaded side wall, on the right: darker, still the facade
    lo = np.where(side, 0.28, 0.72) * fl
    wgt = near * np.clip((sat - 0.05) / 0.1, 0, 1) * np.clip((lum - lo) / (0.12 * fl), 0, 1) * np.clip((1.16 * fl - lum) / (0.08 * fl), 0, 1) * (al > 200) * (ys < 0.79)
    if (wgt > 0.5).sum() < 50: return False
    mean = float(lum[wgt > 0.5].mean())
    k = np.clip(lum / max(mean, 1e-3), 0.45, 1.35)[..., None]
    t = np.array(target, np.float32)[None, None, :] / 255
    new = np.clip(t * k, 0, 1)
    out = rgb * (1 - wgt[..., None]) + new * wgt[..., None]
    a[..., :3] = out * 255
    Image.fromarray(a.clip(0, 255).astype(np.uint8), 'RGBA').save(path, 'WEBP', quality=92, method=6)
    return True

if __name__ == '__main__':
    n = 0
    for p in sorted(ART.glob('b_*.webp')):
        m = re.match(r'b_(condo_cafe|condo_bakery|condo_flowers|apartment)(_v[123])?(_\d+)?\.webp$', p.name)
        if not m: continue
        if pastel(p, TARGET[m.group(2) or '']): n += 1
    print('pastel', n)
