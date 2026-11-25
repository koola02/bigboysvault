# The floors' sample sheet: each floor as a 3 x 3-square patch at map scale (64 px a square), a character standing on it.
import sys, pathlib
from PIL import Image, ImageDraw, ImageFont
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from floors import FLOORS
src, out = pathlib.Path(sys.argv[1]), sys.argv[2]
people = Image.open(pathlib.Path(__file__).resolve().parents[2] / 'static' / 'wild-people' / 'ash.png').convert('RGBA')
ash = people.crop((0, 0, 64, 80)); misty = Image.open(pathlib.Path(__file__).resolve().parents[2] / 'static' / 'wild-people' / 'misty.png').convert('RGBA').crop((64 * 6, 160, 64 * 7, 240))
S = 192; cols = 7; pad = 14; lab = 26
rows = (len(FLOORS) + cols - 1) // cols
sheet = Image.new('RGB', (cols * (S + pad) + pad, rows * (S + pad + lab) + pad), (232, 236, 240))
dr = ImageDraw.Draw(sheet)
try: font = ImageFont.truetype('arialbd.ttf', 16)
except Exception: font = ImageFont.load_default()
for i, (name, _) in enumerate(FLOORS):
    key = name.lower().replace(', ', '_').replace(' ', '_')
    t = Image.open(src / f'{key}.png').convert('RGB'); n = t.width
    patch = Image.new('RGB', (S, S))
    for x in range(0, S, n):
        for y in range(0, S, n): patch.paste(t, (x, y))
    patch = patch.convert('RGBA'); patch.alpha_composite(ash, (40, 70)); patch.alpha_composite(misty, (100, 96))
    cx, cy = pad + (i % cols) * (S + pad), pad + (i // cols) * (S + pad + lab)
    sheet.paste(patch.convert('RGB'), (cx, cy))
    dr.text((cx + 2, cy + S + 4), name, fill=(30, 30, 40), font=font)
sheet.save(out); print('sheet', sheet.size)
