# Proposal (the owner, 26 Nov 2026): "Propose an LRT design with actually moving trains from end to end point of the
# map. Create 3 train stations. Players can also enter the trainstation and inside the train" and "Lrt trains and cable
# car in snow region should also be seen moving without players riding it". Design panels for approval; nothing is in
# the game. True scale (64 px a map square, a storey 150 px), shown smaller on the sheet with Ash at the same scale.
#   python lrt.py <work dir>  then  node lrt_sheet.mjs <work dir> <floors dir> <out.png>
import sys, json, pathlib, random, math
from props import DEFS
from props2 import DEFS2
from buildings import sh, uid
from buildings25 import box, face, P, KX, KY, cyl
from vehicles import wheel
import props6 as P6

GLASS = '#5a7a98'; BODY = '#f4f6f8'; BLUE = '#1e4a9a'; YEL = '#f2c12e'
CAR = 800          # one car, about 15 m
H = 210            # its height from the rail

def car_side(x0, y0, front=None, n=1):
    """One LRT car seen from the side, its foot on the rail at y0; `front` is 'L' or 'R' for a cab end."""
    s = ''
    nose = 70
    xl, xr = x0 + (nose if front == 'L' else 0), x0 + CAR - (nose if front == 'R' else 0)
    body = f'M{xl} {y0 - 26} L{xr} {y0 - 26} '
    if front == 'R': body += f'Q{x0 + CAR + 6} {y0 - 30} {x0 + CAR} {y0 - 120} Q{x0 + CAR - 14} {y0 - H} {xr - 10} {y0 - H} '
    else: body += f'L{xr} {y0 - H} '
    body += f'L{xl + (10 if front == "L" else 0)} {y0 - H} '
    if front == 'L': body += f'Q{x0 + 14} {y0 - H} {x0} {y0 - 120} Q{x0 - 6} {y0 - 30} {xl} {y0 - 26} Z'
    else: body += f'L{xl} {y0 - 26} Z'
    g = uid('lb')
    s += f'<linearGradient id="{g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".7" stop-color="{BODY}"/><stop offset="1" stop-color="#c8ccd2"/></linearGradient>'
    s += f'<path d="{body}" fill="url(#{g})" stroke="#5a5e66" stroke-width="2"/>'
    s += f'<rect x="{x0 + 4}" y="{y0 - 150}" width="{CAR - 8}" height="56" fill="{BLUE}"/>'                                    # the window band
    s += f'<rect x="{x0 + 4}" y="{y0 - 60}" width="{CAR - 8}" height="10" fill="{YEL}"/><rect x="{x0 + 4}" y="{y0 - 48}" width="{CAR - 8}" height="5" fill="{BLUE}"/>'
    for k in range(9):                                                                                                         # windows
        wx = x0 + (nose + 30 if front == 'L' else 40) + k * 72
        if wx + 50 > x0 + CAR - (nose + 20 if front == 'R' else 30): break
        s += f'<rect x="{wx}" y="{y0 - 144}" width="54" height="44" rx="6" fill="{GLASS}" stroke="#14284a" stroke-width="2"/><path d="M{wx + 8} {y0 - 104} L{wx + 22} {y0 - 140}" stroke="#fff" stroke-opacity=".35" stroke-width="6"/>'
    for dx in (0.28, 0.66):                                                                                                    # double doors
        dxp = x0 + CAR * dx
        s += f'<rect x="{dxp}" y="{y0 - 182}" width="64" height="154" fill="#e8ecf0" stroke="#5a5e66" stroke-width="2"/><path d="M{dxp + 32} {y0 - 182} L{dxp + 32} {y0 - 28}" stroke="#5a5e66" stroke-width="2"/>'
        s += ''.join(f'<rect x="{xx}" y="{y0 - 170}" width="22" height="70" rx="4" fill="{GLASS}"/>' for xx in (dxp + 6, dxp + 36))
    if front:
        cx = x0 + (14 if front == 'L' else CAR - 66)
        s += f'<path d="M{cx} {y0 - 120} Q{cx + 4} {y0 - 190} {cx + 52} {y0 - 196} L{cx + 52} {y0 - 120} Z" fill="#203a5a" stroke="#14284a" stroke-width="2"/>' if front == 'L' else f'<path d="M{cx + 52} {y0 - 120} Q{cx + 48} {y0 - 190} {cx} {y0 - 196} L{cx} {y0 - 120} Z" fill="#203a5a" stroke="#14284a" stroke-width="2"/>'
        hx = x0 + (8 if front == 'L' else CAR - 22); s += f'<rect x="{hx}" y="{y0 - 80}" width="14" height="10" rx="3" fill="#fff8d0" stroke="#5a5e66"/>'
    s += f'<text x="{x0 + CAR * 0.47:.0f}" y="{y0 - 160}" text-anchor="middle" font-family="Arial Black" font-size="22" fill="{BLUE}">VOLTARIS LRT</text>'
    for bx in (x0 + 130, x0 + CAR - 130):                                                                                       # bogies
        s += f'<rect x="{bx - 70}" y="{y0 - 28}" width="140" height="18" rx="4" fill="#3a3e44"/>' + wheel(bx - 40, y0 - 10, 14) + wheel(bx + 40, y0 - 10, 14)
    s += f'<path d="M{x0 + CAR * 0.45:.0f} {y0 - H} l20 -22 l-20 -22 l40 0" stroke="#3a3e44" stroke-width="4" fill="none"/>'            # pantograph
    return s

def train(x0, y0, cars=2):
    s = ''
    for k in range(cars): s += car_side(x0 + k * (CAR + 14), y0, 'L' if k == 0 else ('R' if k == cars - 1 else None))
    s += ''.join(f'<rect x="{x0 + k * (CAR + 14) + CAR - 4}" y="{y0 - 150}" width="22" height="110" fill="#2a2e34"/>' for k in range(cars - 1))   # the gangway
    return s

def ash(x, y, k=1.0):
    return f'<image href="ASH" x="{x}" y="{y - 80 * k}" width="{64 * k}" height="{80 * k}" preserveAspectRatio="none" style="image-rendering:auto" clip-path="inset(0 0 0 0)"/>'

# ---------------------------------------------------------------- panel 1: the train
def p_train():
    return train(0, 0, 2) + f'<path d="M-40 4 L{2 * CAR + 60} 4" stroke="#6a6e76" stroke-width="8"/>' + ash(-120, 4)

# ---------------------------------------------------------------- panel 2: on the viaduct over the avenue (three-quarter view)
def p_viaduct():
    """The avenue seen from above (three-quarter view) with the line over it (the owner, 26 Nov 2026: "make sure that
    railway pillars dont end up in the middle of the road and are passable"): pairs of pillars on the two pavements,
    away from the crossings, joined by a beam high over the road; the deck runs along above the road; nothing stands in
    the lanes, and people walk past, in front of and behind the pillars (they do not block)."""
    s = ''; W = 1600; E = 300                                   # the deck about 6 m up
    s += f'<rect x="0" y="-420" width="{W}" height="140" fill="#cfd3d8"/>'                                            # the buildings' side
    s += f'<rect x="0" y="-280" width="{W}" height="150" fill="#b8bcc2"/>' + ''.join(f'<path d="M0 {y} L{W} {y}" stroke="#a8acb2" stroke-width="1"/>' for y in range(-280, -130, 30))   # north pavement
    s += f'<rect x="0" y="-130" width="{W}" height="260" fill="#5a5d66"/>' + ''.join(f'<rect x="{x}" y="-3" width="60" height="6" fill="#eef0f4"/>' for x in range(20, W, 120))   # the road, two lanes each way
    s += f'<rect x="0" y="130" width="{W}" height="150" fill="#b8bcc2"/>' + ''.join(f'<path d="M0 {y} L{W} {y}" stroke="#a8acb2" stroke-width="1"/>' for y in range(130, 280, 30))   # south pavement
    s += f'<rect x="0" y="-136" width="{W}" height="8" fill="#8a8e96"/><rect x="0" y="128" width="{W}" height="8" fill="#8a8e96"/>'   # kerbs
    s += f'<rect x="700" y="-130" width="160" height="260" fill="url(#none)"/>' + ''.join(f'<rect x="{700 + k * 32}" y="-130" width="18" height="260" fill="#eef0f4"/>' for k in range(5))   # a crossing (no pillars here)
    car = lambda x, y, col: f'<rect x="{x}" y="{y - 26}" width="120" height="52" rx="12" fill="{col}" stroke="#2a2e34" stroke-width="2"/><rect x="{x + 34}" y="{y - 20}" width="44" height="40" rx="6" fill="#5a7a98"/>'
    s += car(180, -64, '#c0392b') + car(1180, 62, '#2f6fd1') + car(480, 64, '#f2c12e')
    pillars = [300, 1100, 1500]
    def pots(px, y0):   # small potted plants round a pillar's foot (the owner, 26 Nov 2026)
        out = ''
        for k, (dx, dy) in enumerate(((-46, 6), (34, 8), (-30, 26), (18, 28))):
            x, y = px + dx, y0 + dy; col = ['#e05a7a', '#f2c12e', '#ffffff', '#b07aff'][k]
            out += f'<path d="M{x - 9} {y - 14} L{x + 9} {y - 14} L{x + 6} {y} L{x - 6} {y} Z" fill="#b8643a" stroke="#6a3a1a" stroke-width="1"/><rect x="{x - 10}" y="{y - 17}" width="20" height="4" rx="1" fill="#c8744a"/>'
            out += f'<circle cx="{x - 4}" cy="{y - 22}" r="6" fill="#4f9a44"/><circle cx="{x + 4}" cy="{y - 24}" r="6" fill="#5fae4e"/><circle cx="{x}" cy="{y - 28}" r="5" fill="#3f8a3a"/>'
            out += ''.join(f'<circle cx="{x + ex}" cy="{y - ey}" r="2.4" fill="{col}"/>' for ex, ey in ((-5, 26), (4, 30), (6, 21)))
        return out
    for px in pillars:                                                                                            # north pillars (further, drawn first), slim
        s += box(px - 16, -200, 32, E, 22, '#c8ccd2', top='#dcdfe4', side='#a8acb4') + pots(px, -196)
    # the line itself: slim and see-through, so the city under it shows (it runs above everything, buildings and trees
    # included); the beams across are the same
    dy = -E
    s += '<g opacity=".45">'
    for px in pillars: s += box(px - 18, 200 - E + 10, 36, 16, 400, '#c8ccd2', top='#dcdfe4', side='#a8acb4')
    s += f'<rect x="0" y="{dy - 70}" width="{W}" height="90" fill="#9aa0a8" stroke="#5a5e66" stroke-width="2"/>'
    s += ''.join(f'<path d="M0 {y} L{W} {y}" stroke="#3a3e44" stroke-width="3"/>' for y in (dy - 58, dy - 40, dy - 4, dy + 14))
    s += box(0, dy + 22, W, 12, 0, '#e8ecf0', top='#f4f6f8') + '</g>'
    s += f'<g opacity=".7" transform="translate(120 {dy + 8}) scale(.8)">{train(0, 0, 2)}</g>'
    for px in pillars:                                                                                            # south pillars (nearer), slim, with their pots
        s += box(px - 16, 200, 32, E - 100, 22, '#c8ccd2', top='#dcdfe4', side='#a8acb4') + pots(px, 204)
    s += ash(250, 230) + ash(340, 200) + ash(1060, -170) + ash(820, 220)
    s += f'<text x="20" y="270" font-family="Arial Black" font-size="22" fill="#1e2128">Slim, see-through line on top; pillars on the pavements with potted plants; the road clear</text>'
    return s

# ---------------------------------------------------------------- panel 3: a station from outside
def p_station(name='CENTRAL STATION'):
    s = ''; W = 1400; Hv = 330; dy = 150 - Hv
    s += f'<rect x="0" y="-80" width="{W}" height="460" fill="#9aa0a8"/>'
    s += box(80, 150, 40, Hv, 30, '#c8ccd2', top='#dcdfe4') + box(W - 120, 150, 40, Hv, 30, '#c8ccd2', top='#dcdfe4')
    s += box(0, dy, W, 34, 150, '#d8dce2', top='#8a8e96')
    s += box(0, dy - 34, W, 16, 210, '#e8ecf0', top='#cfd3d8')                                                                    # the platform
    s += f'<rect x="0" y="{dy - 52}" width="{W}" height="6" fill="{YEL}"/>'
    s += ''.join(box(x, dy - 50, 14, 250, 14, '#5a6270') for x in (40, 480, 920, W - 40))
    g = uid('cn')
    s += f'<linearGradient id="{g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8f0f8"/><stop offset="1" stop-color="#9ab8d0"/></linearGradient><path d="M-30 {dy - 290} Q{W / 2} {dy - 420} {W + 30} {dy - 290} L{W + 30 + 210 * KX} {dy - 290 - 210 * KY} Q{W / 2 + 210 * KX} {dy - 420 - 210 * KY} {-30 + 210 * KX} {dy - 290 - 210 * KY} Z" fill="url(#{g})" stroke="#5a6270" stroke-width="2" opacity=".95"/>'
    s += f'<rect x="{W / 2 - 170}" y="{dy - 330}" width="340" height="44" rx="6" fill="{BLUE}"/><text x="{W / 2}" y="{dy - 300}" text-anchor="middle" font-family="Arial Black" font-size="26" fill="#fff">{name}</text>'
    # the way up from the street: an entrance with glass doors, a stair and an escalator
    s += box(520, 340, 360, 150, 120, '#e8ecf0', top='#cfd3d8', side='#b8bcc4')
    s += ''.join(f'<rect x="{x}" y="230" width="70" height="110" fill="{GLASS}" stroke="#2a2e34" stroke-width="2"/>' for x in (560, 640, 760))
    s += f'<circle cx="{820}" cy="{220}" r="24" fill="#fff" stroke="{BLUE}" stroke-width="6"/><text x="820" y="228" text-anchor="middle" font-family="Arial Black" font-size="20" fill="{BLUE}">L</text>'
    s += f'<path d="M880 340 L880 190 L{880 + 120 * KX:.0f} {190 - 120 * KY:.0f}" stroke="#8a8e96" stroke-width="6" fill="none"/>'
    s += ash(400, 360) + ash(980, 360)
    return s

# ---------------------------------------------------------------- panel 4: inside a station (ticket hall and platform)
def p_concourse():
    s = '<rect x="0" y="-300" width="1400" height="700" fill="#d8dce2"/>'
    s += ''.join(f'<path d="M0 {y} L1400 {y}" stroke="#c8ccd2" stroke-width="1.5"/>' for y in range(-300, 400, 40)) + ''.join(f'<path d="M{x} -300 L{x} 400" stroke="#c8ccd2" stroke-width="1.5"/>' for x in range(0, 1400, 40))
    s += '<rect x="0" y="-300" width="1400" height="150" fill="#f4f6f8"/><rect x="0" y="-170" width="1400" height="14" fill="#1e4a9a"/>'
    s += f'<rect x="80" y="-280" width="420" height="90" rx="6" fill="#2a2e34"/><text x="290" y="-246" text-anchor="middle" font-family="Arial Black" font-size="22" fill="{YEL}">WEST GATE - CENTRAL - BAYFRONT</text><text x="290" y="-212" text-anchor="middle" font-family="Arial" font-size="18" fill="#fff">Next train: 1 min</text>'
    for k in range(5):                                                                                                         # ticket gates
        x = 360 + k * 110; s += box(x, 120, 30, 80, 60, '#8a9098', top='#b8bec6') + f'<rect x="{x + 34}" y="60" width="60" height="8" fill="#e0302a"/>'
    s += ''.join(box(x, 0, 60, 120, 40, '#2a5ab8', top='#4a7ad8') + f'<rect x="{x + 10}" y="-104" width="40" height="30" fill="#a8d8f0"/>' for x in (100, 190))   # ticket machines
    s += box(1000, 260, 140, 30, 360, '#6a6e76', top='#9aa0a8') + ''.join(f'<path d="M1004 {250 - k * 30} L{1136} {250 - k * 30}" stroke="#4a4e56" stroke-width="2"/>' for k in range(8)) + '<text x="1070" y="300" text-anchor="middle" font-family="Arial Black" font-size="18" fill="#2a2e34">TO PLATFORM</text>'
    s += ash(700, 300) + ash(260, 300)
    return s

# ---------------------------------------------------------------- panel 5: inside the train
def p_inside_train():
    s = '<rect x="0" y="-300" width="1400" height="660" fill="#c8ccd2"/>'
    s += '<rect x="0" y="-300" width="1400" height="170" fill="#e8ecf0"/>'
    for k in range(7):                                                                                                         # windows with the city going by
        x = 40 + k * 200; g = uid('sk')
        s += f'<linearGradient id="{g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8ac8f0"/><stop offset="1" stop-color="#d8eef8"/></linearGradient><rect x="{x}" y="-280" width="150" height="110" rx="10" fill="url(#{g})" stroke="#5a5e66" stroke-width="3"/>'
        s += ''.join(f'<rect x="{x + 10 + j * 34}" y="{-240 + (j * 37 % 30)}" width="26" height="{70 - (j * 37 % 30)}" fill="{["#5a7a98", "#8a9ab8", "#6a8aa8", "#9aaac8"][j % 4]}"/>' for j in range(4))
    s += '<rect x="0" y="-130" width="1400" height="70" fill="#1e4a9a"/>' + ''.join(f'<rect x="{x}" y="-124" width="160" height="58" rx="8" fill="#2a5ab8" stroke="#14284a"/>' for x in range(40, 1400, 200))   # the bench seats
    s += '<rect x="0" y="-60" width="1400" height="300" fill="#9aa0a8"/>' + ''.join(f'<path d="M{x} -60 L{x} 240" stroke="#8a9098" stroke-width="2"/>' for x in range(0, 1400, 60))   # the floor
    s += '<rect x="0" y="240" width="1400" height="70" fill="#1e4a9a"/>' + ''.join(f'<rect x="{x}" y="246" width="160" height="58" rx="8" fill="#2a5ab8" stroke="#14284a"/>' for x in range(40, 1400, 200))
    s += ''.join(f'<rect x="{x}" y="-300" width="10" height="540" fill="#e8ecf0" stroke="#8a9098"/>' for x in (240, 640, 1040))    # poles
    s += f'<rect x="520" y="-300" width="360" height="40" rx="4" fill="#14161a"/><text x="700" y="-272" text-anchor="middle" font-family="Arial Black" font-size="18" fill="{YEL}">NEXT: CENTRAL STATION</text>'
    s += ''.join(f'<rect x="{x}" y="-60" width="120" height="300" fill="#dce0e6" stroke="#8a9098" stroke-width="2" opacity=".7"/>' for x in (420, 900))   # the doors
    s += ash(600, 160) + ash(1100, 120)
    return s

# ---------------------------------------------------------------- panel 6: the cable car, always running
def gondola(x, y, col='#c83a2a'):
    s = f'<path d="M{x} {y - 150} L{x} {y - 96}" stroke="#3a404c" stroke-width="6"/><rect x="{x - 26}" y="{y - 160}" width="52" height="16" rx="4" fill="#5a6270"/>'
    s += box(x - 70, y, 140, 96, 90, col, top=sh(col, 1.2), side=sh(col, 0.7))
    s += ''.join(f'<rect x="{xx}" y="{y - 84}" width="38" height="50" rx="6" fill="{GLASS}" stroke="#2a2e34" stroke-width="2"/>' for xx in (x - 62, x - 19, x + 24))
    return s + f'<rect x="{x - 72}" y="{y - 100}" width="{144 + 90 * KX:.0f}" height="8" fill="#e8ecf0"/>'

def p_cable():
    s = '<rect x="0" y="-460" width="1400" height="760" fill="#eef4fa"/>'
    s += ''.join(f'<path d="M{x} 300 l{rng_x} -{h} l{rng_x} {h} Z" fill="#dfe8f0"/>' for x, rng_x, h in ((0, 180, 300), (300, 220, 380), (700, 160, 260), (950, 230, 400)))
    s += f'<path d="M-20 -300 L1420 -420" stroke="#2a2e34" stroke-width="4"/><path d="M-20 -240 L1420 -360" stroke="#2a2e34" stroke-width="4"/>'
    s += gondola(380, -170) + gondola(1040, -134, '#2a5ab8')
    s += ''.join(f'<path d="M{x - 30} 300 L{x} -{360 - x * 0.08:.0f} L{x + 30} 300" stroke="#5a6270" stroke-width="8" fill="none"/>' for x in (120, 760))
    s += ash(560, 290)
    return s

def p_route():
    """The line on the city's map: along the middle avenue from the west edge to the bay, three stations."""
    k = 6; s = f'<rect x="0" y="0" width="{180 * k}" height="{150 * k}" fill="#cfd6c8"/>'
    s += f'<rect x="{160 * k}" y="0" width="{20 * k}" height="{150 * k}" fill="#7ac0e0"/><rect x="{158 * k}" y="0" width="{8 * k}" height="{150 * k}" fill="#f0dca8"/>'
    for y in (32, 76, 120): s += f'<rect x="0" y="{y * k}" width="{158 * k}" height="{2 * k}" fill="#6a6e76"/>'
    for x in (34, 74, 114, 156): s += f'<rect x="{x * k}" y="0" width="{2 * k}" height="{150 * k}" fill="#6a6e76"/>'
    s += f'<path d="M0 {77 * k} L{158 * k} {77 * k}" stroke="#1e4a9a" stroke-width="10"/><path d="M0 {77 * k} L{158 * k} {77 * k}" stroke="#f2c12e" stroke-width="3" stroke-dasharray="14 10"/>'
    for x, name in ((16, 'WEST GATE'), (94, 'CENTRAL'), (148, 'BAYFRONT')):
        s += f'<rect x="{x * k - 30}" y="{77 * k - 16}" width="60" height="32" rx="8" fill="#fff" stroke="#1e4a9a" stroke-width="5"/><text x="{x * k}" y="{77 * k - 26}" text-anchor="middle" font-family="Arial Black" font-size="24" fill="#1e2128">{name}</text>'
    s += f'<text x="{6 * k}" y="{8 * k}" font-family="Arial Black" font-size="26" fill="#1e2128">VOLTARIS CITY: LRT LINE 1</text>'
    s += f'<path d="M{20 * k} {90 * k} l40 0 l-10 -8 m10 8 l-10 8" stroke="#1e2128" stroke-width="3" fill="none"/><text x="{28 * k}" y="{96 * k}" font-family="Arial" font-size="20" fill="#1e2128">trains both ways, always running</text>'
    return s

def p_plan():
    """The avenue straight from above: where the pillars stand (on the pavements, in pairs, every 10 squares, never at a
    crossing), the deck over the road, the lanes left clear."""
    k = 24; W = 60 * k; s = f'<rect x="0" y="0" width="{W}" height="{6 * k}" fill="#cfd3d8"/>'
    s += f'<rect x="0" y="{k}" width="{W}" height="{k}" fill="#b8bcc2"/><rect x="0" y="{2 * k}" width="{W}" height="{2 * k}" fill="#5a5d66"/><rect x="0" y="{4 * k}" width="{W}" height="{k}" fill="#b8bcc2"/>'
    s += ''.join(f'<rect x="{x}" y="{3 * k - 2}" width="{k}" height="4" fill="#eef0f4"/>' for x in range(0, W, 2 * k))
    s += ''.join(f'<rect x="{x * k}" y="{2 * k}" width="{k * 0.6:.0f}" height="{2 * k}" fill="#eef0f4" opacity=".9"/>' for x in (33, 34, 35) if x * k < W)
    s += f'<rect x="0" y="{2 * k + 6}" width="{W}" height="{2 * k - 12}" fill="#1e4a9a" opacity=".25" stroke="#1e4a9a" stroke-width="2" stroke-dasharray="10 6"/>'   # the deck overhead
    for x in (4, 14, 24, 44, 54):                                                                                 # the pillars, paired across the road
        for y in (1, 4): s += f'<rect x="{x * k + 4}" y="{y * k + 4}" width="{k - 8}" height="{k - 8}" fill="#e8ecf0" stroke="#2a2e34" stroke-width="3"/>'
        s += f'<path d="M{x * k + k / 2} {2 * k} L{x * k + k / 2} {4 * k}" stroke="#2a2e34" stroke-width="2" stroke-dasharray="4 4"/>'   # the beam over the road
    s += f'<text x="{33 * k}" y="{k * 0.7:.0f}" font-family="Arial Black" font-size="18" fill="#1e2128">crossing: no pillars</text>'
    s += f'<text x="10" y="{k * 0.7:.0f}" font-family="Arial Black" font-size="18" fill="#1e2128">pavement</text><text x="10" y="{3 * k + 30}" font-family="Arial Black" font-size="18" fill="#fff">road, all lanes clear (deck overhead)</text><text x="10" y="{5 * k + 20}" font-family="Arial Black" font-size="18" fill="#1e2128">pavement</text>'
    return s

PANELS = [('Route: West Gate - Central - Bayfront', p_route, None, (-10, -10, 1100, 920), 0.5),
          ('From Above: Pillars Only On The Pavements', p_plan, None, (-10, -10, 1460, 170), 0.95),
('LRT Train (two cars, 30 m)', p_train, 'asphalt_road', (-160, -320, 1880, 360), 0.42),
          ('Pillars On The Pavements, The Road Clear', p_viaduct, None, (-20, -460, 1640, 760), 0.6),
          ('A Station From Outside (Central)', p_station, None, (-60, -660, 1520, 1060), 0.45),
          ('Inside A Station', p_concourse, None, (-20, -320, 1440, 740), 0.5),
          ('Inside The Train', p_inside_train, None, (-20, -320, 1440, 660), 0.5),
          ('Snow Region Cable Car, Always Running', p_cable, None, (-20, -470, 1440, 780), 0.5)]

if __name__ == '__main__':
    out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    (out / 'lrt.json').write_text(json.dumps({'defs': DEFS.replace('</defs>', DEFS2 + P6.DEFS6 + '</defs>'), 'panels': [[n, f(), fl, vb, k] for n, f, fl, vb, k in PANELS]}), encoding='utf-8')
    print('ok lrt', len(PANELS))
