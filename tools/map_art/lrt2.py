# LRT proposal, second round (the owner, 26 Nov 2026): "The inside of the train station looks plain. And make each train
# station insides unique. Inside of train also looks plain ... I didnt say see through and slim. Just dont show the rail
# way. It should still appear as solid looking and strong. Like the realistic support". A solid concrete line on strong
# piers (the rails hidden behind its parapets), the three stations each with its own inside, a fuller train inside.
#   python lrt2.py <work dir>  then  node lrt_sheet.mjs <work dir> <floors dir> <out.png>   (it reads lrt.json)
import sys, json, pathlib, random, math
from props import DEFS
from props2 import DEFS2
from buildings import sh, uid
from buildings25 import box, KX, KY
import props6 as P6
import lrt as L
from lrt import train, ash, GLASS, BLUE, YEL

def glow(x, y, r, col, a):
    g = uid('gw'); return f'<radialGradient id="{g}"><stop offset="0" stop-color="{col}" stop-opacity="{a}"/><stop offset="1" stop-color="{col}" stop-opacity="0"/></radialGradient><ellipse cx="{x}" cy="{y}" rx="{r}" ry="{r * 0.6:.0f}" fill="url(#{g})"/>'

def plant_pot(x, y, rng, col='#b8643a', big=1.0):
    s = f'<path d="M{x - 12 * big} {y - 20 * big} L{x + 12 * big} {y - 20 * big} L{x + 8 * big} {y} L{x - 8 * big} {y} Z" fill="{col}" stroke="{sh(col, 0.55)}"/>'
    return s + P6.crown(rng, P6.blob(rng, x, y - 34 * big, 16 * big, 14 * big, 4, 6 * big, 10 * big), P6.GREEN, fleck=False)

def bench(x, y, col='#8a5a34', w=110):
    return box(x, y, w, 10, 26, col, top=sh(col, 1.2)) + ''.join(f'<rect x="{x + k}" y="{y}" width="6" height="16" fill="#3a3e44"/>' for k in (8, w - 14)) + box(x, y - 26, w, 22, 6, sh(col, 0.9))

# ---------------------------------------------------------------- the line: solid and strong, the rails hidden
def p_viaduct():
    s = ''; W = 1600; E = 300
    s += f'<rect x="0" y="-420" width="{W}" height="140" fill="#cfd3d8"/>'
    s += f'<rect x="0" y="-280" width="{W}" height="150" fill="#b8bcc2"/>' + ''.join(f'<path d="M0 {y} L{W} {y}" stroke="#a8acb2" stroke-width="1"/>' for y in range(-280, -130, 30))
    s += f'<rect x="0" y="-130" width="{W}" height="260" fill="#5a5d66"/>' + ''.join(f'<rect x="{x}" y="-3" width="60" height="6" fill="#eef0f4"/>' for x in range(20, W, 120))
    s += f'<rect x="0" y="130" width="{W}" height="150" fill="#b8bcc2"/>' + ''.join(f'<path d="M0 {y} L{W} {y}" stroke="#a8acb2" stroke-width="1"/>' for y in range(130, 280, 30))
    s += f'<rect x="0" y="-136" width="{W}" height="8" fill="#8a8e96"/><rect x="0" y="128" width="{W}" height="8" fill="#8a8e96"/>'
    s += ''.join(f'<rect x="{700 + k * 32}" y="-130" width="18" height="260" fill="#eef0f4"/>' for k in range(5))
    car = lambda x, y, col: f'<rect x="{x}" y="{y - 26}" width="120" height="52" rx="12" fill="{col}" stroke="#2a2e34" stroke-width="2"/><rect x="{x + 34}" y="{y - 20}" width="44" height="40" rx="6" fill="#5a7a98"/>'
    s += car(180, -64, '#c0392b') + car(1180, 62, '#2f6fd1') + car(480, 64, '#f2c12e')
    pillars = [300, 1100, 1500]; rng = random.Random(5)
    import garden as GD
    SKY = ['#f8b4cc', '#c8a8f0', '#ffffff', '#a8d4f8', '#ffd0e0']
    def bed(px, yb, part):
        """A slim raised bed all round a pier's foot, like Skyreach's garden plots (the owner, 26 Nov 2026): a pale stone
        edge, dark soil, small flowering plants and little clipped shrubs; its back half is drawn before the pier, its
        front half after."""
        w, d, lip = 150, 46, 12; x0, x1 = px - w / 2, px + w / 2; out = ''
        if part == 'back':
            out += f'<rect x="{x0}" y="{yb - d}" width="{w}" height="{d}" rx="5" fill="#f2efe6" stroke="#c8c2b4" stroke-width="1.2"/>'
            out += f'<rect x="{x0 + 5}" y="{yb - d + 5}" width="{w - 10}" height="{d - lip - 4}" rx="3" fill="#4a3a2e"/>'
            for x in range(int(x0) + 14, int(x1) - 8, 18):
                if abs(x - px) < 30: continue
                out += GD.plant(x + rng.uniform(-3, 3), yb - d + 16, SKY, rng).replace('stroke-width="3"', 'stroke-width="2"')
        else:
            for x in range(int(x0) + 16, int(x1) - 8, 20): out += GD.plant(x + rng.uniform(-3, 3), yb - lip - 2, SKY, rng).replace('stroke-width="3"', 'stroke-width="2"')
            out += GD.shrub(x0 + 14, yb - lip, rng).replace('rx="22"', 'rx="14"') if False else ''
            out += P6.crown(rng, P6.blob(rng, x0 + 16, yb - lip - 10, 12, 9, 3, 5, 8), P6.GREEN, fleck=False) + P6.crown(rng, P6.blob(rng, x1 - 16, yb - lip - 10, 12, 9, 3, 5, 8), P6.GREEN, fleck=False)
            out += f'<rect x="{x0}" y="{yb - lip}" width="{w}" height="{lip}" fill="#f2efe6" stroke="#c8c2b4" stroke-width="1.2"/><rect x="{x0 - 2}" y="{yb - lip - 3}" width="{w + 4}" height="5" rx="2" fill="#ffffff" stroke="#c8c2b4" stroke-width=".8"/>'
            out += ''.join(f'<path d="M{x} {yb - lip} L{x} {yb}" stroke="#c8c2b4" stroke-width="1"/>' for x in range(int(x0) + 30, int(x1), 30))
        return out
    def pier(px, yb, h):
        """A strong pier: a footing, a broad column with its edges chamfered, a hammerhead cap under the deck."""
        return (box(px - 40, yb, 80, 12, 50, '#b8bcc2', top='#c8ccd2') + box(px - 26, yb - 12, 52, h - 60, 34, '#c8ccd2', top='#dcdfe4', side='#9aa0a8')
                + f'<path d="M{px - 26} {yb - 12} L{px - 26} {yb - h + 48}" stroke="#e8ecf0" stroke-width="3"/>'
                + box(px - 56, yb - h + 48, 112, 36, 60, '#c8ccd2', top='#dcdfe4', side='#9aa0a8'))
    for px in pillars: s += bed(px, -184, 'back') + pier(px, -200, E) + bed(px, -184, 'front')
    dy = -E
    for px in pillars: s += box(px - 30, 200 - E + 10, 60, 40, 400, '#c8ccd2', top='#dcdfe4', side='#a8acb4')     # the cross beam, solid
    # the deck: a concrete box girder, its top hidden behind solid parapets (no rails showing)
    s += box(0, dy + 40, W, 44, 0, '#d0d4da', top='#c0c4ca')
    s += f'<rect x="0" y="{dy - 96}" width="{W}" height="140" fill="#b8bcc2" stroke="#8a8e96" stroke-width="2"/>'
    s += f'<g transform="translate(120 {dy - 6}) scale(.8)">{train(0, 0, 2)}</g>'
    s += box(0, dy + 4, W, 30, 0, '#e4e8ec', top='#f0f2f4')                                                     # the near parapet hides the rails
    s += ''.join(f'<path d="M{x} {dy - 26} L{x} {dy + 40}" stroke="#a8acb2" stroke-width="2"/>' for x in range(0, W, 160))   # the segments' joints
    s += f'<rect x="0" y="{dy + 30}" width="{W}" height="6" fill="#1e4a9a"/>'                                     # a blue line along it
    for px in pillars: s += bed(px, 216, 'back') + pier(px, 200, E - 96) + bed(px, 216, 'front')
    s += ash(250, 230) + ash(340, 200) + ash(1060, -170) + ash(820, 220)
    s += '<text x="20" y="270" font-family="Arial Black" font-size="22" fill="#1e2128">A solid concrete line on strong piers; rails hidden behind the parapets; a slim garden bed round each pier</text>'
    return s

# ---------------------------------------------------------------- the three stations' insides, each its own
def hall_floor(x0, y0, w, h, a, b, tile=48, kind='check'):
    s = f'<rect x="{x0}" y="{y0}" width="{w}" height="{h}" fill="{a}"/>'
    if kind == 'check': s += ''.join(f'<rect x="{x}" y="{y}" width="{tile}" height="{tile}" fill="{b}"/>' for y in range(y0, y0 + h, tile) for x in range(x0 + ((y - y0) // tile % 2) * tile, x0 + w, tile * 2))
    if kind == 'marble': s += ''.join(f'<path d="M{x0} {y} L{x0 + w} {y}" stroke="{b}" stroke-width="2"/>' for y in range(y0, y0 + h, tile)) + ''.join(f'<path d="M{x} {y0} L{x} {y0 + h}" stroke="{b}" stroke-width="2"/>' for x in range(x0, x0 + w, tile * 2)) + f'<path d="M{x0 + w * 0.3} {y0 + h * 0.2} q60 40 120 10 t140 30" stroke="#ffffff" stroke-opacity=".35" stroke-width="3" fill="none"/>'
    if kind == 'boards': s += ''.join(f'<path d="M{x0} {y} L{x0 + w} {y}" stroke="{b}" stroke-width="2"/>' for y in range(y0, y0 + h, 22)) + ''.join(f'<path d="M{x} {y} L{x} {y + 22}" stroke="{b}" stroke-width="2"/>' for y in range(y0, y0 + h, 22) for x in range(x0 + (y * 7) % 90, x0 + w, 180))
    return s

def gates(x, y, n=5):
    return ''.join(box(x + k * 92, y, 26, 70, 54, '#8a9098', top='#c8ccd2') + f'<rect x="{x + k * 92 + 4}" y="{y - 64}" width="18" height="10" fill="#2a2e34"/><rect x="{x + k * 92 + 8}" y="{y - 62}" width="10" height="6" fill="#5ae07a"/><rect x="{x + k * 92 + 28}" y="{y - 42}" width="58" height="7" rx="3" fill="#e0302a"/>' for k in range(n))

def escalator(x, y, label='TO PLATFORM'):
    s = box(x, y, 150, 30, 330, '#6a6e76', top='#9aa0a8') + ''.join(f'<path d="M{x + 6} {y - 34 - k * 26} L{x + 144} {y - 34 - k * 26}" stroke="#4a4e56" stroke-width="2"/>' for k in range(11))
    s += box(x - 12, y, 12, 40, 330, '#3a3e44', top='#2a2e34') + box(x + 150, y, 12, 40, 330, '#3a3e44', top='#2a2e34')
    return s + f'<rect x="{x}" y="{y + 6}" width="150" height="22" rx="4" fill="{BLUE}"/><text x="{x + 75}" y="{y + 22}" text-anchor="middle" font-family="Arial Black" font-size="13" fill="#fff">{label} ↑</text>'

def board(x, y, w, title, rows):
    s = f'<rect x="{x}" y="{y}" width="{w}" height="{40 + 26 * len(rows)}" rx="6" fill="#14161a" stroke="#3a3e44" stroke-width="4"/><text x="{x + 14}" y="{y + 28}" font-family="Arial Black" font-size="18" fill="{YEL}">{title}</text>'
    for k, (a, b) in enumerate(rows): s += f'<text x="{x + 14}" y="{y + 56 + k * 26}" font-family="Arial" font-weight="700" font-size="16" fill="#e8ecf0">{a}</text><text x="{x + w - 14}" y="{y + 56 + k * 26}" text-anchor="end" font-family="Arial" font-weight="700" font-size="16" fill="#5ae07a">{b}</text>'
    return s

def p_westgate():
    """West Gate: the old brick station by the city gate: arched windows, iron columns, a big clock, a wooden ticket booth,
    checker tiles, benches and palms in pots."""
    rng = random.Random(11); s = hall_floor(0, -150, 1400, 470, '#e8e0d0', '#5a4a3a', 48, 'check')
    s += '<rect x="0" y="-320" width="1400" height="170" fill="#a8503a"/>' + ''.join(f'<path d="M0 {y} L1400 {y}" stroke="#8a3a28" stroke-width="2"/>' for y in range(-320, -150, 14)) + ''.join(f'<path d="M{x} {y} L{x} {y + 14}" stroke="#8a3a28" stroke-width="2"/>' for y in range(-320, -150, 14) for x in range((y // 14 % 2) * 20, 1400, 40))
    for x in (90, 330, 1020, 1260):   # arched windows with the city outside
        s += f'<path d="M{x - 50} -170 L{x - 50} -270 Q{x} -320 {x + 50} -270 L{x + 50} -170 Z" fill="#a8d4f0" stroke="#3a2a22" stroke-width="6"/><path d="M{x} -310 L{x} -170 M{x - 50} -230 L{x + 50} -230" stroke="#3a2a22" stroke-width="4"/>'
    s += f'<circle cx="700" cy="-250" r="54" fill="#f4ecd8" stroke="#3a2a22" stroke-width="8"/><path d="M700 -250 L700 -288 M700 -250 L726 -238" stroke="#1e1a16" stroke-width="5" stroke-linecap="round"/>' + ''.join(f'<rect x="{700 + 44 * math.cos(a) - 2:.0f}" y="{-250 + 44 * math.sin(a) - 2:.0f}" width="4" height="4" fill="#1e1a16"/>' for a in [k * math.pi / 6 for k in range(12)])
    s += '<rect x="560" y="-196" width="280" height="30" fill="#2a4a3a"/><text x="700" y="-174" text-anchor="middle" font-family="Georgia, serif" font-weight="700" font-size="20" fill="#f2d68a">WEST GATE STATION</text>'
    for x in (220, 560, 840, 1180): s += box(x - 10, 150, 20, 300, 14, '#2a3a32', top='#3a4a42') + f'<rect x="{x - 18}" y="-154" width="36" height="12" fill="#2a3a32"/>'   # iron columns
    s += box(60, 40, 180, 110, 70, '#7a5a3a', top='#8a6a44') + '<rect x="90" y="-50" width="120" height="44" fill="#a8d4f0" stroke="#3a2a22" stroke-width="4"/><text x="150" y="-60" text-anchor="middle" font-family="Georgia, serif" font-weight="700" font-size="16" fill="#f2d68a">TICKETS</text>'
    s += gates(420, 120) + escalator(1060, 260, 'PLATFORM') + bench(260, 270) + bench(560, 300) + plant_pot(40, 300, rng, big=1.3) + plant_pot(960, 120, rng, big=1.3)
    s += board(900, -130, 300, 'DEPARTURES', [('Central', '2 min'), ('Bayfront', '6 min')])
    s += ash(340, 250) + ash(760, 180)
    return s

def p_central():
    """Central: the big modern hall: a glass roof letting light pour in, polished marble, a departure board, a coffee
    stand and a newsstand, an information desk, planters, a wide bank of gates, escalators up."""
    rng = random.Random(12); s = hall_floor(0, -150, 1400, 470, '#e4e6ea', '#cfd3da', 64, 'marble')
    g = uid('sky')
    s += f'<linearGradient id="{g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bfe2f8"/><stop offset="1" stop-color="#f4f8fc"/></linearGradient><rect x="0" y="-320" width="1400" height="170" fill="url(#{g})"/>'
    s += ''.join(f'<path d="M{x} -320 L{x} -150" stroke="#8a96a4" stroke-width="5"/>' for x in range(0, 1400, 100)) + ''.join(f'<path d="M0 {y} L1400 {y}" stroke="#8a96a4" stroke-width="3"/>' for y in (-290, -250, -200))
    s += ''.join(f'<path d="M{x} -150 L{x - 60} 320 L{x + 60} 320 L{x + 120} -150 Z" fill="#ffffff" opacity=".12"/>' for x in (150, 550, 950))   # light pouring in
    s += f'<rect x="440" y="-200" width="520" height="44" rx="6" fill="{BLUE}"/><text x="700" y="-170" text-anchor="middle" font-family="Arial Black" font-size="26" fill="#fff">VOLTARIS CENTRAL</text>'
    s += board(60, -130, 340, 'DEPARTURES', [('West Gate', '1 min'), ('Bayfront', '3 min'), ('West Gate', '7 min')])
    s += box(1040, 0, 200, 70, 70, '#3a2a22', top='#5a4032') + '<rect x="1040" y="-100" width="200" height="26" fill="#6a3a1a"/><text x="1140" y="-82" text-anchor="middle" font-family="Arial Black" font-size="16" fill="#ffe0c0">COFFEE</text>' + ''.join(f'<rect x="{1060 + k * 40}" y="-90" width="22" height="16" rx="3" fill="#f4f0e8"/>' for k in range(4))
    s += box(1260, 10, 120, 80, 50, '#2a5ab8', top='#4a7ad8') + '<text x="1320" y="-60" text-anchor="middle" font-family="Arial Black" font-size="12" fill="#fff">NEWS</text>' + ''.join(f'<rect x="{1268 + k * 26}" y="-48" width="20" height="28" fill="{c}"/>' for k, c in enumerate(('#f2c12e', '#e05a4a', '#5ae07a', '#ffffff')))
    s += box(580, 40, 240, 60, 60, '#f4f6f8', top='#dfe3ea') + '<rect x="600" y="-12" width="200" height="22" fill="{0}"/><text x="700" y="5" text-anchor="middle" font-family="Arial Black" font-size="14" fill="#fff">INFORMATION</text>'.format(BLUE)
    s += gates(200, 200, 7) + escalator(1040, 300, 'PLATFORM 1') + escalator(860, 300, 'PLATFORM 2')
    s += ''.join(box(x, 300, 60, 34, 40, '#8a8e96', top='#a8acb4') + P6.crown(rng, P6.blob(rng, x + 30, 252, 30, 18, 4, 10, 14), P6.GREEN, fleck=False) for x in (40, 1290))
    s += ash(460, 290) + ash(760, 150) + ash(150, 80)
    return s

def p_bayfront():
    """Bayfront: the seaside station: big windows on the sea, light wood and teal tiles, a wave mural, shell mosaic on the
    floor, a surfboard rack, an ice-cream kiosk, palms in pots, sun-shaped lamps."""
    rng = random.Random(13); s = hall_floor(0, -150, 1400, 470, '#e8d8b8', '#c8b088', 0, 'boards')
    g = uid('sea')
    s += f'<linearGradient id="{g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8ad0f0"/><stop offset=".55" stop-color="#cfeefa"/><stop offset=".56" stop-color="#3a9ac8"/><stop offset="1" stop-color="#2a7aa8"/></linearGradient><rect x="0" y="-320" width="1400" height="170" fill="url(#{g})"/>'
    s += ''.join(f'<path d="M{x} -320 L{x} -150" stroke="#f4f6f8" stroke-width="8"/>' for x in range(0, 1400, 200)) + '<path d="M0 -150 L1400 -150" stroke="#2a9aa8" stroke-width="10"/>'
    s += ''.join(f'<path d="M{x} -205 q20 -10 40 0" stroke="#ffffff" stroke-width="3" fill="none"/>' for x in range(30, 1400, 130))
    s += '<circle cx="1180" cy="-290" r="26" fill="#ffe08a"/>' + ''.join(f'<path d="M{x} -200 l10 -40 l10 40 Z" fill="#ffffff"/>' for x in (300, 820))   # the sun, little sails
    s += '<rect x="440" y="-150" width="520" height="56" fill="#2a9aa8"/>' + ''.join(f'<path d="M{440 + k * 52} -110 q26 -30 52 0" stroke="#bfeef4" stroke-width="5" fill="none"/>' for k in range(10))
    s += '<text x="700" y="-122" text-anchor="middle" font-family="Arial Black" font-size="24" fill="#ffffff">BAYFRONT STATION</text>'
    s += f'<circle cx="700" cy="160" r="90" fill="#f4e8d0" stroke="#c8a870" stroke-width="4"/>' + ''.join(f'<path d="M700 160 L{700 + 84 * math.cos(a):.0f} {160 + 84 * math.sin(a) * 0.6:.0f}" stroke="#d8b880" stroke-width="5"/>' for a in [k * math.pi / 8 for k in range(16)])   # the shell mosaic
    s += box(60, 60, 170, 80, 60, '#f4f6f8', top='#ffd0e0') + '<rect x="70" y="-40" width="150" height="24" fill="#e87aa8"/><text x="145" y="-22" text-anchor="middle" font-family="Arial Black" font-size="15" fill="#fff">ICE CREAM</text>' + ''.join(f'<circle cx="{90 + k * 32}" cy="-56" r="9" fill="{c}"/>' for k, c in enumerate(('#f8c0d0', '#ffe8a0', '#a8e0c8', '#d8b0f0')))
    s += ''.join(f'<rect x="{280 + k * 34}" y="{-60 - (k % 2) * 10}" width="24" height="110" rx="12" fill="{c}" stroke="#2a2e34" stroke-width="2"/>' for k, c in enumerate(('#f2c12e', '#2a9aa8', '#e05a4a'))) + box(270, 54, 110, 10, 30, '#8a5a34')   # surfboards in their rack
    s += gates(470, 300, 5) + escalator(1100, 250, 'PLATFORM') + bench(900, 120, '#c8a070') + plant_pot(40, 300, rng, '#2a9aa8', 1.3) + plant_pot(1360, 300, rng, '#2a9aa8', 1.3)
    s += ''.join(glow(x, -140, 70, '#ffe8a0', 0.5) + f'<circle cx="{x}" cy="-140" r="12" fill="#ffd84a"/>' for x in (150, 1250))
    s += ash(700, 260) + ash(980, 230)
    return s

# ---------------------------------------------------------------- the train inside, fuller
def p_inside_train():
    s = '<rect x="0" y="-320" width="1400" height="680" fill="#c8ccd2"/>'
    s += '<rect x="0" y="-320" width="1400" height="30" fill="#f4f6f8"/>' + ''.join(f'<rect x="{x}" y="-312" width="140" height="10" rx="5" fill="#fffbe8"/>' for x in range(30, 1400, 200))   # ceiling lights
    s += '<rect x="0" y="-290" width="1400" height="160" fill="#e8ecf0"/>'
    s += '<rect x="0" y="-290" width="1400" height="20" fill="#14161a"/>' + ''.join(f'<circle cx="{x}" cy="-280" r="5" fill="{"#5ae07a" if x < 700 else "#5a5e66"}"/>' for x in range(80, 1400, 120)) + '<text x="700" y="-275" text-anchor="middle" font-family="Arial Black" font-size="11" fill="#f2c12e">WEST GATE ● CENTRAL ● BAYFRONT</text>'   # the route strip
    for k in range(7):                                                                                                  # windows with the city going by, blurred
        x = 40 + k * 200; g = uid('sk')
        s += f'<linearGradient id="{g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8ac8f0"/><stop offset="1" stop-color="#d8eef8"/></linearGradient><rect x="{x}" y="-262" width="150" height="104" rx="12" fill="url(#{g})" stroke="#5a5e66" stroke-width="4"/>'
        s += ''.join(f'<rect x="{x + 8 + j * 30}" y="{-228 + (j * 37 % 30)}" width="26" height="{68 - (j * 37 % 30)}" fill="{["#5a7a98", "#8a9ab8", "#6a8aa8", "#9aaac8"][j % 4]}" opacity=".85"/>' for j in range(5))
        s += ''.join(f'<path d="M{x + 6} {-200 + j * 14} L{x + 144} {-200 + j * 14}" stroke="#ffffff" stroke-opacity=".35" stroke-width="2"/>' for j in range(3))
        if k in (1, 4): s += f'<rect x="{x + 20}" y="-150" width="110" height="20" rx="3" fill="#ffffff"/><rect x="{x + 24}" y="-147" width="40" height="14" fill="#e05a4a"/><text x="{x + 98}" y="-136" text-anchor="middle" font-family="Arial" font-weight="700" font-size="9" fill="#1e2128">POKé MART</text>'   # small adverts
    s += '<rect x="0" y="-128" width="1400" height="8" fill="#8a9098"/>' + ''.join(f'<path d="M{x} -128 l10 -14" stroke="#8a9098" stroke-width="3"/>' for x in range(20, 1400, 60))   # luggage racks
    def seats(y, flip=False):
        out = f'<rect x="0" y="{y}" width="1400" height="70" fill="#14284a"/>'
        for x in range(30, 1400, 200):
            if 400 < x < 560 or 880 < x < 1040: continue
            out += ''.join(f'<rect x="{x + j * 52}" y="{y + 6}" width="48" height="58" rx="10" fill="#2a5ab8" stroke="#14284a" stroke-width="2"/><path d="M{x + j * 52 + 6} {y + 20} l36 0 M{x + j * 52 + 6} {y + 34} l36 0" stroke="#4a7ad8" stroke-width="3"/>' for j in range(3))
        out += f'<rect x="1230" y="{y + 6}" width="150" height="58" rx="10" fill="#e8b02a"/><text x="1305" y="{y + 40}" text-anchor="middle" font-family="Arial Black" font-size="11" fill="#1e2128">PRIORITY SEATS</text>'
        return out
    s += seats(-120)
    s += '<rect x="0" y="-50" width="1400" height="300" fill="#9aa0a8"/>' + ''.join(f'<circle cx="{x}" cy="{y}" r="2" fill="#8a9098"/>' for x in range(20, 1400, 40) for y in range(-40, 250, 40))
    s += ''.join(f'<rect x="{x}" y="-50" width="140" height="300" fill="#e8b02a" opacity=".35"/><rect x="{x + 10}" y="-50" width="120" height="300" fill="#dce0e6" opacity=".5"/><rect x="{x}" y="-50" width="6" height="300" fill="#f2c12e"/><rect x="{x + 134}" y="-50" width="6" height="300" fill="#f2c12e"/>' for x in (420, 900))   # door zones
    s += seats(250)
    for x in (240, 640, 1040, 360, 760, 1160):                                                                        # poles and hanging straps
        s += f'<rect x="{x - 5}" y="-290" width="10" height="540" fill="#e8ecf0" stroke="#8a9098"/>' if x in (240, 640, 1040) else ''
    s += ''.join(f'<path d="M{x} -128 L{x} -100" stroke="#5a5e66" stroke-width="2"/><circle cx="{x}" cy="-92" r="8" fill="none" stroke="#e8b02a" stroke-width="3"/>' for x in range(60, 1400, 60))
    s += '<rect x="520" y="-320" width="360" height="40" rx="4" fill="#14161a"/><text x="700" y="-293" text-anchor="middle" font-family="Arial Black" font-size="18" fill="#f2c12e">NEXT: CENTRAL STATION</text>'
    s += '<rect x="1360" y="-290" width="40" height="540" fill="#3a3e44"/>' + ''.join(f'<path d="M1360 {y} L1400 {y + 10}" stroke="#2a2e34" stroke-width="3"/>' for y in range(-280, 250, 20))   # the gangway to the next car
    s += ash(600, 160) + ash(1100, 120) + ash(300, 60)
    return s

PANELS = [('Route: West Gate - Central - Bayfront', L.p_route, None, (-10, -10, 1100, 920), 0.5),
          ('From Above: Piers Only On The Pavements', L.p_plan, None, (-10, -10, 1460, 170), 0.95),
          ('The Line: Solid, Strong, Rails Hidden', p_viaduct, None, (-20, -460, 1640, 760), 0.6),
          ('Inside West Gate Station (Heritage Brick)', p_westgate, None, (-20, -330, 1440, 700), 0.5),
          ('Inside Central Station (Grand Glass Hall)', p_central, None, (-20, -330, 1440, 700), 0.5),
          ('Inside Bayfront Station (By The Sea)', p_bayfront, None, (-20, -330, 1440, 700), 0.5),
          ('Inside The Train', p_inside_train, None, (-20, -330, 1440, 700), 0.5)]

if __name__ == '__main__':
    out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    (out / 'lrt.json').write_text(json.dumps({'defs': DEFS.replace('</defs>', DEFS2 + P6.DEFS6 + '</defs>'), 'panels': [[n, f(), fl, vb, k] for n, f, fl, vb, k in PANELS]}), encoding='utf-8')
    print('ok lrt2', len(PANELS))
