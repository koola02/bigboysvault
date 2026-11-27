"""Release 46 (the owner: "Your arches arent 3d and solid enough. Maybe add shades on the sides and details"): each arch
picture given real thickness: its silhouette extruded back and to the right (the side faces in the shade, darker with
depth), the top faces lit, a soft shadow at its foot and ambient shade under every overhang.
Run: python tools/map_art/arch_depth.py <png> [<png> ...]   (rewrites each in place, adding a margin for the depth)
"""
import sys
import numpy as np
from PIL import Image, ImageFilter, ImageChops

DEPTH = 16   # pixels back (to the right and up) at the art's scale

def deepen(path):
    im = Image.open(path).convert('RGBA')
    W, H = im.size
    out = Image.new('RGBA', (W + DEPTH, H + DEPTH), (0, 0, 0, 0))
    a = np.asarray(im).astype(np.float32)
    rgb, al = a[..., :3], a[..., 3:4]
    # the side faces: the silhouette shifted back step by step, each copy the arch's own colours in shade
    for k in range(DEPTH, 0, -1):
        f = 0.48 - 0.12 * (k / DEPTH)
        solid = np.where(al > 200, al, 0)   # (only the solid arch, never its soft ground shadow)
        layer = np.concatenate([rgb * f + np.array([18, 16, 14]) * (1 - f) * 0.3, solid], -1).clip(0, 255).astype(np.uint8)
        out.alpha_composite(Image.fromarray(layer, 'RGBA'), (k, DEPTH - k))
    # the top faces: where the extrusion shows above the front (lit)
    front = Image.new('RGBA', out.size, (0, 0, 0, 0)); front.alpha_composite(im, (0, DEPTH))
    back = Image.new('RGBA', out.size, (0, 0, 0, 0)); back.alpha_composite(im, (DEPTH // 2, DEPTH // 2))
    fa = np.asarray(front)[..., 3] > 30; ba = np.asarray(back)[..., 3] > 30
    top = ba & ~fa
    o = np.asarray(out).copy()
    up = np.zeros_like(top); up[:-2] = top[2:]
    lit = top & ~np.roll(fa, -4, axis=1)
    o[lit, :3] = (o[lit, :3].astype(np.float32) * 1.45).clip(0, 255).astype(np.uint8)
    out = Image.fromarray(o, 'RGBA')
    # the front, with ambient shade where it meets the depth (its right and upper edges) and under overhangs
    fr = np.asarray(im).astype(np.float32)
    m = (fr[..., 3] > 30).astype(np.float32)
    blur = np.asarray(Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(5))).astype(np.float32) / 255
    edge = np.clip((1 - blur) * 1.6, 0, 1) * m
    under = np.zeros_like(m); under[6:] = np.clip(m[6:] - m[:-6], 0, 1)
    under = np.asarray(Image.fromarray((under * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(4))).astype(np.float32) / 255 * m
    shade = np.clip(1 - 0.28 * edge - 0.35 * under, 0.5, 1)[..., None]
    fr[..., :3] *= shade
    out.alpha_composite(Image.fromarray(fr.clip(0, 255).astype(np.uint8), 'RGBA'), (0, DEPTH))
    out.save(path)

if __name__ == '__main__':
    for p in sys.argv[1:]: deepen(p)
    print('ok', len(sys.argv) - 1)
