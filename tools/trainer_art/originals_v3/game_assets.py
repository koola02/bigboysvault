"""The five original trainers' files for Wild Adventures, in the game's own formats:
- static/wild-people/<look>.png: the map sheet, 12 frames of 64 x 80 in the game's four rows (down, up, left, right),
  each with the same soft ground shadow the other sheets have (the full eight-row sheets stay in sheets/);
- static/wild-people/<look>_full.png (358 x 720) and <look>_face.png (256 x 256): the pictures for the menus, from the
  clean front cut-out.
Usage: python game_assets.py <path to static/wild-people>"""
import sys, pathlib
from PIL import Image, ImageDraw, ImageFilter

HERE = pathlib.Path(__file__).parent
OUT = pathlib.Path(sys.argv[1])
CAST = {'kai': 'kaiarden', 'coral': 'coral', 'tobin': 'tobin', 'wren': 'wren', 'hale': 'hale'}

shadow = Image.new('RGBA', (64, 80))
d = ImageDraw.Draw(shadow)
d.ellipse([16, 74, 48, 80], fill=(10, 8, 16, 70))
shadow = shadow.filter(ImageFilter.GaussianBlur(0.8))

for cid, look in CAST.items():
    full8 = Image.open(HERE / 'sheets' / f'{cid}.png').convert('RGBA')
    sheet = Image.new('RGBA', (64 * 12, 80 * 4))
    for r in range(4):
        for k in range(12):
            fr = full8.crop((k * 64, r * 80, k * 64 + 64, r * 80 + 80))
            cell = shadow.copy()
            cell.alpha_composite(fr)
            sheet.alpha_composite(cell, (k * 64, r * 80))
    sheet.save(OUT / f'{look}.png', optimize=True)
    # the menus' pictures
    front = Image.open(HERE / 'cutouts' / cid / 'front.png').convert('RGBA')
    front = front.crop(front.getchannel('A').point(lambda v: 255 if v > 10 else 0).getbbox())
    s = min(700 / front.height, 340 / front.width)
    fig = front.resize((round(front.width * s), round(front.height * s)), Image.LANCZOS)
    full = Image.new('RGBA', (358, 720))
    full.alpha_composite(fig, ((358 - fig.width) // 2, 720 - fig.height - 6))
    full.save(OUT / f'{look}_full.png', optimize=True)
    # the face: the head, from the top of the figure, centred on it
    a = front.getchannel('A')
    head_h = int(front.height * (0.27 if cid in ('kai', 'coral') else 0.2))
    top = a.crop((0, 0, front.width, head_h)).point(lambda v: 255 if v > 40 else 0)
    bb = top.getbbox()
    cx = (bb[0] + bb[2]) // 2
    side = int(head_h * 1.08)
    box = (cx - side // 2, -int(side * 0.04), cx + side // 2, side - int(side * 0.04))
    face = Image.new('RGBA', (side, side))
    face.alpha_composite(front.crop(box), (0, 0))
    face.resize((256, 256), Image.LANCZOS).save(OUT / f'{look}_face.png', optimize=True)
    print('ok', look, sheet.size)
