# Release 40 (the owner, 26 Nov 2026: "deploy that together with the train"): the Voltaris LRT made from the approved
# second-round designs (lrt2.py): the three stations' fronts on the street (each in the style of its approved inside:
# West Gate heritage brick, Central glass, Bayfront by the sea), the train seen from the side for the line, a pier in
# its slim garden bed, and the four insides as room pictures (the approved panels, without the size figure).
#   python lrt3.py <work dir>       (writes the station designs for export_buildings.py, the sprites, the room pictures)
import sys, json, pathlib, subprocess
from PIL import Image
sys.path.insert(0, str(pathlib.Path(__file__).parent))
import buildings as A
from buildings import sh
from buildings25 import box
import buildings_e as E
import lrt as L
import lrt2 as L2
import garden as GD
from props import DEFS
from props2 import DEFS2
import props6 as P6

HERE = pathlib.Path(__file__).parent
OUT = HERE.parents[1] / 'static' / 'wild-art'
ST = A.ST

def station(theme):
    """A station's front on the street: the hall with its name over the doors, the stair tower rising behind it to the
    line, the LRT roundel."""
    name, wall, tint, rk, rm, rt, bg = {
        'west': ('WEST GATE STATION', 'brick', '#a8503a', 'flat', 'stucco', '#7a3a28', '#2a4a3a'),
        'central': ('CENTRAL STATION', 'glass', '#5a7a98', 'flat', 'metal', '#c8ccd2', '#1e4a9a'),
        'bay': ('BAYFRONT STATION', 'panel', '#eef4f8', 'flat', 'stucco', '#2a8aa8', '#2a8aa8'),
    }[theme]
    s, Wp, Hp = E.shopE(7, name, bg, wall, tint, None, rk, rm, rt, 500 + len(theme), fg='#ffffff')
    # the stair tower behind, up to the line, glazed so the escalators show
    tw, tx = Wp * 0.34, Wp * 0.6
    tower = box(tx, -ST - 6, tw, 40, 150, sh(tint, 0.9) if theme != 'central' else '#7a98b8', top='#c8ccd2', side=sh(tint, 0.7))
    tower += ''.join(f'<path d="M{tx + 8} {-ST - 30 - k * 22} L{tx + tw - 8} {-ST - 52 - k * 22}" stroke="#2a2e34" stroke-width="3" opacity=".55"/>' for k in range(5))
    tower += f'<rect x="{tx + 6}" y="{-ST - 150}" width="{tw - 12}" height="120" fill="#a8d0ec" opacity=".35"/>'
    # the roundel: a blue ring, a white bar, LRT
    rx, ry = Wp * 0.16, -ST - 34
    roundel = f'<circle cx="{rx}" cy="{ry}" r="22" fill="#ffffff" stroke="{L.BLUE}" stroke-width="8"/><rect x="{rx - 30}" y="{ry - 7}" width="60" height="14" fill="{L.BLUE}"/><text x="{rx}" y="{ry + 5}" text-anchor="middle" font-family="Arial Black" font-size="11" fill="#fff">LRT</text>'
    return tower + s + roundel, Wp, Hp

def pier():
    """A strong pier in its slim garden bed (approved), seen from the street; its top meets the deck."""
    rng = __import__('random').Random(5)
    def bed(part):
        w, d, lip, yb, px = 150, 46, 12, 0, 0; x0, x1 = -w / 2, w / 2; out = ''
        SKY = ['#ff6a8a', '#ffd24a', '#ffffff', '#9ac8ff', '#ff9a4a']
        if part == 'back':
            out += f'<rect x="{x0}" y="{yb - d}" width="{w}" height="{d}" rx="5" fill="#c4c8ce" stroke="#98a0a8" stroke-width="1.2"/><rect x="{x0 + 5}" y="{yb - d + 5}" width="{w - 10}" height="{d - lip - 4}" rx="3" fill="#3e3228"/>'
            for x in range(int(x0) + 14, int(x1) - 8, 18):
                if abs(x) < 30: continue
                out += GD.plant(x, yb - d + 16, SKY, rng).replace('stroke-width="3"', 'stroke-width="2"')
        else:
            for x in range(int(x0) + 16, int(x1) - 8, 20): out += GD.plant(x, yb - lip - 2, SKY, rng).replace('stroke-width="3"', 'stroke-width="2"')
            out += f'<rect x="{x0}" y="{yb - lip}" width="{w}" height="{lip}" fill="#c4c8ce" stroke="#98a0a8" stroke-width="1.2"/><rect x="{x0 - 2}" y="{yb - lip - 3}" width="{w + 4}" height="5" rx="2" fill="#e8ebee"/>'
        return out
    H = 230
    col = box(-26, -12, 52, H - 12, 34, '#c8ccd2', top='#dcdfe4', side='#9aa0a8') + f'<path d="M-26 -12 L-26 {-H + 4}" stroke="#e8ecf0" stroke-width="3"/>'
    cap = box(-56, -H + 20, 112, 30, 50, '#c8ccd2', top='#dcdfe4', side='#9aa0a8')
    return bed('back') + box(-40, 0, 80, 12, 50, '#b8bcc2', top='#c8ccd2') + col + cap + bed('front')

def no_ash(f):
    def g():
        old = L2.ash; L2.ash = lambda *a, **k: ''
        try: return f()
        finally: L2.ash = old
    return g

ROOMS = [('r_lrt_west', no_ash(L2.p_westgate)), ('r_lrt_central', no_ash(L2.p_central)), ('r_lrt_bay', no_ash(L2.p_bayfront)), ('r_lrt_train', no_ash(L2.p_inside_train))]

if __name__ == '__main__':
    work = pathlib.Path(sys.argv[1]); work.mkdir(parents=True, exist_ok=True)
    defs = DEFS.replace('</defs>', DEFS2 + P6.DEFS6 + '</defs>')
    # the sprites: the train (two cars, side on) and the pier
    items = [['x_lrt_train', L.train(0, 0, 2)], ['x_lrt_pier', pier()]]
    (work / 'lrt_in.json').write_text(json.dumps({'defs': defs, 'items': items}), encoding='utf-8')
    subprocess.run(['node', str(HERE / 'export_sprites.mjs'), str(work / 'lrt_in.json'), str(work / 'lrt')], check=True)
    idx = json.loads((OUT / 'index.json').read_text()); new = json.loads((work / 'lrt' / 'index.json').read_text())
    for k, v in new.items():
        Image.open(work / 'lrt' / f'{k}.png').convert('RGBA').save(OUT / f's_{k}.webp', 'WEBP', quality=86, method=6); idx[k] = v
    (OUT / 'index.json').write_text(json.dumps(idx, separators=(',', ':')))
    # the rooms: each approved panel, its view box -20 -330 1440 700, at one picture pixel a drawing unit (64 a square)
    html = '<body style="margin:0">' + ''.join(f'<svg id="{n}" xmlns="http://www.w3.org/2000/svg" width="1408" height="704" viewBox="-20 -330 1408 704">{defs}<rect x="-20" y="-330" width="1408" height="704" fill="#241e1a"/>{f()}</svg>' for n, f in ROOMS) + '</body>'
    (work / 'rooms.html').write_text(html, encoding='utf-8')
    subprocess.run(['node', str(HERE / 'shot_svgs.mjs'), str(work / 'rooms.html'), str(work)], check=True)
    for n, _ in ROOMS: Image.open(work / f'{n}.png').convert('RGB').save(OUT / f'{n}.webp', 'WEBP', quality=88, method=6)
    print('lrt sprites', list(new), 'rooms', [n for n, _ in ROOMS])
