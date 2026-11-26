"""Release 45 (the owner, 27 Nov 2026: "reuse our building designs and replace them with other colors to add more
buildings and stack them together ... so it looks like there are a lot of modern buildings of different sizes and
variations and shops"): three colour versions of each approved city building, made once here (never on the player's
device): glass towers in teal, bronze and smoke glass; walls in brick, stone and sage; shop awnings and signs in other
colours. Near-grey parts (roofs, frames, pavements, shadows) keep their colour, so each stays the same building.
Writes static/wild-art/b_<design>_v<n>[_<width>].webp and their entries in bindex.json (the same sizes and lights).
Run: python tools/map_art/city_variants.py
"""
import json, pathlib
import numpy as np
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parents[2]
ART = ROOT / 'static' / 'wild-art'

GLASS = ['office_glass', 'office_green', 'office_tower', 'sky']
WALLS = ['hotel', 'condo_cafe', 'condo_bakery', 'condo_flowers', 'apartment']
SHOPS = ['conv', 'store_fashion', 'fastfood', 'gear', 'store_tech', 'store_bubbletea', 'konbini', 'icecream', 'pokegoods', 'boutique', 'store_bakery', 'seafood', 'store_grill']
# (hue turn in degrees, saturation factor, brightness factor)
LOOKS = {
    'glass': [(-28, 1.0, 1.0), (170, 0.55, 0.92), (0, 0.25, 0.86)],      # teal, bronze, smoke
    'walls': [(-14, 1.05, 0.9), (0, 0.35, 1.04), (60, 0.55, 0.98)],       # brick, stone, sage
    'shops': [(60, 1.0, 1.0), (140, 1.0, 1.0), (-60, 1.0, 1.0)],
}

def rgb_to_hsv(a):
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    mx, mn = a.max(-1), a.min(-1); d = mx - mn
    h = np.zeros_like(mx)
    m = d > 1e-6
    rc = np.where(m, (mx - r) / np.where(m, d, 1), 0); gc = np.where(m, (mx - g) / np.where(m, d, 1), 0); bc = np.where(m, (mx - b) / np.where(m, d, 1), 0)
    h = np.where(r == mx, bc - gc, np.where(g == mx, 2.0 + rc - bc, 4.0 + gc - rc))
    h = np.where(m, (h / 6.0) % 1.0, 0)
    s = np.where(mx > 1e-6, d / np.where(mx > 1e-6, mx, 1), 0)
    return h, s, mx

def hsv_to_rgb(h, s, v):
    i = np.floor(h * 6).astype(int) % 6; f = h * 6 - np.floor(h * 6)
    p, q, t = v * (1 - s), v * (1 - s * f), v * (1 - s * (1 - f))
    r = np.choose(i, [v, q, p, p, t, v]); g = np.choose(i, [t, v, v, q, p, p]); b = np.choose(i, [p, p, t, v, v, q])
    return np.stack([r, g, b], -1)

def recolour(im, turn, sf, vf, keep_glass=False):
    a = np.asarray(im.convert('RGBA')).astype(np.float32) / 255.0
    rgb, al = a[..., :3], a[..., 3:]
    h, s, v = rgb_to_hsv(rgb)
    w = np.clip((s - 0.10) / 0.15, 0, 1)                       # how coloured a pixel is: greys keep their colour
    if keep_glass:                                             # windows (sky blue) stay glass on walls and shops
        w = w * (1 - np.clip(1 - np.abs(h - 0.57) / 0.09, 0, 1))
    h2 = (h + turn / 360.0) % 1.0
    s2 = np.clip(s * (1 + (sf - 1) * w), 0, 1)
    v2 = np.clip(v * (1 + (vf - 1) * w), 0, 1)
    out = hsv_to_rgb(np.where(w > 0, h2, h), s2, v2)
    out = rgb * (1 - w[..., None]) + out * w[..., None]
    return Image.fromarray((np.concatenate([out, al], -1) * 255).round().astype(np.uint8), 'RGBA')

def main():
    bindex = json.loads((ART / 'bindex.json').read_text())
    made = 0
    for group, designs in (('glass', GLASS), ('walls', WALLS), ('shops', SHOPS)):
        for d in designs:
            keys = [k for k in bindex if k == d or (k.startswith(d + '_') and k[len(d) + 1:].isdigit())]
            for k in keys:
                src = ART / f'b_{k}.webp'
                if not src.exists():
                    continue
                im = Image.open(src)
                for n, (turn, sf, vf) in enumerate(LOOKS[group], 1):
                    vk = f'{d}_v{n}' + k[len(d):]
                    recolour(im, turn, sf, vf, keep_glass=group != 'glass').save(ART / f'b_{vk}.webp', 'WEBP', quality=88, method=6)
                    bindex[vk] = bindex[k]
                    made += 1
    (ART / 'bindex.json').write_text(json.dumps(bindex, separators=(',', ':')))
    print(made, 'colour versions')

if __name__ == '__main__':
    main()
