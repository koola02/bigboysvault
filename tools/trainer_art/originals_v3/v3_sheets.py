"""Map sheets and previews for the five original trainers, from Blender's frames (v3/frames/<id>/<view>-NN.png).
Sheet: 8 rows x 12 frames of 64 x 80. The first four rows keep the game's layout (down, up, left, right), then the
diagonals: down-right, down-left, up-right, up-left. Frames: 0 standing, 1 and 2 the stride's contacts, 3 standing
(blink slot), 4 a wave, 5-10 the stride's in-betweens, 11 sitting astride a Pokemon.
Previews: an animated clip per trainer (walking in all eight directions on the map's grass, twice the game's size,
with the game's own size beside it) and one with all five together."""
import pathlib
from PIL import Image, ImageDraw

SP = pathlib.Path(__file__).parent
FR = SP / 'v3' / 'frames'
OUT = SP / 'v3' / 'sheets'
OUT.mkdir(parents=True, exist_ok=True)
GRASS = Image.open(r'C:\Users\jolhi\Personal Claude Code\marcuru-rs\static\wild-art\f_tall_grass.webp').convert('RGBA')
CAST = [('kai', 'Kai Arden', 0.85), ('coral', 'Coral Vey', 1.05), ('tobin', 'Tobin Marsh', 1.2), ('wren', 'Sister Wren', 1.2), ('hale', 'Professor Hale Oduya', 1.2)]
ROWS = [('down', 'front', False), ('up', 'back', False), ('left', 'side', True), ('right', 'side', False),
        ('down-right', 'quarter', False), ('down-left', 'quarter', True), ('up-right', 'back', False), ('up-left', 'back', True)]
CYCLE = [1, 5, 6, 7, 2, 8, 9, 10]
LABEL = {'down': 'Down', 'up': 'Up', 'left': 'Left', 'right': 'Right', 'down-right': 'Down-Right', 'down-left': 'Down-Left', 'up-right': 'Up-Right', 'up-left': 'Up-Left'}


def small(im, w, h):
    """Shrinks with premultiplied alpha so edges stay clean."""
    return im.convert('RGBa').resize((w, h), Image.LANCZOS).convert('RGBA')


def fit(im):
    """From the 320 x 400 render to the 256 x 320 frame: cropped round the feet; shrunk a little only if the pose
    would not fit (a raised hand, arms spread), keeping the feet on the ground and centred."""
    bb = im.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()
    W, H = im.size                      # 320 x 400; the ground is the bottom row, the centre is x = 160
    need_w = max(160 - bb[0], bb[2] - 160) * 2 + 10 if bb else 0
    need_h = (H - bb[1]) + 6 if bb else 0
    f = min(1.0, 256 / max(1, need_w), 320 / max(1, need_h))
    if f < 1.0:
        im = im.convert('RGBa').resize((round(W * f), round(H * f)), Image.LANCZOS).convert('RGBA')
        W, H = im.size
    out = Image.new('RGBA', (256, 320))
    out.alpha_composite(im, (128 - W // 2, 320 - H))
    return out


def tile(w, h):
    bg = Image.new('RGBA', (w, h))
    for y in range(0, h, GRASS.height):
        for x in range(0, w, GRASS.width):
            bg.alpha_composite(GRASS, (x, y))
    return bg


report = []
for cid, name, cyc in CAST:
    sheet = Image.new('RGBA', (64 * 12, 80 * 8), (0, 0, 0, 0))
    frames = {}
    for r, (d, view, mir) in enumerate(ROWS):
        for k in range(12):
            im = fit(Image.open(FR / cid / f'{view}-{k:02d}.png').convert('RGBA'))
            if mir:
                im = im.transpose(Image.FLIP_LEFT_RIGHT)
            fr = small(im, 64, 80)
            sheet.alpha_composite(fr, (k * 64, r * 80))
            frames[(d, k)] = (im, fr)
    sheet.save(OUT / f'{cid}.png')
    # checks: the figure stays inside its frame and stands on the bottom edge in every walking frame
    edge_touch, feet = 0, []
    for r in range(8):
        for k in range(12):
            a = sheet.crop((k * 64, r * 80, k * 64 + 64, r * 80 + 80)).getchannel('A').point(lambda v: 255 if v > 40 else 0)
            bb = a.getbbox()
            if bb and (bb[0] == 0 or bb[2] == 64 or bb[1] == 0):
                edge_touch += 1
            if bb and k in CYCLE:
                feet.append(bb[3])
    report.append((cid, edge_touch, min(feet), max(feet)))
    # the preview: eight panels walking, then the game's size
    S = 2
    PW, PH = 64 * S + 24, 80 * S + 34
    W, H = PW * 4, PH * 2 + 60
    gif = []
    n = 24
    for t in range(n):
        f = CYCLE[t % 8]
        canvas = tile(W, H)
        d2 = ImageDraw.Draw(canvas)
        for i, (d, view, mir) in enumerate(ROWS):
            x0, y0 = (i % 4) * PW, (i // 4) * PH
            big = small(frames[(d, f)][0], 64 * S, 80 * S)
            canvas.alpha_composite(big, (x0 + 12, y0 + 6))
            d2.rectangle([x0 + 8, y0 + 80 * S + 8, x0 + PW - 8, y0 + PH - 4], fill=(20, 28, 48, 200))
            d2.text((x0 + 14, y0 + 80 * S + 11), LABEL[d], fill=(240, 244, 255), font_size=15)
        # the real size, as on the map
        d2.rectangle([0, H - 60, W, H], fill=(20, 28, 48, 230))
        d2.text((10, H - 44), f'{name}  ·  Game Size:', fill=(240, 244, 255), font_size=16)
        for i, (d, _, _) in enumerate(ROWS):
            canvas.alpha_composite(frames[(d, f)][1].resize((32, 40), Image.LANCZOS), (250 + i * 40, H - 50))
        gif.append(canvas.convert('RGB'))
    gif[0].save(OUT / f'{cid}-walk.webp', save_all=True, append_images=gif[1:], duration=int(cyc / 8 * 1000), loop=0, quality=88, method=4)

# all five together, walking down then right then up then left, with a wave and a ride at the end
n_dir = [('down', 16), ('right', 16), ('up', 16), ('left', 16)]
cells = []
for d, n in n_dir:
    for t in range(n):
        cells.append((d, CYCLE[t % 8]))
cells += [('down', 4)] * 6 + [('down', 11)] * 6
W, H = 5 * 170, 250
gif = []
fr_cache = {}
for d, f in cells:
    canvas = tile(W, H)
    d2 = ImageDraw.Draw(canvas)
    for i, (cid, name, cyc) in enumerate(CAST):
        view = {'down': 'front', 'up': 'back', 'left': 'side', 'right': 'side'}[d]
        key = (cid, view, f, d == 'left')
        if key not in fr_cache:
            im = fit(Image.open(FR / cid / f'{view}-{f:02d}.png').convert('RGBA'))
            if d == 'left':
                im = im.transpose(Image.FLIP_LEFT_RIGHT)
            fr_cache[key] = small(im, 128, 160)
        canvas.alpha_composite(fr_cache[key], (i * 170 + 21, 20))
        d2.rectangle([i * 170 + 6, 196, i * 170 + 164, 236], fill=(20, 28, 48, 210))
        d2.text((i * 170 + 12, 206), name.replace('Professor ', 'Prof. '), fill=(240, 244, 255), font_size=14)
    gif.append(canvas.convert('RGB'))
gif[0].save(OUT / 'all-five.webp', save_all=True, append_images=gif[1:], duration=120, loop=0, quality=88, method=4)

# the sheets themselves at twice the size, on grass, for a look
rows = []
for cid, name, _ in CAST:
    sh = Image.open(OUT / f'{cid}.png')
    big = sh.resize((sh.width * 2 // 2, sh.height * 2 // 2), Image.NEAREST)
    bg = tile(big.width, big.height)
    bg.alpha_composite(big)
    rows.append(bg)
print('\n'.join(f'{c}: frames touching an edge {e}; feet bottom {a}-{b} (80 = on the ground)' for c, e, a, b in report))
