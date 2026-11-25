# Set 13 (the owner, 26 Nov 2026: "Lets do caves etc"): the caves and their entrances, for approval before anything goes
# into the game. Same style and scale as the approved sets (64 px a map square, the foot at 0,0, light from the upper
# left, natural outlines with no hard square edges; man-made places, the subway, keep their straight lines).
#   sheet a: the six cave entrances (outside)   sheet b: inside each cave (walls, floor, the way out)   sheet c: cave things
#   python caves.py <work dir>   then SET=caves_a|caves_b|caves_c COLS=6 node props_sheet2.mjs <work dir> <floors> <out.png>
import sys, json, pathlib, random, math
from props import DEFS, shadow
from props2 import DEFS2
from buildings import sh, uid
from buildings25 import box, face, P
import props6 as P6

def lump(rng, cx, cy, rx, ry, col, n=11, j=0.22, edge='#00000066'):
    """An irregular rock: a wobbly outline, lit from the upper left, with a crack or two."""
    pts = [(cx + math.cos(a) * rx * (1 + rng.uniform(-j, j)), cy + math.sin(a) * ry * (1 + rng.uniform(-j, j))) for a in [k * math.tau / n + rng.uniform(-0.15, 0.15) for k in range(n)]]
    g = uid('lp')
    d = ' L'.join(f'{x:.1f} {y:.1f}' for x, y in pts) + ' Z'
    s = (f'<radialGradient id="{g}" cx=".32" cy=".28" r=".85"><stop offset="0" stop-color="{sh(col, 1.3)}"/><stop offset=".55" stop-color="{col}"/><stop offset="1" stop-color="{sh(col, 0.55)}"/></radialGradient>'
         f'<path d="M{d}" fill="url(#{g})" stroke="{edge}" stroke-width="1.4" stroke-linejoin="round"/>')
    for _ in range(rng.randint(1, 2)):
        a = rng.uniform(0, math.tau); x1, y1 = cx + math.cos(a) * rx * 0.2, cy + math.sin(a) * ry * 0.2
        s += f'<path d="M{x1:.1f} {y1:.1f} l{rng.uniform(-14, 14):.1f} {rng.uniform(6, 16):.1f} l{rng.uniform(-8, 8):.1f} {rng.uniform(6, 12):.1f}" stroke="{sh(col, 0.5)}" stroke-width="1.3" fill="none"/>'
    return s

def glow(cx, cy, r, col, a=0.55):
    g = uid('gl')
    return f'<radialGradient id="{g}"><stop offset="0" stop-color="{col}" stop-opacity="{a}"/><stop offset="1" stop-color="{col}" stop-opacity="0"/></radialGradient><ellipse cx="{cx}" cy="{cy}" rx="{r}" ry="{r * 0.7:.1f}" fill="url(#{g})"/>'

def opening(cx, w, h, inner, base=0):
    """A dark way in under an arch, deeper towards the middle, a little of the cave's own light inside."""
    g = uid('op')
    d = f'M{cx - w / 2} {base} L{cx - w / 2} {base - h * 0.55} Q{cx - w / 2} {base - h} {cx} {base - h} Q{cx + w / 2} {base - h} {cx + w / 2} {base - h * 0.55} L{cx + w / 2} {base} Z'
    return (f'<radialGradient id="{g}" cx=".5" cy=".85" r=".8"><stop offset="0" stop-color="{inner}"/><stop offset=".45" stop-color="#0c0a0a"/><stop offset="1" stop-color="#040404"/></radialGradient>'
            f'<path d="{d}" fill="url(#{g})" stroke="#000" stroke-width="2"/>')

# ---------------------------------------------------------------- sheet a: the entrances
ENT = {   # rock colour, the light inside, a second rock colour
    'rock': ('#8a8070', '#6a5a3a', '#7a7262'), 'volcanic': ('#3e3638', '#ff6a1a', '#2e2a2c'), 'ice': ('#9ccbe6', '#6ae0ff', '#c8e6f6'),
}
def rocky_entrance(kind, seed=1):
    rng = random.Random(seed); col, inner, col2 = ENT[kind]
    s = shadow(260, 60, 0.3)
    s += f'<ellipse cx="0" cy="-4" rx="118" ry="20" fill="{sh(col, 0.7)}" opacity=".55"/>'          # trodden ground at the mouth
    # the outcrop: big rocks at the back, smaller at the sides, the arch in the middle
    for cx, cy, rx, ry in ((-70, -120, 70, 62), (60, -130, 80, 70), (0, -170, 70, 50), (-110, -60, 46, 52), (112, -62, 48, 54)):
        s += lump(rng, cx, cy, rx, ry, col if rng.random() < 0.6 else col2)
    s += opening(0, 92, 112, inner, -6)
    for k in range(9):    # the arch stones round the way in
        a = math.pi + k * math.pi / 8; x, y = math.cos(a) * 56, -62 + math.sin(a) * 66
        s += lump(rng, x, y if y < -10 else -14, 16, 13, sh(col, 1.06), n=8, j=0.18)
    s += lump(rng, -58, -12, 22, 14, col2) + lump(rng, 60, -12, 24, 15, col2)
    if kind == 'rock':     # moss on top, ivy hanging
        for cx, cy in ((-60, -170), (40, -190), (90, -150), (-20, -205)):
            s += P6.crown(rng, P6.blob(rng, cx, cy, 26, 12, 4, 8, 12), P6.GREEN)
        s += ''.join(f'<path d="M{x} -118 q{rng.uniform(-6, 6):.0f} 24 {rng.uniform(-4, 4):.0f} {rng.uniform(30, 52):.0f}" stroke="#3f7a34" stroke-width="3" fill="none"/>' for x in (-38, -22, 26, 40))
    if kind == 'volcanic':  # glowing cracks and a warm breath from inside
        s += glow(0, -40, 90, '#ff7a2a', 0.5)
        s += ''.join(f'<path d="M{x} {y} l{rng.uniform(-10, 10):.0f} {rng.uniform(10, 20):.0f} l{rng.uniform(-8, 8):.0f} {rng.uniform(8, 16):.0f}" stroke="#ff9a3a" stroke-width="2.4" fill="none"/>' for x, y in ((-90, -140), (70, -170), (110, -90), (-120, -80), (20, -200)))
    if kind == 'ice':       # icicles along the arch, frost on top, a cold light
        s += glow(0, -50, 80, '#8ae8ff', 0.45)
        s += ''.join(f'<path d="M{x - 4} {-112 + abs(x) * 0.5} L{x} {-112 + abs(x) * 0.5 + rng.uniform(14, 30):.0f} L{x + 4} {-112 + abs(x) * 0.5}" fill="#e8f8ff" stroke="#8ab8d8" stroke-width=".8"/>' for x in range(-40, 44, 9))
        s += ''.join(f'<ellipse cx="{x}" cy="{y}" rx="{rng.uniform(18, 30):.0f}" ry="7" fill="#f6fbff" opacity=".9"/>' for x, y in ((-70, -176), (50, -212), (0, -218), (110, -114)))
    return s

def barrow(seed=2):
    """Mire Barrow: a grassy burial mound in the marsh, a stone doorway with a carved lintel, roots and mist."""
    rng = random.Random(seed); s = shadow(270, 64, 0.3)
    g = uid('mb')
    s += f'<radialGradient id="{g}" cx=".4" cy=".3" r=".8"><stop offset="0" stop-color="#6a8a4a"/><stop offset=".6" stop-color="#4a6a34"/><stop offset="1" stop-color="#2a3e22"/></radialGradient>'
    s += f'<path d="M-140 -6 Q-150 -120 -40 -170 Q40 -212 120 -130 Q150 -80 142 -6 Z" fill="url(#{g})" stroke="#1e2a18" stroke-width="1.5"/>'
    s += ''.join(f'<path d="M{x:.0f} {y:.0f} q2 -10 -2 -16 M{x + 4:.0f} {y:.0f} q3 -9 6 -14" stroke="#7a9a4a" stroke-width="2" fill="none"/>' for x, y in [(rng.uniform(-120, 120), rng.uniform(-150, -30)) for _ in range(40)])
    s += box(-52, -4, 18, 92, 16, '#7a7870') + box(36, -4, 18, 92, 16, '#7a7870')                   # the standing stones
    s += opening(1, 70, 92, '#2a3a2a', -4)
    s += box(-62, -96, 126, 22, 20, '#8a8880', top='#a8a69c')                                         # the lintel, carved
    s += ''.join(f'<path d="M{x} -86 m-6 0 a6 6 0 1 1 6 6 a3 3 0 1 1 -3 -3" stroke="#4a4844" stroke-width="1.6" fill="none"/>' for x in (-30, 0, 30))
    s += ''.join(f'<path d="M{x} -96 q{rng.uniform(-6, 6):.0f} 20 {rng.uniform(-8, 8):.0f} {rng.uniform(26, 44):.0f}" stroke="#5a4030" stroke-width="2.5" fill="none"/>' for x in (-44, -20, 16, 40))
    s += ''.join(f'<ellipse cx="{x}" cy="{y}" rx="{rx}" ry="9" fill="#e8f0e8" opacity=".35"/>' for x, y, rx in ((-90, -14, 60), (80, -10, 70), (0, 4, 90)))
    return s

def subway_entrance(seed=3):
    """Underline Subway: steps down between low walls, railings, the line's round sign (built, so straight edges)."""
    s = shadow(240, 50, 0.25)
    s += box(-110, -2, 220, 10, 120, '#b8bcc2', top='#c8ccd2')                                       # the pavement edge
    s += f'<path d="M-70 -10 L70 -10 L70 -120 L-70 -120 Z" fill="#2a2e34"/>'                          # the stairwell
    for k in range(7):                                                                                 # the steps going down, darker as they go
        y = -112 + k * 15; s += f'<rect x="-66" y="{y}" width="132" height="10" fill="{sh("#8a8e96", 1 - k * 0.09)}"/><rect x="-66" y="{y + 10}" width="132" height="5" fill="{sh("#5a5e66", 1 - k * 0.09)}"/>'
    s += f'<rect x="-66" y="-10" width="132" height="10" fill="url(#{uid("x")})" opacity="0"/>' + glow(0, -14, 60, '#ffe8a0', 0.4)
    s += box(-88, -2, 20, 40, 124, '#d8dce2', top='#eef0f4') + box(68, -2, 20, 40, 124, '#d8dce2', top='#eef0f4')   # the low walls
    s += ''.join(f'<path d="M{x} -42 L{x} -70 M{x} -70 L{x + 124 * 0.2:.0f} {-70 - 124 * 0.28:.0f}" stroke="#3a4048" stroke-width="4"/>' for x in (-78, 78))
    s += f'<rect x="96" y="-178" width="6" height="176" fill="#3a4048"/><circle cx="99" cy="-190" r="26" fill="#ffffff" stroke="#c83a2a" stroke-width="7"/><rect x="72" y="-197" width="54" height="14" fill="#1e3a7a"/><text x="99" y="-186" text-anchor="middle" font-family="Arial Black" font-size="9" fill="#fff">UNDERLINE</text>'
    return s

def ruin_entrance(seed=4):
    """The Forgotten Underground: sandstone steps going down into the sand between broken carved walls."""
    rng = random.Random(seed); s = shadow(260, 60, 0.3)
    s += f'<ellipse cx="0" cy="-6" rx="130" ry="26" fill="#e8c890" opacity=".9"/>'
    s += f'<path d="M-62 -8 L62 -8 L56 -110 L-56 -110 Z" fill="#1e140c"/>'
    for k in range(6): y = -104 + k * 16; s += f'<rect x="{-54 + k}" y="{y}" width="{108 - 2 * k}" height="10" fill="{sh("#d8b478", 1 - k * 0.1)}"/><rect x="{-54 + k}" y="{y + 10}" width="{108 - 2 * k}" height="6" fill="{sh("#a8844a", 1 - k * 0.1)}"/>'
    s += glow(0, -20, 50, '#ffb060', 0.35)
    for x0, top in ((-96, -150), (64, -132)):                                                         # the broken walls either side
        s += box(x0, -6, 32, -top - 6, 26, '#d8b478', top='#ecd09a')
        s += ''.join(f'<path d="M{x0} {y} L{x0 + 32} {y}" stroke="#a8844a" stroke-width="1.2"/>' for y in range(-26, top, -22))
    s += box(-70, -112, 140, 20, 24, '#d0a868', top='#e8c890')                                          # the lintel with a sun carved in it
    s += f'<circle cx="0" cy="-102" r="7" fill="#e8b84a" stroke="#8a6010"/>' + ''.join(f'<path d="M{math.cos(a) * 10:.1f} {-102 + math.sin(a) * 7:.1f} L{math.cos(a) * 15:.1f} {-102 + math.sin(a) * 10:.1f}" stroke="#8a6010" stroke-width="1.6"/>' for a in [k * math.tau / 10 for k in range(10)])
    s += ''.join(f'<path d="M{x} -6 q20 -16 46 -4 q-20 6 -46 4" fill="#f0d49c" opacity=".9"/>' for x in (-120, 40, 70))   # sand drifted in
    return s

SHEET_A = [('Emberstone Cave Mouth', lambda: rocky_entrance('rock', 1), 'lawn'), ('Obsidian Cavern Mouth', lambda: rocky_entrance('volcanic', 5), 'volcanic_ash'),
           ('Rimefang Cave Mouth', lambda: rocky_entrance('ice', 7), 'snow'), ('Mire Barrow Doorway', barrow, 'marsh'),
           ('Underline Subway Steps', subway_entrance, 'concrete_pavers'), ('Forgotten Underground Steps', ruin_entrance, 'desert_sand')]

# ---------------------------------------------------------------- sheet b: inside each cave
CAVE = {   # floor, floor speck, wall, wall light, the cave's own light
    'emberstone': ('#5a5044', '#7a6e5e', '#6a6050', '#9a8e7a', '#ffd08a'),
    'obsidian':   ('#221e26', '#5a4a7a', '#2a2630', '#5a5468', '#b07aff'),
    'rimefang':   ('#8aa8bc', '#d8ecf8', '#7ab0d0', '#d8f0ff', '#8ae8ff'),
    'mirebarrow': ('#3e3a2e', '#5e5a44', '#4a4232', '#7a6e52', '#a8e878'),
    'forgotten':  ('#8a6e4a', '#c8a878', '#a8844a', '#e0c08a', '#ffb060'),
}
def cave_floor(rng, x0, x1, y0, y1, col, speck):
    s = f'<rect x="{x0}" y="{y0}" width="{x1 - x0}" height="{y1 - y0}" fill="{col}"/>'
    s += ''.join(f'<ellipse cx="{rng.uniform(x0, x1):.0f}" cy="{rng.uniform(y0, y1):.0f}" rx="{rng.uniform(2, 6):.1f}" ry="{rng.uniform(1.5, 3.5):.1f}" fill="{speck if rng.random() < 0.6 else sh(col, 0.75)}" opacity=".8"/>' for _ in range(90))
    s += ''.join(f'<path d="M{rng.uniform(x0, x1):.0f} {rng.uniform(y0, y1):.0f} l{rng.uniform(-20, 20):.0f} {rng.uniform(-6, 6):.0f} l{rng.uniform(-14, 14):.0f} {rng.uniform(-5, 5):.0f}" stroke="{sh(col, 0.6)}" stroke-width="1.2" fill="none"/>' for _ in range(6))
    return s

def cave_wall(rng, x0, x1, ybase, h, col, lit, kind):
    """The back wall: a natural outline along its foot, its face in layers, lit on the upper left."""
    n = 14; xs = [x0 + (x1 - x0) * k / n for k in range(n + 1)]
    foot = [(x, ybase + rng.uniform(-14, 10)) for x in xs]; top = [(x, ybase - h + rng.uniform(-10, 14)) for x in xs]
    d = 'M' + ' L'.join(f'{x:.0f} {y:.0f}' for x, y in top) + ' L' + ' L'.join(f'{x:.0f} {y:.0f}' for x, y in reversed(foot)) + ' Z'
    g = uid('cw')
    s = f'<linearGradient id="{g}" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="{lit}"/><stop offset=".5" stop-color="{col}"/><stop offset="1" stop-color="{sh(col, 0.55)}"/></linearGradient>'
    s += f'<path d="{d}" fill="url(#{g})" stroke="#00000088" stroke-width="1.5" stroke-linejoin="round"/>'
    if kind == 'rimefang':
        s += ''.join(f'<path d="M{x:.0f} {ybase - h + 10} l{rng.uniform(-8, 8):.0f} {h * rng.uniform(0.4, 0.8):.0f}" stroke="#ffffff" stroke-width="2" opacity=".55"/>' for x in xs[1:-1])
    else:
        for k in range(1, 4):   # the rock's layers
            y = ybase - h * k / 4
            s += '<path d="M' + ' L'.join(f'{x:.0f} {y + rng.uniform(-5, 5):.0f}' for x in xs) + f'" stroke="{sh(col, 0.65)}" stroke-width="1.4" fill="none" opacity=".8"/>'
    s += '<path d="M' + ' L'.join(f'{x:.0f} {y + 2:.0f}' for x, y in foot) + '" stroke="#000" stroke-width="7" opacity=".35" fill="none"/>'   # its shadow on the floor
    return s

def stalagmite(x, y, h, col, rng):
    w = h * 0.28
    return (f'<ellipse cx="{x + 4}" cy="{y}" rx="{w * 1.1:.0f}" ry="{w * 0.35:.0f}" fill="#000" opacity=".3"/>'
            f'<path d="M{x - w:.0f} {y} Q{x - w * 0.4:.0f} {y - h * 0.5:.0f} {x + rng.uniform(-2, 2):.0f} {y - h} Q{x + w * 0.3:.0f} {y - h * 0.5:.0f} {x + w:.0f} {y} Z" fill="{col}" stroke="#00000066"/>'
            f'<path d="M{x - w * 0.5:.0f} {y - 4} Q{x - w * 0.25:.0f} {y - h * 0.5:.0f} {x:.0f} {y - h + 4}" stroke="#ffffff" stroke-opacity=".3" stroke-width="2.5" fill="none"/>')

def crystals(x, y, col, rng, n=5, sz=1.0):
    s = glow(x, y - 20 * sz, 46 * sz, col, 0.45)
    for k in range(n):
        a = -math.pi / 2 + rng.uniform(-0.7, 0.7); ln = rng.uniform(26, 50) * sz; bx = x + rng.uniform(-14, 14) * sz
        tx, ty = bx + math.cos(a) * ln, y + math.sin(a) * ln; nx, ny = math.cos(a + math.pi / 2) * 6 * sz, math.sin(a + math.pi / 2) * 6 * sz
        s += f'<path d="M{bx - nx:.1f} {y - ny:.1f} L{tx - nx * 0.6:.1f} {ty - ny * 0.6:.1f} L{tx + math.cos(a) * 8 * sz:.1f} {ty + math.sin(a) * 8 * sz:.1f} L{tx + nx * 0.6:.1f} {ty + ny * 0.6:.1f} L{bx + nx:.1f} {y + ny:.1f} Z" fill="{col}" stroke="{sh(col, 0.5)}" stroke-width="1" opacity=".92"/>'
        s += f'<path d="M{bx - nx * 0.3:.1f} {y - ny * 0.3:.1f} L{tx - nx * 0.2:.1f} {ty - ny * 0.2:.1f}" stroke="#fff" stroke-opacity=".6" stroke-width="1.6"/>'
    return s

def pool(x, y, rx, ry, col='#2e4a52'):
    g = uid('pl')
    return (f'<radialGradient id="{g}" cx=".45" cy=".4"><stop offset="0" stop-color="{sh(col, 1.4)}"/><stop offset="1" stop-color="{sh(col, 0.6)}"/></radialGradient>'
            f'<path d="M{x - rx} {y} Q{x - rx} {y - ry} {x - rx * 0.2:.0f} {y - ry * 1.05:.0f} Q{x + rx} {y - ry * 0.9:.0f} {x + rx} {y - ry * 0.1:.0f} Q{x + rx * 0.8:.0f} {y + ry * 0.9:.0f} {x} {y + ry} Q{x - rx * 0.9:.0f} {y + ry * 0.8:.0f} {x - rx} {y} Z" fill="url(#{g})" stroke="#ffffff55" stroke-width="2"/>'
            f'<path d="M{x - rx * 0.5:.0f} {y - ry * 0.3:.0f} q{rx * 0.3:.0f} -4 {rx * 0.6:.0f} 0" stroke="#fff" stroke-opacity=".4" stroke-width="1.5" fill="none"/>')

def mushrooms(x, y, col, rng, n=4):
    s = glow(x, y - 10, 34, col, 0.5)
    for k in range(n):
        mx, h, r = x + rng.uniform(-16, 16), rng.uniform(10, 22), rng.uniform(5, 9)
        s += f'<rect x="{mx - 1.5:.1f}" y="{y - h:.1f}" width="3" height="{h:.1f}" fill="#e8e4d8"/><path d="M{mx - r:.1f} {y - h + 1:.1f} Q{mx:.1f} {y - h - r * 1.3:.1f} {mx + r:.1f} {y - h + 1:.1f} Z" fill="{col}" stroke="{sh(col, 0.55)}"/>'
    return s

def way_out(x, y, light, built=False):
    """The way out: steps up towards daylight (the map's U squares)."""
    s = glow(x, y - 30, 70, light, 0.5)
    for k in range(4): s += f'<rect x="{x - 40 + k * 3}" y="{y - 12 - k * 12}" width="{80 - k * 6}" height="10" fill="{sh("#b8b0a0" if not built else "#c8ccd2", 1.15 - k * 0.05)}" stroke="#00000044"/>'
    return s + glow(x, y - 64, 40, '#fffbe8', 0.7)

def inside(kind, seed=11):
    rng = random.Random(seed); fl, sp, wl, lit, light = CAVE[kind]
    x0, x1, y0, y1 = -212, 264, -308, 26
    s = cave_floor(rng, x0, x1, y0, y1, fl, sp)
    s += cave_wall(rng, x0 - 4, x1 + 4, -200, 112, wl, lit, kind)
    s += cave_wall(rng, x0, x0 + 70, 14, 60, sh(wl, 0.9), lit, kind).replace('stroke-width="7"', 'stroke-width="0"')       # a rock spur on the left
    if kind == 'emberstone':
        s += pool(150, -110, 60, 26) + stalagmite(-60, -150, 70, '#8a7e6a', rng) + stalagmite(-40, -146, 44, '#7a6e5e', rng) + stalagmite(190, -160, 58, '#8a7e6a', rng) + mushrooms(60, -60, '#ffd08a', rng)
    if kind == 'obsidian':
        s += crystals(-40, -150, '#b07aff', rng) + crystals(170, -140, '#7a9aff', rng, 4) + crystals(80, -40, '#c88aff', rng, 3, 0.7) + stalagmite(10, -170, 60, '#3a3440', rng)
    if kind == 'rimefang':
        s += crystals(-50, -150, '#8ae8ff', rng) + stalagmite(150, -150, 80, '#d8f0ff', rng) + stalagmite(176, -146, 50, '#c0e4f8', rng) + pool(60, -80, 60, 22, '#3a6a8a')
    if kind == 'mirebarrow':
        s += mushrooms(-40, -150, '#a8e878', rng) + mushrooms(170, -150, '#78d8a8', rng, 3) + pool(70, -90, 66, 24, '#2a3a2e')
        s += ''.join(f'<path d="M{x} -296 q{rng.uniform(-10, 10):.0f} 40 {rng.uniform(-8, 8):.0f} {rng.uniform(60, 100):.0f}" stroke="#5a4030" stroke-width="3" fill="none"/>' for x in (-120, -40, 30, 120, 200))   # roots hanging over the wall
        s += box(-120, -150, 60, 14, 30, '#7a7870', top='#8a8880')                                                                 # a fallen slab
    if kind == 'forgotten':
        for x in (-110, 30, 170): s += box(x - 14, -212, 28, 92, 18, '#d8b478', top='#ecd09a')                                    # carved pillars along the wall
        s += ''.join(f'<rect x="{x - 4}" y="-250" width="8" height="12" fill="#5a3a22"/>' + glow(x, -258, 30, '#ffb060', 0.7) + f'<path d="M{x - 5} -250 Q{x} -270 {x + 5} -250 Z" fill="#ffb347"/>' for x in (-40, 100))
        s += ''.join(f'<path d="M{x} 10 q30 -24 70 -6 q-30 10 -70 6" fill="#e8c890" opacity=".8"/>' for x in (-150, 60))
    s += way_out(30, 14, light)
    g = uid('vg')                         # the dark of the cave round the light
    s += f'<radialGradient id="{g}" cx=".55" cy=".6" r=".75"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></radialGradient><rect x="{x0}" y="{y0}" width="{x1 - x0}" height="{y1 - y0}" fill="url(#{g})"/>'
    return s

def subway_inside(seed=12):
    """Underline Subway (built): a tiled platform, its yellow edge, the tracks in their trench, lamps, a bench."""
    s = f'<rect x="-212" y="-308" width="476" height="334" fill="#6a6e76"/><rect x="-212" y="-308" width="476" height="20" fill="#e8ecf0"/>'
    s += f'<rect x="-212" y="-296" width="476" height="96" fill="#e8ecf0"/>' + ''.join(f'<path d="M{x} -296 L{x} -200" stroke="#c8ccd2" stroke-width="1"/>' for x in range(-212, 244, 16)) + ''.join(f'<path d="M-212 {y} L264 {y}" stroke="#c8ccd2" stroke-width="1"/>' for y in range(-296, -200, 12))
    s += f'<rect x="-212" y="-250" width="476" height="10" fill="#c83a2a"/><rect x="-60" y="-280" width="150" height="26" fill="#1e3a7a"/><text x="15" y="-262" text-anchor="middle" font-family="Arial Black" font-size="14" fill="#fff">VOLTARIS CENTRAL</text>'
    s += f'<rect x="-212" y="-200" width="476" height="120" fill="#9aa0a8"/>' + ''.join(f'<path d="M-212 {y} L264 {y}" stroke="#8a9098" stroke-width="1"/>' for y in range(-190, -80, 22))
    s += f'<rect x="-212" y="-88" width="476" height="10" fill="#f2c12e"/>'
    s += f'<rect x="-212" y="-78" width="476" height="92" fill="#3a3e44"/>' + ''.join(f'<rect x="{x}" y="-64" width="10" height="70" fill="#6a5a44"/>' for x in range(-190, 244, 24)) + '<rect x="-212" y="-52" width="476" height="6" fill="#b8bcc4"/><rect x="-212" y="-14" width="476" height="6" fill="#b8bcc4"/>'
    s += box(-150, -120, 90, 14, 26, '#5a6270', top='#7a828e') + ''.join(glow(x, -210, 40, '#fff4c0', 0.6) for x in (-100, 60, 200))
    return s

SHEET_B = [('Inside Emberstone Cave', lambda: inside('emberstone', 11), None), ('Inside Obsidian Cavern', lambda: inside('obsidian', 13), None),
           ('Inside Rimefang Cave', lambda: inside('rimefang', 15), None), ('Inside Mire Barrow', lambda: inside('mirebarrow', 17), None),
           ('Inside Underline Subway', subway_inside, None), ('Inside The Forgotten Underground', lambda: inside('forgotten', 19), None)]

# ---------------------------------------------------------------- sheet c: things in the caves
def minecart(seed=21):
    s = shadow(120, 26, 0.3) + ''.join(f'<rect x="{x}" y="-6" width="8" height="8" fill="#6a5a44"/>' for x in range(-70, 74, 18)) + '<rect x="-74" y="-8" width="150" height="3" fill="#8a8e96"/><rect x="-74" y="0" width="150" height="3" fill="#8a8e96"/>'
    s += box(-40, -12, 80, 40, 40, '#7a5a3a', top='#5a4030') + ''.join(P6.crown(random.Random(seed + k), P6.blob(random.Random(seed + k), x, -58, 14, 8, 3, 6, 9), ('#3a3436', '#5a5254', '#7a7274', '#9a9294')) for k, x in enumerate((-20, 4, 26)))
    return s + ''.join(f'<circle cx="{x}" cy="-10" r="9" fill="#2a2a2e" stroke="#5a5e66" stroke-width="2"/>' for x in (-24, 30))

def lantern_post():
    return shadow(40, 14, 0.3) + '<rect x="-4" y="-120" width="8" height="120" fill="#5a4030"/><rect x="-4" y="-120" width="34" height="6" fill="#5a4030"/>' + glow(28, -96, 40, '#ffd08a', 0.7) + '<rect x="20" y="-110" width="16" height="22" rx="3" fill="#ffd27a" stroke="#3a2a1a" stroke-width="2"/>'

def ore_rock(seed=22, col='#e8b84a'):
    rng = random.Random(seed); s = shadow(110, 26, 0.3) + lump(rng, 0, -36, 54, 36, '#6a6458')
    return s + ''.join(f'<path d="M{x} {y} l6 -4 l4 6 l-6 4 Z" fill="{col}" stroke="#8a6010" stroke-width=".8"/>' for x, y in [(rng.uniform(-40, 30), rng.uniform(-60, -16)) for _ in range(8)])

def ice_column(seed=23):
    rng = random.Random(seed)
    return shadow(70, 18, 0.25) + stalagmite(0, 0, 130, '#d8f0ff', rng) + stalagmite(-24, 0, 70, '#c0e4f8', rng) + stalagmite(22, 0, 50, '#e8f8ff', rng) + glow(0, -50, 50, '#8ae8ff', 0.3)

def roots():
    rng = random.Random(24)
    return shadow(90, 18, 0.25) + ''.join(f'<path d="M{x} 0 Q{x + rng.uniform(-30, 30):.0f} -60 {x + rng.uniform(-20, 20):.0f} -{rng.uniform(100, 150):.0f}" stroke="#5a4030" stroke-width="{rng.uniform(4, 9):.0f}" fill="none" stroke-linecap="round"/>' for x in (-30, -10, 8, 26)) + mushrooms(20, 0, '#a8e878', rng, 3)

def broken_pillar():
    s = shadow(80, 20, 0.3) + box(-20, 0, 40, 70, 26, '#d8b478', top='#ecd09a')
    s += f'<path d="M-20 -70 L-8 -82 L4 -74 L20 -86 L20 -70 Z" fill="#c8a468" stroke="#00000044"/>' + box(30, 0, 34, 18, 20, '#c8a468', top='#e0c08a')
    return s + ''.join(f'<path d="M-20 {y} L20 {y}" stroke="#a8844a" stroke-width="1.2"/>' for y in (-20, -44))

def rubble(seed=25, col='#7a7262'):
    rng = random.Random(seed)
    return shadow(110, 24, 0.3) + ''.join(lump(rng, x, y, rx, ry, col, n=8) for x, y, rx, ry in ((-30, -18, 26, 18), (14, -24, 30, 22), (40, -10, 16, 11), (-50, -6, 14, 9), (0, -8, 12, 8)))

SHEET_C = [('Stalagmites', lambda: stalagmite(-24, 0, 110, '#8a7e6a', random.Random(30)) + stalagmite(14, 0, 70, '#7a6e5e', random.Random(31)) + stalagmite(40, 0, 44, '#8a7e6a', random.Random(32)), 'cave_floor'),
           ('Purple Crystals', lambda: crystals(0, 0, '#b07aff', random.Random(33), 6, 1.3), 'cave_floor'), ('Blue Crystals', lambda: crystals(0, 0, '#7ad8ff', random.Random(34), 6, 1.3), 'cave_floor'),
           ('Amber Crystals', lambda: crystals(0, 0, '#ffb84a', random.Random(35), 6, 1.3), 'cave_floor'), ('Cave Pool', lambda: pool(0, -30, 90, 36), 'cave_floor'),
           ('Glowing Mushrooms', lambda: mushrooms(0, 0, '#a8e878', random.Random(36), 6), 'cave_floor'), ('Ore Rock', ore_rock, 'cave_floor'), ('Mine Cart', minecart, 'cave_floor'),
           ('Lantern Post', lantern_post, 'cave_floor'), ('Ice Column', ice_column, 'cave_floor'), ('Hanging Roots', roots, 'cave_floor'),
           ('Broken Pillar', broken_pillar, 'desert_sand'), ('Rubble', rubble, 'cave_floor'), ('Fallen Boulder', lambda: shadow(100, 24, 0.3) + lump(random.Random(26), 0, -40, 50, 40, '#7a7262'), 'cave_floor')]

if __name__ == '__main__':
    out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    defs = DEFS.replace('</defs>', DEFS2 + P6.DEFS6 + '</defs>')
    for name, sheet, wide in (('caves_a', SHEET_A, True), ('caves_b', SHEET_B, True), ('caves_c', SHEET_C, False)):
        (out / f'{name}.json').write_text(json.dumps({'defs': defs, 'props': [[n, f()] for n, f, _ in sheet], 'floors': {n: fl for n, _, fl in sheet if fl}, 'wide': [n for n, _, _ in sheet] if wide else []}), encoding='utf-8')
    print('ok caves', len(SHEET_A), len(SHEET_B), len(SHEET_C))
