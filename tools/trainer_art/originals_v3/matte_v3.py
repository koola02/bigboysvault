"""Clean cut-outs of the five original trainers (marcuru-rs/v3 characters) with an anime-character matting model:
1. the whole sheet is matted once to find the figures (the four tallest pieces, left to right: front, three-quarter,
   side, back; titles, labels, guide lines and floor shadows are not characters, so the model leaves them out);
2. each figure is matted again on its own, padded crop at full resolution, for a crisp edge;
3. only the figure's own piece is kept (specks and stray bits go), and edges keep their soft alpha.
Writes v3/clean/<id>/<view>.png and a check sheet on a dark and a light backdrop."""
import sys, pathlib
import numpy as np
from PIL import Image
from scipy import ndimage
from rembg import remove, new_session

SP = pathlib.Path(__file__).parent
SRC = pathlib.Path(r'C:\Users\jolhi\Personal Claude Code\marcuru-rs\v3 characters')
OUT = SP / 'v3' / 'clean'
CAST = {'kai': 'kai arden.jpg', 'coral': 'coral vey.jpg', 'tobin': 'tobin marsh.jpg', 'wren': 'sister wren.jpg', 'hale': 'professor hale.jpg'}
VIEWS = ['front', 'quarter', 'side', 'back']
find_session = new_session('isnet-anime')        # finds the figures on the whole sheet
cut_session = new_session('birefnet-general-lite')  # cuts each figure out (best on legs, shoes and white clothes)


def matte(img, session=None):
    return np.asarray(remove(img, session=session or cut_session).getchannel('A'), dtype=np.uint8)


def keep_main(alpha):
    """Keeps the biggest piece and anything touching it; drops loose specks."""
    solid = alpha > 24
    lab, n = ndimage.label(solid, structure=np.ones((3, 3)))
    if n == 0:
        return alpha
    sizes = ndimage.sum(solid, lab, range(1, n + 1))
    big = int(np.argmax(sizes)) + 1
    keep = np.isin(lab, [i + 1 for i, s in enumerate(sizes) if i + 1 == big or s >= sizes.max() * 0.04])
    grown = ndimage.binary_dilation(keep, iterations=2)
    return np.where(grown, alpha, 0).astype(np.uint8)


for cid, fname in CAST.items():
    if len(sys.argv) > 1 and cid not in sys.argv[1:]:
        continue
    sheet = Image.open(SRC / fname).convert('RGB')
    W, H = sheet.size
    a = matte(sheet, find_session)
    lab, n = ndimage.label(a > 64, structure=np.ones((3, 3)))
    objs = ndimage.find_objects(lab)
    pieces = []
    for i, sl in enumerate(objs):
        h = sl[0].stop - sl[0].start
        if h > H * 0.3:
            pieces.append((sl[1].start, sl[1].stop, sl[0].start, sl[0].stop, i + 1))
    # pieces of one figure (a detached hand, say) join the figure they overlap
    pieces.sort()
    figs = []
    for x0, x1, y0, y1, idx in pieces:
        if figs and min(figs[-1][1], x1) - max(figs[-1][0], x0) > 0.3 * min(x1 - x0, figs[-1][1] - figs[-1][0]):
            f = figs[-1]; figs[-1] = (min(f[0], x0), max(f[1], x1), min(f[2], y0), max(f[3], y1))
        else:
            figs.append((x0, x1, y0, y1))
    print(cid, 'figures', len(figs), [(f[0], f[1]) for f in figs])
    if len(figs) != 4:
        print('  !! expected 4 figures')
    (OUT / cid).mkdir(parents=True, exist_ok=True)
    for view, (x0, x1, y0, y1) in zip(VIEWS, figs):
        pw, ph = int((x1 - x0) * 0.25) + 8, int((y1 - y0) * 0.05) + 8
        box = (max(0, x0 - pw), max(0, y0 - ph), min(W, x1 + pw), min(H, y1 + ph))
        crop = sheet.crop(box)
        al = keep_main(matte(crop))
        rgba = crop.convert('RGBA')
        rgba.putalpha(Image.fromarray(al))
        bb = Image.fromarray(al).point(lambda v: 255 if v > 8 else 0).getbbox()
        rgba = rgba.crop((max(0, bb[0] - 6), max(0, bb[1] - 6), min(rgba.width, bb[2] + 6), min(rgba.height, bb[3] + 2)))
        rgba.save(OUT / cid / f'{view}.png')
    print('  ok')

# a check sheet: every cut-out on a dark and on a light backdrop
rows = []
for cid in CAST:
    ims = [Image.open(OUT / cid / f'{v}.png') for v in VIEWS if (OUT / cid / f'{v}.png').exists()]
    if not ims:
        continue
    Hm = max(i.height for i in ims); sc = 420 / Hm
    ims = [i.resize((max(1, int(i.width * sc)), max(1, int(i.height * sc))), Image.LANCZOS) for i in ims]
    for bg in ((34, 40, 64, 255), (250, 250, 250, 255)):
        row = Image.new('RGBA', (1400, 440), bg)
        for j, i in enumerate(ims):
            row.alpha_composite(i, (30 + j * 345 + (300 - i.width) // 2, 430 - i.height))
        rows.append(row)
s = Image.new('RGBA', (1400, 440 * len(rows)))
for k, r in enumerate(rows):
    s.paste(r, (0, 440 * k))
s.convert('RGB').resize((1050, 330 * len(rows))).save(SP / 'v3-clean-check.jpg', quality=88)
print('done')
