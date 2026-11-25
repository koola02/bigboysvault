# Set 10, sheet d: Region 7 (the Solstice Desert's adobe houses, the pyramids, the temple, ruins, the Sunspire), Region 8
# (the Sky Palace and the great monuments of the Celestial Highlands) and Team Rocket's keep, in the approved building
# style. Footprints as on the map. The landscape pieces among the "monuments" (pools, gardens, nests, falls, sinkholes)
# are not buildings and come with their own regions' decorations.
import json, sys, pathlib, random, math
from buildings import build, sign, awning, window, door, lamp, plant, sh, uid, roof, wall_pattern, T, ST

def shade_ground(Wp, d=40): return f'<path d="M0 0 L{Wp} 0 L{Wp + d * 1.6} {d} L{d * 1.6} {d} Z" fill="#000" opacity=".22"/>'
def grad(c1, c2, horiz=True):
    g = uid('gr'); return g, f'<linearGradient id="{g}" x1="0" y1="0" x2="{1 if horiz else 0}" y2="{0 if horiz else 1}"><stop offset="0" stop-color="{c1}"/><stop offset="1" stop-color="{c2}"/></linearGradient>'

# ---- Region 7
def adobe(wt, storeys=1, text=None, seed=300):
    shop = {'sign': text, 'bg': '#8a4a22', 'fg': '#fff0d0', 'band': '#6a3a1a', 'awning': ('#c8643a', '#f2e2c8')} if text else None
    s, Wp, Hp = build(wt, storeys, 'stucco', '#d8a878', 'flat', 'stucco', '#c89868', seed=seed, door_col='#6a3a1a', frame='#a8744a', shop=shop, win_w=44, win_h=60)
    Fh = storeys * ST + 12
    vigas = ''.join(f'<rect x="{x}" y="{-Fh + 6}" width="14" height="12" rx="3" fill="#6a4424" stroke="#3a2410"/><rect x="{x + 2}" y="{-Fh + 8}" width="5" height="3" fill="#8a6038"/>' for x in range(20, int(Wp) - 20, 44))
    pots = ''.join(f'<path d="M{x - 9} 0 L{x - 12} -18 L{x + 12} -18 L{x + 9} 0 Z" fill="#b8643a" stroke="#6a3418"/>' for x in (20, Wp - 20))
    return s + vigas + pots, Wp, Hp

def pyramid(wt, dt, seed=310):
    Wp = wt * T; cx = Wp / 2; h = dt * T * 0.9 + 120
    rng = random.Random(seed); pid, pdef = wall_pattern('stone', '#d8b878', rng)
    s = pdef + shade_ground(Wp, 70)
    s += f'<path d="M0 0 L{cx} {-h} L{Wp} 0 Z" fill="url(#{pid})"/><path d="M{cx} {-h} L{Wp} 0 L{cx + Wp * 0.18} 0 Z" fill="#000" opacity=".28"/><path d="M0 0 L{cx} {-h} L{cx - Wp * 0.06} 0 Z" fill="#fff" opacity=".12"/>'
    s += ''.join(f'<path d="M{cx - (k / 12) * cx:.0f} {-h + (k / 12) * h:.0f} L{cx + (k / 12) * cx:.0f} {-h + (k / 12) * h:.0f}" stroke="#a88a58" stroke-width="2"/>' for k in range(1, 12))
    s += f'<path d="M{cx} {-h} L{cx - h * 0.09} {-h * 0.88} L{cx + h * 0.09} {-h * 0.88} Z" fill="#f2c94c" stroke="#a8802a"/>'
    s += f'<path d="M{cx - 44} 0 L{cx - 44} -110 L{cx} -150 L{cx + 44} -110 L{cx + 44} 0 Z" fill="#2a1e14"/><path d="M{cx - 54} 0 L{cx - 54} -114 L{cx} -160 L{cx + 54} -114 L{cx + 54} 0" fill="none" stroke="#b8985a" stroke-width="8"/>'
    return s, Wp, h + 20

def desert_temple():
    Wp = 14 * T; rng = random.Random(320); pid, pdef = wall_pattern('stone', '#d0a86a', rng)
    s = pdef + shade_ground(Wp, 60)
    for x0, x1 in ((0, 300), (Wp - 300, Wp)):   # the two great pylons, leaning in
        s += f'<path d="M{x0} 0 L{x1} 0 L{x1 - 26} -420 L{x0 + 26} -420 Z" fill="url(#{pid})" stroke="#8a6a3a" stroke-width="2"/><rect x="{x0 + 20}" y="-436" width="{x1 - x0 - 40}" height="18" fill="#b8905a"/>'
        s += ''.join(f'<rect x="{x0 + 60 + k * 64}" y="-330" width="40" height="160" fill="#8a6a3a" opacity=".35"/>' for k in range(3))
    s += f'<rect x="300" y="-300" width="{Wp - 600}" height="300" fill="url(#{pid})"/><rect x="290" y="-316" width="{Wp - 580}" height="20" fill="#b8905a"/>'
    s += ''.join(f'<rect x="{x}" y="-280" width="34" height="280" fill="#e0c088" stroke="#8a6a3a"/><rect x="{x - 6}" y="-292" width="46" height="16" fill="#c8a060"/>' for x in range(330, Wp - 330, 70))
    s += f'<path d="M{Wp / 2 - 56} 0 L{Wp / 2 - 56} -190 L{Wp / 2 + 56} -190 L{Wp / 2 + 56} 0 Z" fill="#2a1e14"/>'
    s += f'<circle cx="{Wp / 2}" cy="-360" r="34" fill="#f2c94c" stroke="#a8802a" stroke-width="4"/>' + ''.join(f'<path d="M{Wp / 2 + 34 * math.cos(a):.0f} {-360 + 34 * math.sin(a):.0f} L{Wp / 2 + 60 * math.cos(a):.0f} {-360 + 60 * math.sin(a):.0f}" stroke="#f2c94c" stroke-width="4"/>' for a in [k * math.pi / 6 for k in range(12)])
    return s, Wp, 470

def ruin(wt=5, tint='#a89a86', seed=330):
    Wp = wt * T; rng = random.Random(seed); pid, pdef = wall_pattern('stone', tint, rng)
    s = pdef + shade_ground(Wp, 30)
    s += f'<path d="M0 0 L0 -150 L40 -170 L70 -130 L110 -150 L130 -90 L170 -110 L190 -60 L{Wp} -70 L{Wp} 0 Z" fill="url(#{pid})" stroke="#5a5048" stroke-width="2"/>'
    s += f'<rect x="{Wp - 70}" y="-260" width="40" height="260" fill="url(#{pid})" stroke="#5a5048"/><path d="M{Wp - 74} -260 L{Wp - 26} -260 L{Wp - 34} -280 L{Wp - 60} -270 Z" fill="#8a7c6a"/>'
    s += ''.join(f'<ellipse cx="{rng.uniform(10, Wp - 10):.0f}" cy="{rng.uniform(-8, 6):.0f}" rx="{rng.uniform(8, 18):.0f}" ry="{rng.uniform(5, 10):.0f}" fill="#8a7c6a" stroke="#5a5048"/>' for _ in range(6))
    s += f'<path d="M60 -40 Q80 -90 70 -150 M150 -30 Q170 -70 160 -110" stroke="#5f8a3a" stroke-width="3" fill="none"/>'
    return s, Wp, 300

def sunspire():
    Wp = 6 * T; cx = Wp / 2; g, gd = grad('#f0d098', '#b8884a')
    s = gd + shade_ground(Wp, 50) + f'<rect x="20" y="-60" width="{Wp - 40}" height="60" fill="#c8a06a" stroke="#8a6a3a"/>'
    s += f'<path d="M{cx - 90} -60 L{cx - 30} -820 L{cx + 30} -820 L{cx + 90} -60 Z" fill="url(#{g})" stroke="#8a6a3a" stroke-width="2"/>'
    s += ''.join(f'<path d="M{cx - 88 + k * 7.5:.0f} {-60 - k * 95} L{cx + 88 - k * 7.5:.0f} {-60 - k * 95}" stroke="#a87a44" stroke-width="3"/>' for k in range(1, 8))
    s += f'<path d="M{cx - 30} -820 L{cx} -900 L{cx + 30} -820 Z" fill="#f2c94c" stroke="#a8802a"/><circle cx="{cx}" cy="-905" r="16" fill="#fff4b0"/><circle cx="{cx}" cy="-905" r="60" fill="#fff4b0" opacity=".2"/>'
    s += f'<path d="M{cx - 30} 0 L{cx - 30} -100 Q{cx} -130 {cx + 30} -100 L{cx + 30} 0 Z" fill="#2a1e14"/>'
    return s, Wp, 980

# ---- Region 8
def columns(x0, x1, y0, h, n, col='#f4f2ec'):
    step = (x1 - x0) / (n - 1)
    return ''.join(f'<rect x="{x0 + k * step - 14:.0f}" y="{y0 - h}" width="28" height="{h}" fill="{col}" stroke="#a8a49c"/><rect x="{x0 + k * step - 14:.0f}" y="{y0 - h}" width="8" height="{h}" fill="#fff" opacity=".5"/><rect x="{x0 + k * step + 6:.0f}" y="{y0 - h}" width="8" height="{h}" fill="#000" opacity=".1"/>'
                   f'<rect x="{x0 + k * step - 20:.0f}" y="{y0 - h - 10}" width="40" height="12" fill="#e8e4da" stroke="#a8a49c"/><rect x="{x0 + k * step - 20:.0f}" y="{y0 - 10}" width="40" height="10" fill="#e8e4da" stroke="#a8a49c"/>' for k in range(n))

def parthenon(wt=12):
    Wp = wt * T
    s = shade_ground(Wp, 40) + ''.join(f'<rect x="{-10 + k * 10}" y="{-k * 14}" width="{Wp + 20 - k * 20}" height="14" fill="#e8e4da" stroke="#b8b4aa"/>' for k in range(3))
    s += f'<rect x="40" y="-300" width="{Wp - 80}" height="260" fill="#cfcbc2"/>' + columns(60, Wp - 60, -42, 250, 9)
    s += f'<rect x="30" y="-330" width="{Wp - 60}" height="36" fill="#eeeae0" stroke="#a8a49c"/>' + ''.join(f'<rect x="{x}" y="-324" width="14" height="24" fill="#cfcbc2"/>' for x in range(46, Wp - 46, 40))
    s += f'<path d="M20 -330 L{Wp / 2} -430 L{Wp - 20} -330 Z" fill="#f4f2ec" stroke="#a8a49c" stroke-width="2"/><path d="M60 -336 L{Wp / 2} -416 L{Wp - 60} -336 Z" fill="#e4e0d6"/>'
    s += f'<path d="M20 -330 L{Wp / 2} -430 L{Wp / 2} -480 L20 -380 Z" fill="#d8d4ca" opacity=".8"/><path d="M{Wp - 20} -330 L{Wp / 2} -430 L{Wp / 2} -480 L{Wp - 20} -380 Z" fill="#b8b4aa" opacity=".8"/>'
    return s, Wp, 500

def rotunda(wt=12):
    Wp = wt * T; cx = Wp / 2; r = Wp * 0.36
    g, gd = grad('#fff4c8', '#c8a040')
    s = gd + shade_ground(Wp, 40) + f'<ellipse cx="{cx}" cy="-10" rx="{r + 40}" ry="26" fill="#e8e4da" stroke="#b8b4aa"/>'
    s += f'<rect x="{cx - r}" y="-280" width="{2 * r}" height="270" fill="#cfcbc2"/>' + columns(cx - r + 10, cx + r - 10, -14, 260, 8)
    s += f'<rect x="{cx - r - 14}" y="-310" width="{2 * r + 28}" height="32" fill="#eeeae0" stroke="#a8a49c"/>'
    s += f'<path d="M{cx - r} -310 A{r} {r * 0.75} 0 0 1 {cx + r} -310 Z" fill="url(#{g})" stroke="#a8802a" stroke-width="2"/>' + ''.join(f'<path d="M{cx + (k - 3) * r / 3.5:.0f} -310 Q{cx + (k - 3) * r / 7:.0f} {-310 - r * 0.6:.0f} {cx} {-310 - r * 0.75:.0f}" stroke="#a8802a" stroke-width="2" fill="none"/>' for k in range(7))
    s += f'<rect x="{cx - 6}" y="{-310 - r * 0.75 - 40:.0f}" width="12" height="40" fill="#c8a040"/><circle cx="{cx}" cy="{-310 - r * 0.75 - 46:.0f}" r="10" fill="#fff4c8" stroke="#a8802a"/>'
    return s, Wp, 330 + r * 0.75 + 70

def stepped(wt, levels, top_temple, tint='#d8c8a8', seed=340):
    Wp = wt * T; cx = Wp / 2; rng = random.Random(seed); pid, pdef = wall_pattern('stone', tint, rng)
    s = pdef + shade_ground(Wp, 60); h = 70
    for k in range(levels):
        w = Wp * (1 - k / (levels + 1.2)); y = -k * h
        s += f'<rect x="{cx - w / 2:.0f}" y="{y - h}" width="{w:.0f}" height="{h}" fill="url(#{pid})" stroke="#8a7a5a"/><rect x="{cx - w / 2:.0f}" y="{y - h}" width="{w:.0f}" height="8" fill="#fff" opacity=".25"/><rect x="{cx + w / 2 - 20:.0f}" y="{y - h}" width="20" height="{h}" fill="#000" opacity=".2"/>'
    s += ''.join(f'<rect x="{cx - 40}" y="{-k * 18 - 18}" width="80" height="18" fill="{sh(tint, 1.1)}" stroke="#8a7a5a"/>' for k in range(int(levels * h / 18)))
    top = -levels * h
    if top_temple: s += f'<rect x="{cx - 70}" y="{top - 90}" width="140" height="90" fill="{sh(tint, 1.05)}" stroke="#8a7a5a"/><path d="M{cx - 80} {top - 90} L{cx} {top - 130} L{cx + 80} {top - 90} Z" fill="#c8a040" stroke="#8a6a2a"/><rect x="{cx - 20}" y="{top - 60}" width="40" height="60" fill="#2a1e14"/>'
    return s, Wp, levels * h + 150

def sky_palace():
    Wp = 16 * T; g, gd = grad('#fff4c8', '#c8a040')
    s = gd + shade_ground(Wp, 50)
    s += ''.join(f'<rect x="{-10 + k * 12}" y="{-k * 14}" width="{Wp + 20 - k * 24}" height="14" fill="#f4f2ec" stroke="#c8c4ba"/>' for k in range(3))
    s += f'<rect x="60" y="-330" width="{Wp - 120}" height="290" fill="#f2f0ea" stroke="#c8c4ba"/>' + columns(90, Wp - 90, -42, 280, 13, '#fbfaf6')
    s += f'<rect x="50" y="-362" width="{Wp - 100}" height="34" fill="#f8f6f0" stroke="#c8a040" stroke-width="3"/>'
    for cx, r in ((Wp / 2, 170), (190, 90), (Wp - 190, 90)):
        s += f'<rect x="{cx - r}" y="{-362 - r * 0.5:.0f}" width="{2 * r}" height="{r * 0.5:.0f}" fill="#f2f0ea" stroke="#c8c4ba"/><path d="M{cx - r} {-362 - r * 0.5:.0f} A{r} {r * 0.9} 0 0 1 {cx + r} {-362 - r * 0.5:.0f} Z" fill="url(#{g})" stroke="#a8802a" stroke-width="2"/>'
        s += f'<rect x="{cx - 5}" y="{-362 - r * 1.4 - 40:.0f}" width="10" height="40" fill="#c8a040"/><circle cx="{cx}" cy="{-362 - r * 1.4 - 46:.0f}" r="9" fill="#fff4c8"/>'
    s += f'<path d="M{Wp / 2 - 70} 0 L{Wp / 2 - 70} -200 A70 70 0 0 1 {Wp / 2 + 70} -200 L{Wp / 2 + 70} 0 Z" fill="#c8d8f0" stroke="#c8a040" stroke-width="5"/>'
    s += ''.join(f'<path d="M{x} 0 L{x} -150 A26 26 0 0 1 {x + 52} -150 L{x + 52} 0 Z" fill="#b8c8e4" opacity=".8"/>' for x in (160, 300, Wp - 352, Wp - 212))
    return s, Wp, 362 + 170 * 1.4 + 70

def small(kind):
    if kind == 'pavilion':
        Wp = 4 * T; s = shade_ground(Wp, 24) + f'<ellipse cx="{Wp / 2}" cy="-6" rx="{Wp / 2}" ry="16" fill="#e8e4da" stroke="#b8b4aa"/>' + columns(30, Wp - 30, -10, 180, 4)
        g, gd = grad('#fff4c8', '#c8a040'); s += gd + f'<path d="M0 -190 L{Wp / 2} -290 L{Wp} -190 Z" fill="url(#{g})" stroke="#a8802a" stroke-width="2"/>'
        return s, Wp, 310
    if kind == 'arch':
        Wp = 4 * T; s = shade_ground(Wp, 20) + f'<path d="M0 0 L0 -300 L{Wp} -300 L{Wp} 0 L{Wp - 60} 0 L{Wp - 60} -170 A{Wp / 2 - 60} {Wp / 2 - 60} 0 0 0 60 -170 L60 0 Z" fill="#f2f0ea" stroke="#b8b4aa" stroke-width="2"/>'
        return s + f'<rect x="-10" y="-330" width="{Wp + 20}" height="32" fill="#f8f6f0" stroke="#c8a040" stroke-width="3"/><rect x="{Wp / 2 - 60}" y="-290" width="120" height="30" fill="#c8a040" opacity=".6"/>', Wp, 350
    if kind == 'rockarch':
        Wp = 6 * T; s = shade_ground(Wp, 20) + f'<path d="M0 0 C-10 -120 20 -240 110 -270 C200 -300 300 -250 {Wp} -150 L{Wp} 0 L{Wp - 70} 0 C{Wp - 80} -120 {Wp - 160} -190 200 -180 C130 -170 80 -100 80 0 Z" fill="#b8643a" stroke="#7a3a1a" stroke-width="2"/>'
        return s + ''.join(f'<path d="M{x} {y} L{x + 60} {y + 4}" stroke="#8a4a22" stroke-width="3"/>' for x, y in ((40, -200), (180, -250), (300, -200), (20, -100))), Wp, 300
    if kind == 'obelisk':
        Wp = 2 * T; cx = Wp / 2
        return shade_ground(Wp, 20) + f'<rect x="4" y="-30" width="{Wp - 8}" height="30" fill="#e8e4da" stroke="#b8b4aa"/><path d="M{cx - 30} -30 L{cx - 20} -420 L{cx} -460 L{cx + 20} -420 L{cx + 30} -30 Z" fill="#f2f0ea" stroke="#b8b4aa"/><path d="M{cx} -460 L{cx + 20} -420 L{cx + 30} -30 L{cx} -30 Z" fill="#000" opacity=".12"/><path d="M{cx - 20} -420 L{cx} -460 L{cx + 20} -420 Z" fill="#c8a040"/>', Wp, 480
    if kind == 'statue':
        Wp = 4 * T; cx = Wp / 2
        s = shade_ground(Wp, 24) + f'<rect x="20" y="-90" width="{Wp - 40}" height="90" fill="#e8e4da" stroke="#b8b4aa"/><rect x="10" y="-100" width="{Wp - 20}" height="14" fill="#f4f2ec" stroke="#b8b4aa"/>'
        s += f'<path d="M{cx - 30} -100 L{cx - 22} -230 L{cx + 22} -230 L{cx + 30} -100 Z" fill="#f2f0ea" stroke="#b8b4aa"/><circle cx="{cx}" cy="-252" r="22" fill="#f2f0ea" stroke="#b8b4aa"/>'
        s += f'<path d="M{cx - 22} -220 C{cx - 120} -300 {cx - 130} -180 {cx - 110} -140 C{cx - 80} -170 {cx - 50} -190 {cx - 22} -190 Z M{cx + 22} -220 C{cx + 120} -300 {cx + 130} -180 {cx + 110} -140 C{cx + 80} -170 {cx + 50} -190 {cx + 22} -190 Z" fill="#f8f6f0" stroke="#b8b4aa"/>'
        return s, Wp, 320

# ---- Team Rocket's keep
def rocket_keep():
    Wp = 10 * T; rng = random.Random(360); pid, pdef = wall_pattern('stone', '#5a5660', rng)
    s = pdef + shade_ground(Wp, 50) + f'<rect x="60" y="-300" width="{Wp - 120}" height="300" fill="url(#{pid})"/>'
    for x in (0, Wp - 130):
        s += f'<rect x="{x}" y="-420" width="130" height="420" fill="url(#{pid})"/><rect x="{x + 100}" y="-420" width="30" height="420" fill="#000" opacity=".2"/>'
        s += ''.join(f'<rect x="{x + k * 34}" y="-450" width="24" height="32" fill="url(#{pid})"/>' for k in range(4))
        s += f'<path d="M{x + 50} -300 L{x + 50} -260 L{x + 80} -260 L{x + 80} -300 A15 15 0 0 0 {x + 50} -300 Z" fill="#1a1416"/>'
    s += ''.join(f'<rect x="{60 + k * 40}" y="-326" width="26" height="28" fill="url(#{pid})"/>' for k in range(int((Wp - 120) / 40)))
    s += f'<path d="M{Wp / 2 - 60} 0 L{Wp / 2 - 60} -150 A60 60 0 0 1 {Wp / 2 + 60} -150 L{Wp / 2 + 60} 0 Z" fill="#2a1e1a" stroke="#3a3436" stroke-width="8"/>' + ''.join(f'<path d="M{Wp / 2 - 50 + k * 20} -200 L{Wp / 2 - 50 + k * 20} 0" stroke="#3a3436" stroke-width="5"/>' for k in range(6))
    for x in (170, Wp - 216):
        s += f'<rect x="{x}" y="-280" width="46" height="110" fill="#b8202a" stroke="#6a0e14"/><path d="M{x} -170 L{x + 23} -156 L{x + 46} -170 Z" fill="#b8202a"/><text x="{x + 23}" y="-214" text-anchor="middle" font-family="Arial Black" font-size="34" fill="#f4f0e8">R</text>'
    s += ''.join(f'<rect x="{x - 3}" y="-150" width="6" height="18" fill="#2a2a2e"/><ellipse cx="{x}" cy="-160" rx="7" ry="10" fill="#ffb347"/>' for x in (Wp / 2 - 90, Wp / 2 + 90))
    return s, Wp, 480

SHEET_D = [('Adobe House', lambda: adobe(4, seed=301), 'desert_sand'), ('Adobe House (Long)', lambda: adobe(6, seed=302), 'desert_sand'), ('Oasis Inn', lambda: adobe(8, 2, 'INN', 303), 'desert_sand'),
           ('Pyramid', lambda: pyramid(12, 9), 'desert_sand'), ('Great Pyramid', lambda: pyramid(18, 13, 311), 'desert_sand'), ('Desert Temple', desert_temple, 'desert_sand'),
           ('Sunspire', sunspire, 'desert_sand'), ('Ruin', ruin, 'dry_grass'), ('Desert Ruin', lambda: ruin(6, '#d0a878', 331), 'desert_sand'),
           ('Step Pyramid', lambda: stepped(12, 5, True), 'desert_sand'), ('Ziggurat', lambda: stepped(14, 4, True, '#c8a878', 341), 'desert_sand'), ('Rock Arch', lambda: small('rockarch'), 'desert_sand'),
           ('Sky Palace', sky_palace, 'marble'), ('Parthenon', parthenon, 'marble'), ('Rotunda', rotunda, 'marble'), ('Small Rotunda', lambda: rotunda(8), 'marble'),
           ('Pavilion', lambda: small('pavilion'), 'meadow'), ('Sky Arch', lambda: small('arch'), 'marble'), ('Obelisk', lambda: small('obelisk'), 'marble'), ('Guardian Statue', lambda: small('statue'), 'marble'),
           ("Team Rocket's Keep", rocket_keep, 'basalt_flagstones')]

if __name__ == '__main__':
    out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    items = []
    for name, f, fl in SHEET_D:
        s, Wp, Hp = f(); items.append([name, s, Wp, Hp, fl])
    (out / 'buildings_d.json').write_text(json.dumps({'items': items}), encoding='utf-8')
    print('ok sheet 10d', len(items))
