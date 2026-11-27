"""Release 46 (the owner, 27 Nov 2026: "Ironports 1-2 appear with closed doors. Open 1-2 doors. Add picture of stack of
something from the inside"): the approved warehouse with some of its roller doors up: the shutter rolled into its drum at
the top, a lit interior behind, and stacks of crates, pallets and barrels inside. Two versions (Ironport 1, Ironport 2).
Run: python tools/map_art/warehouse_open.py
"""
import json, pathlib
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = pathlib.Path(__file__).resolve().parents[2]
ART = ROOT / 'static' / 'wild-art'
DOORS = [(72, 300, 216, 510), (272, 300, 416, 510), (472, 300, 616, 510)]
SS = 2

def interior(d, x0, y0, x1, y1, seed):
    W, H = x1 - x0, y1 - y0
    for k in range(H):   # the dark hall, lit warm from inside
        t = k / H; c = (int(52 + 60 * t), int(44 + 46 * t), int(36 + 30 * t))
        d.line([(x0, y0 + k), (x1, y0 + k)], fill=c)
    d.rectangle([x0, y1 - 16 * SS, x1, y1], fill=(96, 88, 76))                               # the floor inside
    d.rectangle([x0 + 6, y0 + 4, x1 - 6, y0 + 10], fill=(255, 236, 180))               # a strip light
    # stacks: pallets of crates, a barrel pair, sacks
    import random
    r = random.Random(seed)
    x = x0 + 8
    while x < x1 - 30 * SS:
        w = r.choice([34, 40, 46]) * SS; levels = r.choice([3, 4, 4, 5]); base = y1 - 16 * SS
        d.rectangle([x, base - 6 * SS, x + w, base], fill=(150, 118, 70)); d.line([(x, base - 3), (x + w, base - 3)], fill=(110, 84, 48), width=1)   # the pallet
        top = base - 6 * SS
        for lv in range(levels):
            h = r.choice([22, 26, 30]) * SS; col = r.choice([(178, 140, 86), (196, 160, 104), (160, 124, 74), (120, 140, 160), (176, 70, 56)])
            d.rectangle([x + 2, top - h, x + w - 2, top], fill=col, outline=(70, 52, 30), width=2)
            d.line([(x + 2, top - h // 2), (x + w - 2, top - h // 2)], fill=tuple(max(0, c - 30) for c in col), width=2)
            d.rectangle([x + w - 8, top - h, x + w - 2, top], fill=tuple(max(0, c - 40) for c in col))   # its shaded side
            top -= h
            if top < y0 + 50 * SS: break
        x += w + r.choice([4, 6, 10]) * SS
    # the shutter rolled up into its drum, the frame's shadow on the inside edges
    d.rectangle([x0 - 2, y0 - 4, x1 + 2, y0 + 16], fill=(60, 64, 72)); d.line([(x0, y0 + 8), (x1, y0 + 8)], fill=(88, 92, 100), width=3)
    d.rectangle([x0, y0 + 16, x0 + 8, y1], fill=(40, 34, 28)); d.rectangle([x1 - 8, y0 + 16, x1, y1], fill=(40, 34, 28))

def make(sign, open_doors, seed):
    im = Image.open(ART / 'b_warehouse.webp').convert('RGBA')
    big = im.resize((im.width * SS, im.height * SS), Image.LANCZOS)
    d = ImageDraw.Draw(big)
    for i in open_doors:
        x0, y0, x1, y1 = (v * SS for v in DOORS[i])
        interior(d, x0 + 4, y0 + 2, x1 - 4, y1 - 2, seed + i)
    if sign:
        d.rectangle([226 * SS, 250 * SS, 442 * SS, 276 * SS], fill=(42, 54, 66))
        try: f = ImageFont.truetype('arialbd.ttf', 19 * SS)
        except Exception: f = ImageFont.load_default()
        d.text((334 * SS, 263 * SS), sign, fill=(246, 206, 80), font=f, anchor='mm')
    return big.resize(im.size, Image.LANCZOS)

if __name__ == '__main__':
    bidx = json.loads((ART / 'bindex.json').read_text())
    for key, sign, doors, seed in (('warehouse_open1', 'IRONPORT 1', [1, 2], 11), ('warehouse_open2', 'IRONPORT 2', [0], 23)):
        make(sign, doors, seed).save(ART / f'b_{key}.webp', 'WEBP', quality=90, method=6)
        bidx[key] = bidx['warehouse']
    (ART / 'bindex.json').write_text(json.dumps(bidx, separators=(',', ':')))
    print('ok')
