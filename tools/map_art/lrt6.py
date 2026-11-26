"""Release 44 design sheets, third round (the owner, 27 Nov 2026: cover option 1 and the train approved; "train station -
major rework - its still looking like not connected to the line - its base should appear on the same line as the base
of the rail pillars"; "The inside still uses old designs. I always tell you to reuse our approved designs, if non
existing create a new modern decor designs"; "send me the look of the railway without the train inside the train
station"; "Show me the proposed designs first of the train cars each stations and the look outside").

Drawn at the game's own scale times four (a square 64 pixels): the approved pictures are used as they are (floors,
benches, plants, columns, counters, vending machines, bins, lamps, signs, the line's piers, the townspeople); only what
the approved sets do not have is drawn new here in the same modern style (ticket gates, ticket machines, departure
screens, the platform edge, the track, the station buildings). The approved train (lrt5.py) and cover (option 1).
Run: python tools/map_art/lrt6.py <out.html>   then   node tools/map_art/shot_svgs.mjs <out.html> <out dir>
"""
import base64, io, json, pathlib, sys
from PIL import Image
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from lrt5 import DEFS as DEFS5, car, pantograph, train

ROOT = pathlib.Path(__file__).resolve().parents[2]
ART = ROOT / 'static' / 'wild-art'
PEOPLE = ROOT / 'static' / 'wild-people'
INDEX = json.load(open(ART / 'index.json'))
_uri = {}

def uri(path, crop=None):
    k = (str(path), crop)
    if k not in _uri:
        im = Image.open(path).convert('RGBA')
        if crop: im = im.crop(crop)
        b = io.BytesIO(); im.save(b, 'PNG'); _uri[k] = 'data:image/png;base64,' + base64.b64encode(b.getvalue()).decode()
    return _uri[k]

def spr(key, x, y, s=1.0, flip=False):
    """An approved sprite with its foot at (x, y) (the game draws it the same way)."""
    w, h, ax, ay = INDEX[key][:4]
    tr = f' transform="translate({2*x},0) scale(-1,1)"' if flip else ''
    return f'<image href="{uri(ART / ("s_" + key + ".webp"))}" x="{x-ax*s}" y="{y-ay*s}" width="{w*s}" height="{h*s}"{tr}/>'

def guy(look, x, y, row=0, frame=0, s=1.0):
    """A townsperson (the game's own sheet, 64 x 80 a frame here), feet at (x, y). row: 0 down, 1 up, 2 left, 3 right."""
    u = uri(PEOPLE / f'{look}.png', (frame * 64, row * 80, frame * 64 + 64, row * 80 + 80))
    return f'<ellipse cx="{x}" cy="{y-2}" rx="{18*s}" ry="{6*s}" fill="rgba(0,0,0,.22)"/><image href="{u}" x="{x-32*s}" y="{y-78*s}" width="{64*s}" height="{80*s}"/>'

def floor(tex, x, y, w, h, rep=256, pid=None):
    pid = pid or f'pat_{tex}_{rep}'
    return (f'<defs><pattern id="{pid}" width="{rep}" height="{rep}" patternUnits="userSpaceOnUse" x="{x}" y="{y}"><image href="{uri(ART / (tex + ".webp"))}" width="{rep}" height="{rep}"/></pattern></defs>'
            f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="url(#{pid})"/>')

PLANT_DEFS = """
<linearGradient id="potStone" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#4c4f52"/><stop offset=".45" stop-color="#6f7376"/><stop offset="1" stop-color="#3c3f42"/></linearGradient>
<linearGradient id="potConc" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#aaa59c"/><stop offset=".45" stop-color="#cfc9bf"/><stop offset="1" stop-color="#9a958c"/></linearGradient>
<linearGradient id="potBlack" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#232527"/><stop offset=".4" stop-color="#45484b"/><stop offset="1" stop-color="#1c1e20"/></linearGradient>
<linearGradient id="trough" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a7258"/><stop offset="1" stop-color="#6a5644"/></linearGradient>
<linearGradient id="leafA" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2f5a2c"/><stop offset=".5" stop-color="#4f8a43"/><stop offset="1" stop-color="#2a4f27"/></linearGradient>
<linearGradient id="leafB" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6c9b4e"/><stop offset="1" stop-color="#3b6a32"/></linearGradient>
<radialGradient id="olive" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="#a9b88a"/><stop offset=".55" stop-color="#7f9466"/><stop offset="1" stop-color="#58704a"/></radialGradient>
"""
DEFS = DEFS5.replace('</defs>', PLANT_DEFS + '''
<linearGradient id="frost" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="rgba(232,238,240,.78)"/><stop offset="1" stop-color="rgba(205,214,218,.62)"/></linearGradient>
<linearGradient id="gate" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5d646b"/><stop offset=".5" stop-color="#8c949b"/><stop offset="1" stop-color="#4f555b"/></linearGradient>
<linearGradient id="gateTop" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c7ccd0"/><stop offset="1" stop-color="#9aa1a6"/></linearGradient>
<linearGradient id="ballast" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6b665e"/><stop offset=".5" stop-color="#7a746b"/><stop offset="1" stop-color="#625d56"/></linearGradient>
<linearGradient id="rail" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8d9398"/><stop offset=".5" stop-color="#e4e7ea"/><stop offset="1" stop-color="#7d8388"/></linearGradient>
<linearGradient id="carpetN" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c9bfb0"/><stop offset="1" stop-color="#bcb1a1"/></linearGradient>
<pattern id="carpetW" width="10" height="10" patternUnits="userSpaceOnUse"><rect width="10" height="10" fill="url(#carpetN)"/><path d="M0 5H10M5 0V10" stroke="rgba(255,255,255,.07)" stroke-width="2"/></pattern>
<linearGradient id="travertine" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d8cfbf"/><stop offset="1" stop-color="#c3b9a8"/></linearGradient>
<linearGradient id="bronze" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6e5a44"/><stop offset=".5" stop-color="#a88c6a"/><stop offset="1" stop-color="#5e4c3a"/></linearGradient>
</defs>''')

# ------------------------------------------------------------------ new modern planters (the owner, 27 Nov 2026: "The
# potted plants inside and outside are still old designs"): matte stone and concrete, clean shapes, plants drawn leaf by
# leaf with light and shade


def _shadow(x, y, rx):
    return f'<ellipse cx="{x}" cy="{y}" rx="{rx}" ry="{rx*0.28}" fill="rgba(0,0,0,.22)"/>'

def planter_snake(x, y, s=1.0):
    """A tall tapered stone planter with snake plant: upright pointed leaves, yellow-edged."""
    o = [_shadow(x, y, 30 * s), f'<path d="M{x-22*s},{y-62*s} L{x+22*s},{y-62*s} L{x+17*s},{y} L{x-17*s},{y} Z" fill="url(#potStone)"/>',
         f'<rect x="{x-24*s}" y="{y-66*s}" width="{48*s}" height="{6*s}" rx="{2*s}" fill="#5d6164"/><rect x="{x-24*s}" y="{y-66*s}" width="{48*s}" height="{2*s}" fill="rgba(255,255,255,.25)"/>']
    for dx, h, lean in ((-14, 70, -8), (-6, 96, -3), (2, 110, 2), (10, 88, 6), (16, 66, 10), (-1, 78, -1)):
        bx, by = x + dx * s, y - 64 * s
        o.append(f'<path d="M{bx-5*s},{by} Q{bx-6*s+lean*s*0.3},{by-h*s*0.6} {bx+lean*s},{by-h*s} Q{bx+5*s+lean*s*0.3},{by-h*s*0.55} {bx+5*s},{by} Z" fill="url(#leafA)" stroke="#c9c46a" stroke-width="{1.3*s}"/>')
        o.append(f'<path d="M{bx},{by} Q{bx+lean*s*0.2},{by-h*s*0.5} {bx+lean*s*0.9},{by-h*s*0.92}" stroke="rgba(190,220,160,.45)" stroke-width="{1.2*s}" fill="none"/>')
    return ''.join(o)

def planter_olive(x, y, s=1.0):
    """A square pale-concrete planter with a small olive tree: a slim trunk, an airy grey-green crown."""
    o = [_shadow(x, y, 36 * s), f'<rect x="{x-28*s}" y="{y-44*s}" width="{56*s}" height="{44*s}" rx="{3*s}" fill="url(#potConc)"/>',
         f'<rect x="{x-30*s}" y="{y-48*s}" width="{60*s}" height="{6*s}" rx="{2*s}" fill="#d9d4cb"/><rect x="{x-24*s}" y="{y-46*s}" width="{48*s}" height="{3*s}" fill="#6a5a48"/>',
         f'<path d="M{x-2*s},{y-46*s} C{x-6*s},{y-80*s} {x+6*s},{y-96*s} {x+1*s},{y-118*s}" stroke="#6b5a48" stroke-width="{5*s}" fill="none"/>',
         f'<path d="M{x},{y-92*s} C{x+10*s},{y-104*s} {x+18*s},{y-110*s} {x+24*s},{y-124*s}" stroke="#6b5a48" stroke-width="{3*s}" fill="none"/>']
    for cx, cy, r in ((0, -134, 30), (-22, -122, 22), (22, -126, 22), (-8, -152, 20), (14, -150, 18), (2, -112, 18)):
        o.append(f'<ellipse cx="{x+cx*s}" cy="{y+cy*s}" rx="{r*s}" ry="{r*0.82*s}" fill="url(#olive)"/>')
    for k in range(18):   # leaf flecks: light on the top left, shade below
        fx, fy = x + ((k * 37) % 56 - 28) * s, y + (-160 + (k * 23) % 60) * s
        o.append(f'<ellipse cx="{fx}" cy="{fy}" rx="{4*s}" ry="{1.6*s}" fill="{"#c3cfa6" if k % 3 == 0 else "#4e6440"}" transform="rotate({(k*41)%180} {fx} {fy})"/>')
    return ''.join(o)

def planter_fig(x, y, s=1.0):
    """A round matte black pot with a fiddle-leaf fig: big glossy leaves on a straight stem."""
    o = [_shadow(x, y, 30 * s), f'<path d="M{x-24*s},{y-48*s} L{x+24*s},{y-48*s} Q{x+24*s},{y} {x},{y} Q{x-24*s},{y} {x-24*s},{y-48*s} Z" fill="url(#potBlack)"/>',
         f'<ellipse cx="{x}" cy="{y-48*s}" rx="{24*s}" ry="{6*s}" fill="#2e3134"/><ellipse cx="{x}" cy="{y-48*s}" rx="{20*s}" ry="{4*s}" fill="#4a3c30"/>',
         f'<path d="M{x},{y-50*s} L{x+2*s},{y-140*s}" stroke="#5e5040" stroke-width="{4*s}"/>']
    for k, (lx, ly, a) in enumerate(((-18, -70, -40), (18, -80, 40), (-20, -98, -30), (20, -108, 35), (-14, -124, -20), (14, -136, 20), (0, -150, 0))):
        cx, cy = x + lx * s, y + ly * s
        o.append(f'<g transform="rotate({a} {cx} {cy})"><ellipse cx="{cx}" cy="{cy}" rx="{11*s}" ry="{17*s}" fill="url(#leafB)"/><path d="M{cx},{cy+16*s} L{cx},{cy-15*s}" stroke="#a8c88a" stroke-width="{1.2*s}"/><ellipse cx="{cx-4*s}" cy="{cy-6*s}" rx="{3*s}" ry="{6*s}" fill="rgba(255,255,255,.18)"/></g>')
    return ''.join(o)

def planter_trough(x, y, w=150, s=1.0):
    """A long low planter in warm wood slats with ornamental grasses and small flowers."""
    o = [f'<ellipse cx="{x+w/2}" cy="{y}" rx="{w*0.55}" ry="{8*s}" fill="rgba(0,0,0,.2)"/>', f'<rect x="{x}" y="{y-34*s}" width="{w}" height="{34*s}" rx="{3*s}" fill="url(#trough)"/>']
    for k in range(int(x) + 8, int(x + w) - 4, 10):
        o.append(f'<rect x="{k}" y="{y-34*s}" width="1.5" height="{34*s}" fill="rgba(0,0,0,.18)"/>')
    o.append(f'<rect x="{x-2}" y="{y-38*s}" width="{w+4}" height="{5*s}" rx="2" fill="#9a8068"/>')
    for k in range(int(w / 6)):
        gx = x + 6 + k * 6; h = (26 + (k * 13) % 22) * s; lean = ((k * 7) % 9 - 4) * s
        o.append(f'<path d="M{gx},{y-36*s} Q{gx+lean*0.4},{y-36*s-h*0.6} {gx+lean*2},{y-36*s-h}" stroke="{"#7c9a52" if k % 2 else "#5f7f40"}" stroke-width="{2.2*s}" fill="none"/>')
    for k in range(int(w / 22)):
        o.append(f'<circle cx="{x+12+k*22}" cy="{y-46*s-(k%3)*6}" r="{3.2*s}" fill="{["#e9d28a","#d8a8c0","#f2efe8"][k%3]}"/>')
    return ''.join(o)

# ------------------------------------------------------------------ new modern decor (none in the approved sets)
def ticket_gate(x, y):
    """A ticket scanner: a solid steel cabinet from the floor up, its reader lit, glass paddles at its sides; (x, y) its foot."""
    return (f'<ellipse cx="{x}" cy="{y}" rx="30" ry="8" fill="rgba(0,0,0,.2)"/>'
            f'<rect x="{x-20}" y="{y-92}" width="40" height="92" rx="5" fill="url(#gate)"/>'
            f'<rect x="{x-20}" y="{y-92}" width="40" height="20" rx="5" fill="url(#gateTop)"/>'
            f'<rect x="{x-12}" y="{y-88}" width="24" height="9" rx="2" fill="#1c2228"/><rect x="{x-10}" y="{y-86}" width="20" height="5" rx="1" fill="#6ad08a"/>'
            f'<rect x="{x-16}" y="{y-62}" width="32" height="5" fill="#2e3439"/><rect x="{x-6}" y="{y-50}" width="12" height="16" rx="2" fill="#3a8fd6" opacity=".85"/>'
            f'<path d="M{x+20},{y-60} q22,0 26,10 l0,10 q-4,-8 -26,-8 z" fill="rgba(200,220,232,.75)" stroke="#9fb0bb"/>'
            f'<path d="M{x-20},{y-60} q-22,0 -26,10 l0,10 q4,-8 26,-8 z" fill="rgba(200,220,232,.75)" stroke="#9fb0bb"/>')

def ticket_machine(x, y):
    return (f'<ellipse cx="{x}" cy="{y}" rx="34" ry="8" fill="rgba(0,0,0,.2)"/>'
            f'<rect x="{x-28}" y="{y-128}" width="56" height="128" rx="6" fill="#4a5662"/><rect x="{x-28}" y="{y-128}" width="56" height="14" rx="6" fill="#6b7884"/>'
            f'<rect x="{x-20}" y="{y-108}" width="40" height="34" rx="3" fill="#9fc5dc"/><rect x="{x-20}" y="{y-108}" width="40" height="8" fill="#e9c75a"/>'
            f'<rect x="{x-14}" y="{y-64}" width="28" height="6" rx="2" fill="#20282f"/><rect x="{x-10}" y="{y-48}" width="20" height="12" rx="2" fill="#20282f"/><rect x="{x-6}" y="{y-44}" width="12" height="4" fill="#e9c75a"/>'
            f'<text x="{x}" y="{y-116}" text-anchor="middle" font-family="Arial" font-size="8" font-weight="700" fill="#fff">TICKETS</text>')

def screen(x, y, w=200, h=64, title='DEPARTURES', lines=(('Bayfront', 'Now'), ('West Gate', '4 min'))):
    o = [f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="4" fill="url(#screen)" stroke="#5a5e64" stroke-width="3"/><text x="{x+10}" y="{y+18}" font-family="Arial" font-size="12" font-weight="700" fill="#e9c75a">{title}</text>']
    for k, (a, b) in enumerate(lines):
        o.append(f'<text x="{x+10}" y="{y+36+k*16}" font-family="Arial" font-size="11" fill="#e6e6e6">{a}</text><text x="{x+w-10}" y="{y+36+k*16}" text-anchor="end" font-family="Arial" font-size="11" fill="#7ad08f">{b}</text>')
    return ''.join(o)

def wall_clock(x, y):
    return f'<circle cx="{x}" cy="{y}" r="22" fill="#f4f1ea" stroke="#3c4148" stroke-width="4"/><path d="M{x},{y} v-13 M{x},{y} h9" stroke="#3c4148" stroke-width="3"/>'

def track(x, y, w, h, with_train):
    """The track along the right edge (north to south): ballast, sleepers, two rails; and the train (approved), or not."""
    o = [f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="url(#ballast)"/>']
    for yy in range(int(y) + 4, int(y + h), 22):
        o.append(f'<rect x="{x+18}" y="{yy}" width="{w-36}" height="10" rx="2" fill="#5a4f44"/><rect x="{x+18}" y="{yy}" width="{w-36}" height="3" fill="#6e6255"/>')
    for rx in (x + 44, x + w - 52):
        o.append(f'<rect x="{rx}" y="{y}" width="8" height="{h}" fill="url(#rail)"/>')
    for yy in range(int(y) + 40, int(y + h), 160):
        o.append(f'<rect x="{x+w/2-14}" y="{yy}" width="28" height="6" rx="2" fill="#3e4348"/>')   # the rail's fastenings and a sensor
    if with_train:   # the approved train, seen from above: its roof with the units and the arms, the doors open to the platform
        tx, tw = x + 10, w - 20
        o.append(f'<rect x="{tx+5}" y="{y+6}" width="{tw}" height="{h-12}" rx="24" fill="rgba(0,0,0,.25)"/>')
        o.append(f'<rect x="{tx}" y="{y}" width="{tw}" height="{h-14}" rx="24" fill="url(#roof)" stroke="#7f8689" stroke-width="3"/>')
        o.append(f'<rect x="{tx+12}" y="{y}" width="{tw-24}" height="{h-14}" fill="#c9cdcf"/><rect x="{tx+12}" y="{y}" width="8" height="{h-14}" fill="rgba(255,255,255,.45)"/>')
        for yy in (y + 40, y + h * 0.56):
            o.append(f'<rect x="{tx+26}" y="{yy}" width="{tw-52}" height="96" rx="6" fill="url(#roofUnit)" stroke="#8a9093"/><rect x="{tx+36}" y="{yy+12}" width="{tw-72}" height="34" rx="4" fill="rgba(0,0,0,.12)"/>')
        o.append(f'<rect x="{tx+8}" y="{y+h*0.46}" width="{tw-16}" height="18" fill="#2c3134"/>')
        o.append(f'<path d="M{tx+tw/2},{y+h*0.36} l-24,-18 l24,-18 l24,18 z M{tx+tw/2},{y+h*0.86} l-24,-18 l24,-18 l24,18 z" stroke="#3c4246" stroke-width="3" fill="none"/>')
        o.append(f'<rect x="{tx+10}" y="{y+8}" width="{tw-20}" height="5" fill="#5f6f5e"/><rect x="{tx+10}" y="{y+h-26}" width="{tw-20}" height="5" fill="#5f6f5e"/>')
        for yy in (y + h * 0.16, y + h * 0.34, y + h * 0.62, y + h * 0.8):   # its open doors, their light on the platform
            o.append(f'<rect x="{tx-6}" y="{yy}" width="10" height="66" fill="#2e3336"/><rect x="{x-96}" y="{yy}" width="90" height="66" fill="rgba(255,236,190,.14)"/>')
    return ''.join(o)

def platform_edge(x, y, h):
    o = [f'<rect x="{x-14}" y="{y}" width="14" height="{h}" fill="#e3c34a"/><rect x="{x-36}" y="{y}" width="20" height="{h}" fill="#d6be72" opacity=".6"/><rect x="{x-2}" y="{y}" width="6" height="{h}" fill="#8e8a82"/>']
    for yy in range(int(y) + 6, int(y + h), 11):
        o.append(f'<circle cx="{x-26}" cy="{yy}" r="2" fill="#b49e58"/>')
    return ''.join(o)

# ------------------------------------------------------------------ the inside, from the approved pictures
def sheet_inside(with_train):
    T = 64; cols, rows = 24, 12
    W, H = cols * T, rows * T + 120
    sid = 'lrt6_inside' + ('' if with_train else '_empty')
    o = [f'<svg id="{sid}" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="{W}" height="{H}" viewBox="0 0 {W} {H}">', DEFS]
    oy, wall_h = 56, 130
    ft, fb = oy + wall_h, oy + rows * T
    split, tx = 11 * T, 20 * T
    o.append(f'<rect width="{W}" height="{H}" fill="#2c2824"/>')
    o.append(floor('f_ceramic_tiles', 0, ft, split, fb - ft, rep=128))                  # the hall: the approved ceramic tiles, small
    o.append(f'<rect x="{0.5*T}" y="{ft+0.4*T}" width="{4.9*T}" height="{fb-ft-0.8*T}" rx="8" fill="url(#carpetW)"/><rect x="{0.5*T+8}" y="{ft+0.4*T+8}" width="{4.9*T-16}" height="{fb-ft-0.8*T-16}" rx="5" fill="none" stroke="rgba(110,92,72,.35)" stroke-width="3"/>')
    o.append(floor('f_concrete_pavers', split, ft, tx - split, fb - ft, rep=128))      # the platform: the approved concrete pavers, small
    o.append(track(tx, ft - 24, W - tx, fb - ft + 24, with_train))
    o.append(platform_edge(tx, ft, fb - ft))
    things = []   # (foot y, svg): drawn back to front
    # the hall: waiting benches in rows, plants, a coffee and snack corner, information, ticket machines, columns
    for ry, sitting in ((ft + 2.3 * T, [('villager1', 0), ('officeworker', 2)]), (ft + 3.8 * T, [('shopper2', 1)]), (ft + 5.3 * T, [('elder', 0), ('trainerf', 2)])):
        for k in range(3):
            bx = 1.3 * T + k * 1.55 * T
            things.append((ry, spr('p_park_bench', bx, ry)))
        for look, k in sitting:
            things.append((ry - 2, guy(look, 1.3 * T + k * 1.55 * T, ry - 6, 0, 0, 0.95)))
    for f, x, y in ((planter_snake, 0.45 * T, ft + 1.3 * T), (planter_olive, 5.6 * T, ft + 1.3 * T), (planter_fig, 5.6 * T, fb - 1.4 * T), (planter_snake, 10.3 * T, fb - 0.5 * T), (planter_olive, 10.3 * T, ft + 1.0 * T)):
        things.append((y, f(x, y)))
    things.append((fb - 0.3 * T, planter_trough(3.3 * T, fb - 0.3 * T, 150)))
    for key, x, y in (('p_litter_bin', 6.0 * T, ft + 4.2 * T), ('p_floor_lamp', 0.4 * T, fb - 0.3 * T)):
        things.append((y, spr(key, x, y)))
    # the coffee and snack corner (counter and shelf), a vending machine, its server
    things.append((fb - 1.6 * T, spr('p_vending_machine', 1.0 * T, fb - 1.6 * T)))
    things.append((fb - 0.7 * T, spr('p_mart_counter', 1.9 * T, fb - 0.7 * T)))
    things.append((fb - 1.35 * T, guy('vendor1', 2.0 * T, fb - 1.35 * T, 0, 0, 0.95)))
    things.append((fb - 1.6 * T, spr('p_vending_machine', 3.0 * T, fb - 1.6 * T)))
    # information: the desk with its screen, the attendant
    things.append((fb - 1.4 * T, guy('attendant', 7.0 * T, fb - 1.45 * T, 0, 0, 0.95)))
    things.append((fb - 0.9 * T, spr('p_mart_counter', 7.0 * T, fb - 0.9 * T)))
    things.append((fb - 0.6 * T, f'<rect x="{6.55*T}" y="{fb-2.25*T}" width="{0.9*T}" height="18" rx="3" fill="#3c4148"/><text x="{7.0*T}" y="{fb-2.25*T+13}" text-anchor="middle" font-family="Arial" font-size="10" font-weight="700" fill="#fff">INFORMATION</text>'))
    # ticket machines against the top wall, a queue at one
    for k in range(3):
        things.append((ft + 0.9 * T, ticket_machine(6.4 * T + k * 70, ft + 0.9 * T)))
    things.append((ft + 1.6 * T, guy('shopper1', 6.4 * T, ft + 1.6 * T, 1, 0, 0.95)))
    # the gate line: solid scanners, lanes between (passable), people passing
    gy = ft + 0.8 * T
    while gy < fb - 0.2 * T:
        things.append((gy, ticket_gate(split, gy))); gy += 1.45 * T
    things.append((ft + 3.0 * T, guy('jogger', split + 0.05 * T, ft + 3.05 * T, 3, 2, 0.95)))
    things.append((ft + 6.0 * T, guy('officeworker', split - 0.9 * T, ft + 6.0 * T, 3, 1, 0.95)))
    # the platform: benches back to back, columns, a vending machine, bins, people waiting at the doors
    for y in (ft + 2.4 * T, ft + 6.4 * T):
        things.append((y, spr('p_park_bench', split + 2.4 * T, y))); things.append((y + 4, spr('p_park_bench', split + 4.1 * T, y + 4)))
    for f, y in ((planter_fig, ft + 1.2 * T), (planter_snake, ft + 4.6 * T), (planter_olive, fb - 0.3 * T)):   # (release 44: the big pillars gone)
        things.append((y, f(split + 6.4 * T, y)))
    things.append((ft + 1.1 * T, spr('p_vending_machine', split + 0.9 * T, ft + 1.1 * T)))
    for y in (ft + 3.6 * T, fb - 1.2 * T):
        things.append((y, spr('p_litter_bin', split + 0.6 * T, y)))
    things.append((ft + 2.4 * T - 2, guy('trainerm', split + 2.4 * T, ft + 2.4 * T - 6, 0, 0, 0.95)))
    for look, y, row in (('villager2', ft + 1.9 * T, 3), ('skater', ft + 2.1 * T, 3), ('shopper2', ft + 5.6 * T, 3), ('hiker', ft + 7.3 * T, 3 if with_train else 0)):
        things.append((y, guy(look, tx - 0.9 * T, y, row, 0, 0.95)))
    if with_train:   # a passenger stepping off
        things.append((ft + 4.2 * T, guy('marina', tx - 0.4 * T, ft + 4.2 * T, 2, 1, 0.95)))
    for _, svg in sorted(things, key=lambda t: t[0]):
        o.append(svg)
    # the upper wall: kept low and see-through (frosted glass on a stone base), the way in and out set in it
    o.append(f'<rect x="0" y="{oy}" width="{W}" height="{wall_h}" fill="url(#frost)"/><rect x="0" y="{oy+wall_h-28}" width="{W}" height="28" fill="url(#travertine)"/><rect x="0" y="{oy+wall_h-28}" width="{W}" height="3" fill="rgba(255,255,255,.4)"/>')
    for k2 in range(0, W, 80):
        o.append(f'<rect x="{k2}" y="{oy}" width="3" height="{wall_h-28}" fill="rgba(120,126,132,.6)"/>')
    for dx, lab, col in ((1.4 * T, 'ENTRANCE', '#6ad08a'), (3.3 * T, 'EXIT', '#e3c34a')):
        o.append(f'<rect x="{dx}" y="{oy+18}" width="{T*1.5}" height="{wall_h-18}" fill="#2c2824"/><rect x="{dx}" y="{oy+18}" width="{T*1.5}" height="{wall_h-18}" fill="none" stroke="url(#steel)" stroke-width="5"/>')
        o.append(f'<rect x="{dx+6}" y="{oy+1}" width="{T*1.5-12}" height="17" rx="3" fill="#3c4148"/><text x="{dx+T*0.75}" y="{oy+14}" text-anchor="middle" font-family="Arial" font-size="11" font-weight="700" fill="#fff">{lab}</text><rect x="{dx+10}" y="{oy+wall_h-6}" width="{T*1.5-20}" height="5" fill="{col}"/>')
    o.append(screen(5.6 * T, oy + 18)); o.append(screen(13.0 * T, oy + 18, title='PLATFORM 1', lines=(('Bayfront', 'Now' if with_train else '2 min'), ('West Gate', '6 min'))))
    o.append(wall_clock(9.6 * T, oy + 52)); o.append(wall_clock(17.6 * T, oy + 52))
    o.append(f'<rect x="0" y="0" width="{W}" height="{oy}" fill="rgba(30,30,32,.92)"/><text x="20" y="35" font-family="Arial" font-size="20" font-weight="700" fill="#fff">Station inside - {"the train standing" if with_train else "the empty track, no train"} - our approved floors, benches, counters, vending machines and people; new: modern planters, gates, ticket machines, screens</text>')
    for lx, lab in ((0.3 * T, 'THE HALL (cool, carpeted half)'), (split + 0.3 * T, 'THE PLATFORM (concrete)'), (tx + 8, 'THE TRACK (N-S)')):
        o.append(f'<text x="{lx}" y="{H-36}" font-family="Arial" font-size="16" font-weight="700" fill="#e6dfd2">{lab}</text>')
    o.append('</svg>')
    return ''.join(o)

# ------------------------------------------------------------------ the three stations outside, on the pillars' line
STYLE = {
    'west': dict(name='WEST GATE', clad='#cdbfa9', clad2='#b5a68f', trim='url(#bronze)', glass='url(#reflect)', end=True, side='left', tower=False),
    'central': dict(name='CENTRAL', clad='#d8d0c2', clad2='#a59d92', trim='url(#steel)', glass='url(#reflect)', end=False, side=None, tower=True),
    'bay': dict(name='BAYFRONT', clad='#e3ddd2', clad2='#bcc4c6', trim='url(#steel)', glass='url(#glassTint)', end=True, side='right', tower=False),
}

def sheet_station(which):
    st = STYLE[which]
    W, H = 1600, 980
    base = 860                      # the street's pavement: the pillars and the station stand on it
    deck_top, depth = 470, 46       # the line, high on its pillars (the same height as on the map)
    o = [f'<svg id="lrt6_station_{which}" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="{W}" height="{H}" viewBox="0 0 {W} {H}">', DEFS]
    o.append(f'<rect width="{W}" height="{H}" fill="url(#pave)"/><rect x="0" y="{base+6}" width="{W}" height="120" fill="#4a4d52"/><rect x="0" y="{base}" width="{W}" height="8" fill="#bdb7ad"/>')
    for x in range(40, W, 140):
        o.append(f'<rect x="{x}" y="{base+60}" width="60" height="6" fill="#e6e2d8"/>')
    sx0, sx1 = (430, 1170)
    x_line0 = 0 if st['side'] != 'left' else sx0 + 40
    x_line1 = W if st['side'] != 'right' else sx1 - 40
    # the line and its pillars, standing on the pavement on the same line as the station
    from lrt5 import guideway1
    a, b = guideway1(x_line0, x_line1, deck_top, depth)
    o.append(a)
    for px in [p for p in (120, 300, 1300, 1480) if x_line0 + 60 < p < x_line1 - 60]:
        # the game's pier picture, stretched from the pavement up to the line's underside (as the game draws it)
        w, h, ax, ay = INDEX['x_lrt_pier'][:4]; top_y = deck_top + depth + 30; sy = (base - top_y) / ay
        o.append(f'<image href="{uri(ART / "s_x_lrt_pier.webp")}" x="{px-ax}" y="{top_y}" width="{w}" height="{h*sy}" preserveAspectRatio="none"/>')
    tx0 = (sx0 - 320) if which != 'west' else sx0 + 60
    o.append(train(tx0, deck_top + depth - 6 - 128 - 20, carw=420, h=128, doors_open=False))
    o.append(b)
    # the approved cover (option 1) over the line outside the station
    crest, cb = deck_top - 150, deck_top + depth - 8
    for (c0, c1) in ((x_line0, sx0), (sx1, x_line1)):
        if c1 - c0 < 20: continue
        o.append(f'<rect x="{c0}" y="{crest}" width="{c1-c0}" height="{cb-crest}" fill="url(#cover)"/><rect x="{c0}" y="{crest}" width="{c1-c0}" height="30" fill="url(#sheen)"/>')
        for i in range(int(c0), int(c1) + 1, 96):
            o.append(f'<path d="M{i},{cb} C{i},{crest+50} {i+8},{crest} {i+20},{crest}" stroke="#8b9198" stroke-width="4" fill="none"/>')
        for yy in (crest, crest + 45, cb - 26):
            o.append(f'<rect x="{c0}" y="{yy}" width="{c1-c0}" height="3" fill="#9aa0a6"/>')
        o.append(f'<rect x="{c0}" y="{cb-8}" width="{c1-c0}" height="9" fill="url(#steel)"/><rect x="{c0}" y="{crest-6}" width="{c1-c0}" height="7" fill="url(#steel)"/>')
    # the station: one solid building standing on the pavement (its base on the pillars' line), the line running into
    # its upper floor at the line's own height; nothing inside seen
    top = crest - 60 if not st['tower'] else crest - 120
    o.append(f'<rect x="{sx0}" y="{top}" width="{sx1-sx0}" height="{base-top}" fill="{st["clad"]}"/>')
    o.append(f'<rect x="{sx0}" y="{top}" width="{sx1-sx0}" height="40" fill="#b9b5ad"/><rect x="{sx0}" y="{top+40}" width="{sx1-sx0}" height="8" fill="rgba(0,0,0,.15)"/>')   # the roof's edge
    for ux, uw in ((sx0 + 60, 120), (sx1 - 220, 150)):
        o.append(f'<rect x="{ux}" y="{top+6}" width="{uw}" height="26" rx="3" fill="url(#roofUnit)" stroke="#8a9093"/>')
    # the upper floor (the platform level): a band of reflective glass between stone piers, the line entering through portals
    up0, up1 = deck_top - 130, deck_top + depth + 10
    o.append(f'<rect x="{sx0}" y="{up0}" width="{sx1-sx0}" height="{up1-up0}" fill="{st["clad2"]}"/>')
    for k in range(int(sx0) + 40, int(sx1) - 40 - 76 + 1, 92):
        o.append(f'<rect x="{k}" y="{up0+18}" width="76" height="{up1-up0-36}" fill="{st["glass"]}"/><path d="M{k+8},{up1-18} L{k+40},{up0+18}" stroke="rgba(255,255,255,.18)" stroke-width="14"/>')
    for px, side in ((sx0, 'l'), (sx1 - 34, 'r')):   # the portals where the line enters, framed in the station's metal
        if (st['side'] == 'left' and side == 'l') or (st['side'] == 'right' and side == 'r'):
            o.append(f'<rect x="{px}" y="{up0}" width="34" height="{up1-up0}" fill="{st["clad"]}"/>')   # a terminal: closed end
        else:
            o.append(f'<rect x="{px}" y="{deck_top-150}" width="34" height="{depth+160}" fill="{st["trim"]}"/><rect x="{px+6}" y="{deck_top-140}" width="22" height="{depth+140}" fill="#2a2f33" opacity=".85"/>')
    o.append(f'<rect x="{sx0}" y="{up1}" width="{sx1-sx0}" height="14" fill="{st["trim"]}"/>')
    # the ground floor: stone, the name, the way in and out, on the pavement
    g0 = up1 + 14
    for k in range(int(sx0), int(sx1), 92):
        o.append(f'<rect x="{k}" y="{g0}" width="2" height="{base-g0}" fill="rgba(0,0,0,.08)"/>')
    cx = (sx0 + sx1) / 2
    o.append(f'<rect x="{cx-220}" y="{g0+18}" width="440" height="50" rx="5" fill="#3c4148"/><circle cx="{cx-182}" cy="{g0+43}" r="17" fill="#e6e1d6"/><text x="{cx-182}" y="{g0+48}" text-anchor="middle" font-family="Arial" font-size="12" font-weight="700" fill="#3c4148">LRT</text>')
    o.append(f'<text x="{cx+20}" y="{g0+52}" text-anchor="middle" font-family="Arial" font-size="24" font-weight="700" fill="#f2efe8" letter-spacing="3">{st["name"]} STATION</text>')
    for dx, lab in ((cx - 170, 'IN'), (cx + 40, 'OUT')):
        o.append(f'<rect x="{dx}" y="{g0+90}" width="130" height="{base-g0-90}" fill="url(#reflect)"/><rect x="{dx}" y="{g0+90}" width="130" height="{base-g0-90}" fill="none" stroke="{st["trim"]}" stroke-width="6"/><line x1="{dx+65}" y1="{g0+90}" x2="{dx+65}" y2="{base}" stroke="#6f757c" stroke-width="4"/>')
        o.append(f'<rect x="{dx+42}" y="{g0+76}" width="46" height="14" rx="3" fill="#3c4148"/><text x="{dx+65}" y="{g0+87}" text-anchor="middle" font-family="Arial" font-size="11" font-weight="700" fill="#fff">{lab}</text>')
    for px in (sx0 + 70, sx1 - 140):
        o.append(planter_olive(px + 10, base - 2)); o.append(planter_snake(px + 70, base - 2))
    if st['tower']:   # Central: a clock on a slim tower over the entrance
        o.append(f'<rect x="{cx-50}" y="{top-80}" width="100" height="90" fill="{st["clad2"]}"/><circle cx="{cx}" cy="{top-36}" r="30" fill="#f4f1ea" stroke="#3c4148" stroke-width="5"/><path d="M{cx},{top-36} v-20 M{cx},{top-36} h14" stroke="#3c4148" stroke-width="4"/>')
    o.append(guy('officeworker', cx - 120, base + 40, 1)); o.append(guy('shopper1', cx + 140, base + 50, 0)); o.append(guy('jogger', sx0 - 140, base + 30, 3, 2))
    o.append(f'<rect x="0" y="0" width="{W}" height="50" fill="rgba(30,30,32,.8)"/><text x="22" y="33" font-family="Arial" font-size="21" font-weight="700" fill="#fff">{st["name"].title()} Station - its base on the pillars\' line; the line runs into its upper floor{" and ends inside it (the terminal)" if st["end"] else ""}</text>')
    o.append('</svg>')
    return ''.join(o)

if __name__ == '__main__':
    out = sys.argv[1]
    html = '<!doctype html><html><body style="margin:0;background:#222">' + sheet_station('west') + sheet_station('central') + sheet_station('bay') + sheet_inside(True) + sheet_inside(False) + '</body></html>'
    open(out, 'w', encoding='utf-8').write(html)
    print('ok')
