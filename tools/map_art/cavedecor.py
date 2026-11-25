# Set 13, sheet c again and the two stair entrances (the owner, 26 Nov 2026: "Cave decor and entrances add more
# details pls ... make each rock unique ... If caves are intended to be underground at least there should be a
# protruding floor around it as an indicator not just a hole. And the cave entrance looks like theres a stairs on the
# ceiling"). Faceted rocks, each its own shape and tone; richer cave things; the stairways down drawn as a pit with a
# raised kerb round it, its side walls going down, the steps seen from above and the way on at the bottom.
#   python cavedecor.py <work dir>   then SET=caves_c2|caves_s2 COLS=6 node props_sheet2.mjs <work> <floors> <out.png>
import sys, json, pathlib, random, math
from props import DEFS, shadow
from props2 import DEFS2
from buildings import sh, uid
from buildings25 import box, face, P
import props6 as P6
from caves import glow, pool as pool0

def rock(rng, cx, cy, rx, ry, col, moss=0.0, snow=0.0, glowc=None, n=None):
    """A unique faceted rock: an irregular outline, a ridge, each facet shaded by how it faces the light (upper left),
    cracks and speckles; moss, snow or glowing seams on top when asked."""
    n = n or rng.randint(7, 11); tone = rng.uniform(0.86, 1.12); col = sh(col, tone)
    pts = [(cx + math.cos(a) * rx * rng.uniform(0.78, 1.12), cy + math.sin(a) * ry * rng.uniform(0.78, 1.1)) for a in sorted(rng.uniform(0, math.tau) for _ in range(n))]
    rx0, ry0 = cx - rx * rng.uniform(0.05, 0.3), cy - ry * rng.uniform(0.25, 0.5)                 # the ridge, up and to the left
    s = f'<ellipse cx="{cx + rx * 0.15:.1f}" cy="{cy + ry * 0.75:.1f}" rx="{rx * 1.05:.1f}" ry="{ry * 0.35:.1f}" fill="#000" opacity=".3"/>'
    for i in range(n):
        (x1, y1), (x2, y2) = pts[i], pts[(i + 1) % n]
        mx, my = (x1 + x2) / 2 - rx0, (y1 + y2) / 2 - ry0; L = math.hypot(mx, my) or 1
        lit = (-mx / L) * 0.62 + (-my / L) * 0.78                                                   # facing the light
        f = 0.78 + 0.38 * lit + rng.uniform(-0.05, 0.05)
        s += f'<path d="M{rx0:.1f} {ry0:.1f} L{x1:.1f} {y1:.1f} L{x2:.1f} {y2:.1f} Z" fill="{sh(col, f)}" stroke="{sh(col, f * 0.9)}" stroke-width=".6"/>'
    s += f'<path d="M' + ' L'.join(f'{x:.1f} {y:.1f}' for x, y in pts) + f' Z" fill="none" stroke="{sh(col, 0.45)}" stroke-width="1.3" stroke-linejoin="round"/>'
    for _ in range(rng.randint(1, 3)):                                                             # cracks
        a = rng.uniform(0, math.tau); x, y = rx0 + math.cos(a) * rx * 0.3, ry0 + math.sin(a) * ry * 0.3 + ry * 0.2
        s += f'<path d="M{x:.1f} {y:.1f} l{rng.uniform(-rx * .3, rx * .3):.1f} {rng.uniform(ry * .1, ry * .35):.1f} l{rng.uniform(-rx * .2, rx * .2):.1f} {rng.uniform(ry * .1, ry * .3):.1f}" stroke="{glowc or sh(col, 0.4)}" stroke-width="{2.2 if glowc else 1.1}" fill="none"/>'
    s += ''.join(f'<circle cx="{cx + rng.uniform(-rx * .6, rx * .6):.1f}" cy="{cy + rng.uniform(-ry * .5, ry * .5):.1f}" r="{rng.uniform(.6, 1.6):.1f}" fill="{sh(col, rng.choice([0.6, 1.3]))}"/>' for _ in range(int(rx * ry / 60)))
    if moss: s += P6.crown(rng, P6.blob(rng, rx0 + rx * 0.2, ry0 + 2, rx * 0.55 * moss, ry * 0.3, 3, max(3, rx * 0.12), max(5, rx * 0.2)), ('#2f5a24', '#3f7a2e', '#5f9a44', '#8cc860'), fleck=False)
    if snow: s += f'<path d="M{rx0 - rx * 0.6 * snow:.1f} {ry0 + ry * 0.25:.1f} Q{rx0:.1f} {ry0 - ry * 0.2:.1f} {rx0 + rx * 0.7 * snow:.1f} {ry0 + ry * 0.2:.1f} Q{rx0:.1f} {ry0 + ry * 0.35:.1f} Z" fill="#f6fbff" stroke="#c8dcec" stroke-width=".8"/>'
    return s

def tuft(rng, x, y, col='#5f9a44', n=5, h=12):
    return ''.join(f'<path d="M{x + rng.uniform(-4, 4):.1f} {y} q{rng.uniform(-4, 4):.1f} -{h * .5:.0f} {rng.uniform(-6, 6):.1f} -{rng.uniform(h * .6, h):.0f}" stroke="{sh(col, rng.uniform(0.8, 1.2))}" stroke-width="1.8" fill="none" stroke-linecap="round"/>' for _ in range(n))

# ---------------------------------------------------------------- the cave things, with more to them
def stalagmites(seed=30):
    rng = random.Random(seed); s = f'<ellipse cx="10" cy="2" rx="90" ry="18" fill="#000" opacity=".25"/>'
    s += f'<ellipse cx="4" cy="0" rx="70" ry="12" fill="#6a6052" opacity=".7"/>'                                   # the flowstone they grow from
    for x, h, w, c in ((-30, 132, 30, '#9a8e78'), (8, 92, 22, '#8a7e6a'), (36, 58, 15, '#a89c86'), (-58, 46, 13, '#8a7e6a'), (56, 30, 9, '#9a8e78')):
        g = uid('sg')
        s += f'<linearGradient id="{g}" x1="0" x2="1"><stop offset="0" stop-color="{sh(c, 1.25)}"/><stop offset=".45" stop-color="{c}"/><stop offset="1" stop-color="{sh(c, 0.55)}"/></linearGradient>'
        s += f'<path d="M{x - w} 0 Q{x - w * 0.55} {-h * 0.45:.0f} {x + rng.uniform(-2, 2):.0f} {-h} Q{x + w * 0.4} {-h * 0.45:.0f} {x + w} 0 Z" fill="url(#{g})" stroke="#00000066"/>'
        s += ''.join(f'<path d="M{x - w * 0.8:.0f} {-y:.0f} Q{x:.0f} {-y - 3:.0f} {x + w * 0.8:.0f} {-y:.0f}" stroke="{sh(c, 0.7)}" stroke-width="1.2" fill="none"/>' for y in [h * k / 6 for k in range(1, 5)] if True)   # growth rings
        s += f'<path d="M{x - w * 0.45:.0f} -6 Q{x - w * 0.3:.0f} {-h * 0.5:.0f} {x - 1:.0f} {-h + 6:.0f}" stroke="#fff" stroke-opacity=".35" stroke-width="2.5" fill="none"/>'   # the wet sheen
    s += ''.join(f'<ellipse cx="{x}" cy="{y}" rx="3" ry="1.5" fill="#a8c8d8" opacity=".7"/>' for x, y in ((-12, -2), (20, 3), (-44, 4)))   # drips on the floor
    return s

def crystal_cluster(col, seed=33, big=1.3):
    rng = random.Random(seed); s = glow(0, -30 * big, 70 * big, col, 0.5)
    s += rock(rng, -6, -6, 46 * big, 14 * big, '#4a4450')                                                          # the host rock
    for k in range(9):
        a = -math.pi / 2 + rng.uniform(-0.85, 0.85); ln = rng.uniform(18, 62) * big * (1.2 if k < 3 else 0.7); bx = rng.uniform(-30, 30) * big; by = -6 * big
        tx, ty = bx + math.cos(a) * ln, by + math.sin(a) * ln; ux, uy = math.cos(a), math.sin(a); nx, ny = -uy * 7 * big * (0.6 if k > 3 else 1), ux * 7 * big * (0.6 if k > 3 else 1)
        tip = (tx + ux * 10 * big, ty + uy * 10 * big)
        s += f'<path d="M{bx - nx:.1f} {by - ny:.1f} L{tx - nx:.1f} {ty - ny:.1f} L{tip[0]:.1f} {tip[1]:.1f} L{tx:.1f} {ty:.1f} L{bx:.1f} {by:.1f} Z" fill="{sh(col, 1.2)}" stroke="{sh(col, 0.5)}" stroke-width=".8"/>'   # the lit facet
        s += f'<path d="M{bx:.1f} {by:.1f} L{tx:.1f} {ty:.1f} L{tip[0]:.1f} {tip[1]:.1f} L{tx + nx:.1f} {ty + ny:.1f} L{bx + nx:.1f} {by + ny:.1f} Z" fill="{sh(col, 0.75)}" stroke="{sh(col, 0.5)}" stroke-width=".8"/>'   # the shaded one
        s += f'<path d="M{bx - nx * 0.5:.1f} {by - ny * 0.5:.1f} L{tx - nx * 0.5:.1f} {ty - ny * 0.5:.1f}" stroke="#fff" stroke-opacity=".7" stroke-width="1.2"/>'
    s += ''.join(f'<path d="M{x} {y - 5} l1.5 3.5 l3.5 1.5 l-3.5 1.5 l-1.5 3.5 l-1.5 -3.5 l-3.5 -1.5 l3.5 -1.5 Z" fill="#fff"/>' for x, y in ((-20 * big, -60 * big), (24 * big, -44 * big), (4 * big, -84 * big)))   # sparkles
    return s

def cave_pool(seed=40):
    rng = random.Random(seed); s = ''
    s += pool0(0, -30, 92, 38)
    s += ''.join(f'<ellipse cx="{x}" cy="{y}" rx="{r}" ry="{r * 0.35:.1f}" fill="none" stroke="#ffffff" stroke-opacity=".35" stroke-width="1.2"/>' for x, y, r in ((20, -30, 10), (20, -30, 18), (-30, -40, 8)))   # drip rings
    for k in range(9):                                                                                               # the rocks round its rim
        a = k * math.tau / 9 + rng.uniform(-0.2, 0.2); s += rock(rng, math.cos(a) * 94, -30 + math.sin(a) * 40, rng.uniform(9, 16), rng.uniform(6, 10), '#7a7262', moss=0.6 if k % 3 == 0 else 0)
    return s

def mushroom_patch(col='#a8e878', seed=36):
    rng = random.Random(seed); s = glow(0, -14, 60, col, 0.55) + f'<ellipse cx="0" cy="0" rx="46" ry="10" fill="#3a3024" opacity=".6"/>'
    for k in sorted(range(9), key=lambda k: rng.random()):
        x, h, r = rng.uniform(-36, 36), rng.uniform(10, 30), rng.uniform(5, 13)
        s += f'<path d="M{x - 2:.1f} 0 Q{x - 3:.1f} {-h / 2:.1f} {x - 1.5:.1f} {-h:.1f} L{x + 1.5:.1f} {-h:.1f} Q{x + 3:.1f} {-h / 2:.1f} {x + 2:.1f} 0 Z" fill="#ece6d4" stroke="#b8b09a" stroke-width=".6"/>'
        s += f'<path d="M{x - r:.1f} {-h + 1:.1f} Q{x:.1f} {-h - r * 1.4:.1f} {x + r:.1f} {-h + 1:.1f} Q{x:.1f} {-h + 3:.1f} {x - r:.1f} {-h + 1:.1f} Z" fill="{col}" stroke="{sh(col, 0.5)}" stroke-width=".8"/>'
        s += ''.join(f'<path d="M{x + j * r / 4:.1f} {-h + 1.5:.1f} l{j * 0.6:.1f} 2" stroke="{sh(col, 0.55)}" stroke-width=".7"/>' for j in (-3, -2, -1, 0, 1, 2, 3))   # gills
        s += ''.join(f'<circle cx="{x + rng.uniform(-r * .5, r * .5):.1f}" cy="{-h - rng.uniform(1, r * .7):.1f}" r="{rng.uniform(.8, 1.8):.1f}" fill="#ffffff" opacity=".85"/>' for _ in range(3))
    s += ''.join(f'<circle cx="{rng.uniform(-50, 50):.1f}" cy="{rng.uniform(-50, -10):.1f}" r="1.3" fill="{sh(col, 1.4)}"/>' for _ in range(8))   # spores drifting
    return s

def ore_rock(seed=22, ore='#e8b84a'):
    rng = random.Random(seed); s = rock(rng, 0, -34, 58, 36, '#6a6458')
    for _ in range(12):
        x, y = rng.uniform(-38, 32), rng.uniform(-58, -16); r = rng.uniform(3, 7)
        s += f'<path d="M{x} {y} l{r} {-r * .6:.1f} l{r * .8:.1f} {r:.1f} l{-r * .7:.1f} {r * .8:.1f} l{-r:.1f} {-r * .3:.1f} Z" fill="{ore}" stroke="#8a6010" stroke-width=".8"/><path d="M{x + 1} {y} l{r * .6:.1f} {-r * .3:.1f}" stroke="#fff6c8" stroke-width="1"/>'
    s += rock(rng, 48, -8, 14, 9, '#6a6458') + rock(rng, -52, -6, 11, 7, '#6a6458') + ''.join(f'<path d="M{x} -4 l3 -2 l2 3 l-3 1 Z" fill="{ore}"/>' for x in (30, -36, 60))
    return s + '<path d="M60 -2 l26 -30 m0 0 l-10 -2 m10 2 l2 -10" stroke="#5a4030" stroke-width="3" fill="none"/><path d="M80 -40 l14 4 l-4 8 Z" fill="#8a8e96"/>'   # a pick left against it

def minecart(seed=21):
    rng = random.Random(seed); s = shadow(150, 26, 0.3)
    for x in range(-90, 96, 18): s += f'<rect x="{x}" y="-8" width="10" height="12" rx="1" fill="#6a5034" stroke="#3a2a1a" stroke-width=".6"/>'   # sleepers
    s += '<rect x="-96" y="-10" width="196" height="3.5" fill="#9aa0a8"/><rect x="-96" y="0" width="196" height="3.5" fill="#9aa0a8"/>'
    s += box(-46, -14, 92, 44, 44, '#8a5e34', top='#5a3a22', side='#6a4426')
    s += ''.join(f'<path d="M-46 {-14 - y} L46 {-14 - y}" stroke="#5a3a22" stroke-width="1.2"/>' for y in (11, 22, 33))             # planks
    s += ''.join(f'<rect x="{x}" y="-58" width="6" height="44" fill="#4a4e56"/>' + ''.join(f'<circle cx="{x + 3}" cy="{y}" r="1.6" fill="#9aa0a8"/>' for y in (-52, -36, -20)) for x in (-46, -4, 40))   # iron bands, rivets
    for k, x in enumerate((-24, 0, 24)): s += rock(rng, x, -62, 15, 10, '#3e3a3c')
    s += ''.join(f'<path d="M{x} -66 l4 -3 l3 4 Z" fill="#e8b84a"/>' for x in (-14, 10))
    return s + ''.join(f'<circle cx="{x}" cy="-12" r="10" fill="#2a2a2e" stroke="#6a6e76" stroke-width="2.5"/><circle cx="{x}" cy="-12" r="3" fill="#9aa0a8"/>' for x in (-28, 34))

def lantern_post():
    s = shadow(50, 14, 0.3) + '<rect x="-14" y="-6" width="28" height="8" fill="#4a3a2a"/>'
    s += '<rect x="-4" y="-128" width="8" height="124" fill="#6a4a30" stroke="#3a2a1a"/><path d="M-4 -128 L36 -128 L36 -122 L-4 -110 Z" fill="#6a4a30" stroke="#3a2a1a"/>'
    s += ''.join(f'<path d="M-4 {y} L4 {y + 4}" stroke="#3a2a1a" stroke-width="1"/>' for y in range(-120, -10, 14))                  # wood grain
    s += '<path d="M28 -122 L28 -112" stroke="#2a2a2e" stroke-width="1.5"/>' + glow(28, -96, 56, '#ffc870', 0.75)
    s += '<path d="M18 -112 L38 -112 L36 -86 L20 -86 Z" fill="#ffd27a" stroke="#2a2a2e" stroke-width="2.5"/><path d="M28 -112 L28 -86 M18 -99 L38 -99" stroke="#2a2a2e" stroke-width="1.5"/><path d="M16 -116 L40 -116 L36 -112 L20 -112 Z" fill="#2a2a2e"/>'
    s += '<path d="M24 -96 q4 -8 8 0 q-4 6 -8 0" fill="#fff4c0"/>' + '<path d="M-4 -60 q-18 6 -14 30" stroke="#a88a5a" stroke-width="2" fill="none"/>'   # flame, a coiled rope
    return s

def ice_column(seed=23):
    rng = random.Random(seed); s = shadow(90, 20, 0.25) + glow(0, -60, 70, '#8ae8ff', 0.35)
    s += f'<ellipse cx="0" cy="0" rx="50" ry="10" fill="#e8f6ff" opacity=".8"/>'                                                   # frost at its foot
    for x, h, w in ((0, 150, 24), (-28, 80, 15), (26, 60, 12), (-46, 36, 9)):
        g = uid('ic')
        s += f'<linearGradient id="{g}" x1="0" x2="1"><stop offset="0" stop-color="#f4fcff"/><stop offset=".5" stop-color="#bfe6fa"/><stop offset="1" stop-color="#6aa8d0"/></linearGradient>'
        s += f'<path d="M{x - w} 0 L{x - w * 0.6:.0f} {-h * 0.7:.0f} L{x} {-h} L{x + w * 0.55:.0f} {-h * 0.65:.0f} L{x + w} 0 Z" fill="url(#{g})" stroke="#5a8ab0" stroke-width="1"/>'
        s += f'<path d="M{x - w * 0.3:.0f} {-h * 0.2:.0f} l{w * 0.4:.0f} {-h * 0.25:.0f} l{-w * 0.2:.0f} {-h * 0.2:.0f}" stroke="#ffffff" stroke-width="1.2" fill="none" opacity=".8"/>'   # cracks inside
    return s + ''.join(f'<path d="M{x} -3 l2 -6 l2 6 Z" fill="#ffffff"/>' for x in (-60, -20, 40, 56))

def roots_hanging():
    rng = random.Random(24); s = shadow(110, 20, 0.25)
    s += rock(rng, 0, -158, 74, 26, '#6a5038', moss=0.9)                     # the earth bank the roots come out of
    for x in (-40, -18, 2, 22, 40):
        pts = [(x + 6 * math.sin(k / 2.0 + x), -150 + k * 18) for k in range(9)]; w = rng.uniform(3, 7)
        s += '<path d="M' + ' L'.join(f'{px:.1f} {py:.1f}' for px, py in pts) + f'" stroke="#8a6a48" stroke-width="{w:.1f}" fill="none" stroke-linecap="round"/>'
        s += ''.join(f'<path d="M{px:.1f} {py:.1f} q{rng.uniform(-10, 10):.0f} 6 {rng.uniform(-14, 14):.0f} {rng.uniform(8, 16):.0f}" stroke="#6a5038" stroke-width="1" fill="none"/>' for px, py in pts[2::2])   # rootlets
    return s + mushroom_patch('#78d8a8', 37).replace('rx="46"', 'rx="30"')

def broken_pillar():
    rng = random.Random(27); s = shadow(130, 24, 0.3) + box(-24, 0, 48, 84, 30, '#d8b478', top='#ecd09a')
    s += '<path d="M-24 -84 L-10 -98 L4 -88 L24 -102 L24 -84 Z" fill="#c8a468" stroke="#00000044"/>'
    s += ''.join(f'<path d="M-24 {y} L24 {y}" stroke="#a8844a" stroke-width="1.2"/>' for y in (-28, -56))
    s += '<circle cx="0" cy="-42" r="9" fill="none" stroke="#8a6a3a" stroke-width="2"/><path d="M-6 -42 L6 -42 M0 -48 L0 -36" stroke="#8a6a3a" stroke-width="1.5"/>'   # a carved sun
    s += box(34, 0, 40, 22, 26, '#c8a468', top='#e0c08a') + rock(rng, -50, -6, 14, 9, '#d0aa70') + rock(rng, 66, -30, 9, 6, '#d0aa70')
    return s + '<path d="M-70 2 q30 -14 70 -4 q-30 8 -70 4" fill="#e8c890" opacity=".9"/>'

def rubble(seed=25):
    rng = random.Random(seed); s = shadow(130, 26, 0.3)
    for x, y, rx, ry in sorted(((-34, -18, 26, 18), (12, -26, 30, 22), (44, -10, 16, 11), (-58, -6, 14, 9), (0, -6, 12, 8), (-14, -38, 14, 10), (64, -2, 8, 5)), key=lambda t: t[1]):
        s += rock(rng, x, y, rx, ry, '#7a7262', moss=0.5 if rng.random() < 0.3 else 0)
    return s + ''.join(f'<circle cx="{rng.uniform(-70, 74):.0f}" cy="{rng.uniform(-4, 6):.0f}" r="{rng.uniform(1.5, 3):.1f}" fill="#6a6252"/>' for _ in range(12))

def boulder(seed=26):
    rng = random.Random(seed)
    return rock(rng, 0, -42, 56, 44, '#7a7262', moss=0.8) + rock(rng, 52, -8, 12, 8, '#7a7262') + tuft(rng, -50, 0, '#6a8a44') + tuft(rng, 40, 2, '#6a8a44', 4)

SHEET_C2 = [('Stalagmites', stalagmites, 'cave_floor'), ('Purple Crystals', lambda: crystal_cluster('#b07aff', 33), 'cave_floor'), ('Blue Crystals', lambda: crystal_cluster('#7ad8ff', 34), 'cave_floor'),
            ('Amber Crystals', lambda: crystal_cluster('#ffb84a', 35), 'cave_floor'), ('Cave Pool', cave_pool, 'cave_floor'), ('Glowing Mushrooms', mushroom_patch, 'cave_floor'),
            ('Ore Rock', ore_rock, 'cave_floor'), ('Mine Cart', minecart, 'cave_floor'), ('Lantern Post', lantern_post, 'cave_floor'), ('Ice Column', ice_column, 'ice'),
            ('Hanging Roots', roots_hanging, 'mud'), ('Broken Pillar', broken_pillar, 'desert_sand'), ('Rubble', rubble, 'cave_floor'), ('Fallen Boulder', boulder, 'cave_floor')]

# ---------------------------------------------------------------- the stairways down, as a pit with a kerb round it
def pit(w, d, wall, step_lit, step_dark, n=7, kerb='#b8bcc2', kerb_top='#d8dce2', kh=14):
    """A stairwell going down (away from us, north): the raised kerb round it, the far wall facing us at the bottom
    with the way on, the side walls dropping, the treads seen from above getting darker as they go down."""
    x0, x1, yb, yt = -w / 2, w / 2, -kh, -kh - d
    s = f'<rect x="{x0}" y="{yt}" width="{w}" height="{d}" fill="#141210"/>'
    for k in range(n):   # treads, from the top step (near us) down to the bottom (far, under the far wall)
        f = 1 - k / n * 0.75; y = yb - (k + 1) * d / (n + 2)
        s += f'<rect x="{x0 + 10 + k * 1.5:.1f}" y="{y:.1f}" width="{w - 20 - k * 3:.1f}" height="{d / (n + 2) - 2:.1f}" fill="{sh(step_lit, f)}"/><rect x="{x0 + 10 + k * 1.5:.1f}" y="{y + d / (n + 2) - 3:.1f}" width="{w - 20 - k * 3:.1f}" height="2" fill="{sh(step_dark, f)}"/>'
    s += f'<path d="M{x0} {yt} L{x0 + 10} {yt + d * 0.22:.1f} L{x0 + 10 + n * 1.5:.1f} {yb} L{x0} {yb} Z" fill="{sh(wall, 1.05)}"/>'           # the left side wall, lit
    s += f'<path d="M{x1} {yt} L{x1 - 10} {yt + d * 0.22:.1f} L{x1 - 10 - n * 1.5:.1f} {yb} L{x1} {yb} Z" fill="{sh(wall, 0.6)}"/>'            # the right, in shade
    s += f'<rect x="{x0 + 10}" y="{yt}" width="{w - 20}" height="{d * 0.22:.1f}" fill="{sh(wall, 0.8)}"/>'                                   # the far wall facing us
    s += f'<rect x="{-w * 0.16:.1f}" y="{yt + d * 0.04:.1f}" width="{w * 0.32:.1f}" height="{d * 0.18:.1f}" fill="#060504"/>' + glow(0, yt + d * 0.14, w * 0.2, '#ffd890', 0.5)   # the way on, a little light
    # the kerb, standing proud of the ground all round: its top and its outer face toward us
    s += box(x0 - 14, 0, w + 28, kh, 0, kerb, top=kerb_top)
    s += f'<path d="M{x0 - 14} {-kh} L{x0} {-kh} L{x0} {yt} L{x0 - 14} {yt - 4} Z" fill="{kerb_top}" stroke="#00000033"/><path d="M{x1 + 14} {-kh} L{x1} {-kh} L{x1} {yt} L{x1 + 14} {yt - 4} Z" fill="{kerb_top}" stroke="#00000033"/>'
    s += f'<path d="M{x0 - 14} {yt - 4} L{x1 + 14} {yt - 4} L{x1} {yt} L{x0} {yt} Z" fill="{sh(kerb_top, 1.05)}" stroke="#00000033"/>'
    s += f'<rect x="{x0 - 14}" y="{-kh}" width="{w + 28}" height="{kh}" fill="{kerb}" stroke="#00000044"/>'
    return s

def subway_entrance2():
    s = shadow(280, 60, 0.25) + pit(150, 130, '#c8ccd2', '#9aa0a8', '#5a5e66', kerb='#c8ccd2', kerb_top='#e8ecf0', kh=16)
    # the railings round three sides, standing up off the kerb: posts and a top rail
    posts = [(-82, y) for y in range(-20, -152, -26)] + [(x, -150) for x in range(-56, 82, 26)] + [(82, y) for y in range(-150, -18, 26)]
    s += ''.join(f'<path d="M{x} {y} L{x} {y - 34}" stroke="#3a4048" stroke-width="4"/>' for x, y in posts)
    s += '<path d="M-82 -54 L-82 -184 L82 -184 L82 -54" stroke="#3a4048" stroke-width="5" fill="none" stroke-linejoin="round"/><path d="M-82 -38 L-82 -168 L82 -168 L82 -38" stroke="#5a6270" stroke-width="2" fill="none"/>'
    s += '<rect x="100" y="-196" width="6" height="190" fill="#3a4048"/><circle cx="103" cy="-208" r="26" fill="#fff" stroke="#c83a2a" stroke-width="7"/><rect x="76" y="-215" width="54" height="14" fill="#1e3a7a"/><text x="103" y="-204" text-anchor="middle" font-family="Arial Black" font-size="9" fill="#fff">UNDERLINE</text>'
    return s + '<rect x="-60" y="-212" width="120" height="20" rx="3" fill="#1e3a7a"/><text x="0" y="-198" text-anchor="middle" font-family="Arial Black" font-size="12" fill="#fff">VOLTARIS CENTRAL</text>'

def ruin_entrance2():
    rng = random.Random(4); s = shadow(300, 70, 0.3) + '<ellipse cx="0" cy="-8" rx="150" ry="30" fill="#e8c890" opacity=".9"/>'
    s += pit(130, 120, '#c89a5a', '#d8b478', '#8a6a3a', n=6, kerb='#c8a468', kerb_top='#e0c08a', kh=18)
    for x0, top in ((-104, -170), (74, -150)):   # broken carved walls either side
        s += box(x0, -18, 30, -top - 18, 24, '#d8b478', top='#ecd09a') + ''.join(f'<path d="M{x0} {y} L{x0 + 30} {y}" stroke="#a8844a" stroke-width="1.2"/>' for y in range(-40, top, -22))
    s += box(-76, -150, 152, 18, 22, '#d0a868', top='#e8c890') + '<circle cx="0" cy="-141" r="7" fill="#e8b84a" stroke="#8a6010"/>'
    s += ''.join(f'<path d="M{math.cos(a) * 10:.1f} {-141 + math.sin(a) * 7:.1f} L{math.cos(a) * 15:.1f} {-141 + math.sin(a) * 10:.1f}" stroke="#8a6010" stroke-width="1.6"/>' for a in [k * math.tau / 10 for k in range(10)])
    s += rock(rng, -130, -10, 18, 11, '#d0aa70') + rock(rng, 126, -6, 14, 9, '#c8a068') + rock(rng, 100, -30, 9, 6, '#d8b478')
    return s + ''.join(f'<path d="M{x} -8 q22 -16 50 -4 q-22 6 -50 4" fill="#f0d49c" opacity=".95"/>' for x in (-150, 60, 96)) + tuft(rng, -120, -2, '#a8a050', 4) + tuft(rng, 140, 0, '#a8a050', 4)

SHEET_S2 = [('Underline Subway Steps', subway_entrance2, 'concrete_pavers'), ('Forgotten Underground Steps', ruin_entrance2, 'desert_sand')]

if __name__ == '__main__':
    out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    defs = DEFS.replace('</defs>', DEFS2 + P6.DEFS6 + '</defs>')
    (out / 'caves_c2.json').write_text(json.dumps({'defs': defs, 'props': [[n, f()] for n, f, _ in SHEET_C2], 'floors': {n: fl for n, _, fl in SHEET_C2}, 'wide': []}), encoding='utf-8')
    (out / 'caves_s2.json').write_text(json.dumps({'defs': defs, 'props': [[n, f()] for n, f, _ in SHEET_S2], 'floors': {n: fl for n, _, fl in SHEET_S2}, 'wide': [n for n, _, _ in SHEET_S2]}), encoding='utf-8')
    print('ok', len(SHEET_C2), len(SHEET_S2))
