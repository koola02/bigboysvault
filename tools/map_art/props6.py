# Set 6, the trees (the owner's revamp list, 25 Nov 2026): every kind of tree the map draws today, redrawn in the
# same style as the approved props. What the map has now (wild.js prop('tree'), wild-regions.js, wild-town.js):
#   Region 1 and everywhere else: oak (two shades), pine, birch, cypress, maple turning in autumn, sakura (Pinewood,
#     the Celestial Gardens); Voltaris City's street trees use the same oak.
#   Region 2: burnt pine, scorched oak, ash birch, emberleaf.
#   Region 3 and the Region 7 oasis: coconut palm, broadleaf, frangipani.
#   Region 4: the snow pine.        Region 5: the dead marsh tree with hanging moss, and the Drowned Grove's trees.
# Hoshiyuki Village's plum trees under snow are left as they are. Trees are drawn 2.5 to 4 times Ash's height: real
# trees are taller still, but at true height a single oak would hide eight squares of the map.
import json, sys, pathlib, math, random
from props import DEFS, shadow, L
from props2 import DEFS2

DEFS6 = '''<linearGradient id="birch" x1="0" x2="1"><stop offset="0" stop-color="#b8b2a8"/><stop offset=".4" stop-color="#f6f4ee"/><stop offset="1" stop-color="#a29c92"/></linearGradient>
<linearGradient id="palmbark" x1="0" x2="1"><stop offset="0" stop-color="#5e4632"/><stop offset=".45" stop-color="#a88a64"/><stop offset="1" stop-color="#54402c"/></linearGradient>
<linearGradient id="char" x1="0" x2="1"><stop offset="0" stop-color="#0c0a09"/><stop offset=".45" stop-color="#3a302c"/><stop offset="1" stop-color="#0a0807"/></linearGradient>
<linearGradient id="ashbark" x1="0" x2="1"><stop offset="0" stop-color="#86807a"/><stop offset=".45" stop-color="#dcd6ce"/><stop offset="1" stop-color="#78726c"/></linearGradient>
<linearGradient id="darkbark" x1="0" x2="1"><stop offset="0" stop-color="#16110d"/><stop offset=".45" stop-color="#4a3a2e"/><stop offset="1" stop-color="#14100c"/></linearGradient>
<linearGradient id="greybark" x1="0" x2="1"><stop offset="0" stop-color="#3a3632"/><stop offset=".45" stop-color="#7a726a"/><stop offset="1" stop-color="#34302c"/></linearGradient>
<radialGradient id="emberglow"><stop offset="0" stop-color="#ff7a1a" stop-opacity=".5"/><stop offset="1" stop-color="#ff7a1a" stop-opacity="0"/></radialGradient>
<linearGradient id="crownshade" x1="0" y1="0" x2="0" y2="1"><stop offset=".35" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".38"/></linearGradient>
'''

GREEN = ('#163a1c', '#2f6a30', '#4f9440', '#8cc860')
GREEN2 = ('#1a3a22', '#336a3a', '#579a4e', '#94cc78')
BIRCHG = ('#2e5a24', '#5a9a40', '#86c05a', '#c0e48a')
CYPRESS = ('#0e2416', '#1f4a2a', '#336a3c', '#5a9258')
TROPIC = ('#0e3a1e', '#1f6a34', '#2f8f48', '#7fd88a')
RUST = ('#4a2014', '#984422', '#c8703a', '#f0a860')
AMBER = ('#4a3a10', '#9a7a22', '#c8a03a', '#f0d070')
PINK = ('#9a3a62', '#e88cb0', '#f8bcd4', '#fff2f8')
EMBER = ('#4a0e06', '#a8341a', '#e0602a', '#ffb347')
_uid = [0]
def uid():
    _uid[0] += 1; return f'k{_uid[0]}'

# ---- trunks and branches: tapered limbs grown by a seeded rule (as the approved dead trees)
def limb(x, y, ang, ln, w0, w1, bend, fill, edge):
    a1, a2 = math.radians(ang), math.radians(ang + bend)
    mx, my = x + math.sin(a1) * ln / 2, y - math.cos(a1) * ln / 2
    ex, ey = mx + math.sin(a2) * ln / 2, my - math.cos(a2) * ln / 2
    side = lambda px, py, a, w, s: (px + math.cos(a) * w / 2 * s, py + math.sin(a) * w / 2 * s)
    wm = (w0 + w1) / 2
    p = [side(x, y, a1, w0, -1), side(mx, my, (a1 + a2) / 2, wm, -1), side(ex, ey, a2, w1, -1), side(ex, ey, a2, w1, 1), side(mx, my, (a1 + a2) / 2, wm, 1), side(x, y, a1, w0, 1)]
    d = 'M' + ' L'.join(f'{px:.1f} {py:.1f}' for px, py in p) + ' Z'
    return f'<path d="{d}" fill="{fill}" stroke="{edge}" stroke-width="1.1" stroke-linejoin="round"/><circle cx="{ex:.1f}" cy="{ey:.1f}" r="{w1 / 2:.1f}" fill="{fill}"/>', (mx, my), (ex, ey), ang + bend

def grow(rng, x, y, ang, ln, w, depth, spread, fill='url(#bark)', edge='#1e140c', bendmax=12, shrink=(0.62, 0.8), out=None, tips=None, mids=None):
    out = [] if out is None else out
    w1 = max(1.3, w * 0.68)
    svg, mid, end, a = limb(x, y, ang, ln, w, w1, rng.uniform(-bendmax, bendmax), fill, edge)
    out.append((depth, svg))
    if mids is not None: mids.append((mid, w))
    if depth == 0 or ln < 7:
        if tips is not None: tips.append(end)
        return out
    n = rng.choice((2, 2, 3)) if depth > 1 else rng.choice((1, 2, 2))
    for i in range(n):
        da = (i - (n - 1) / 2) * spread + rng.uniform(-10, 10)
        grow(rng, *end, a + da, ln * rng.uniform(*shrink), w1 * rng.uniform(0.75, 0.95), depth - 1, spread, fill, edge, bendmax, shrink, out, tips, mids)
    return out

def drawn(out): return ''.join(s for _, s in sorted(out, key=lambda t: -t[0]))

def roots(w, fill='url(#bark)', edge='#1e140c'):
    return (f'<path d="M{-w * 1.4} 0 C{-w * 0.7} -3 {-w * 0.55} -12 {-w * 0.5} -22 L{w * 0.5} -22 C{w * 0.55} -12 {w * 0.7} -3 {w * 1.4} 0 '
            f'C{w * 0.6} 2 {-w * 0.6} 2 {-w * 1.4} 0 Z" fill="{fill}" stroke="{edge}" stroke-width="1.1"/>')

# ---- leafy crowns: clumps of leaves, each with a dark rim, its colour, light from the upper left and leaf flecks
def blob(rng, cx, cy, rx, ry, n, rmin, rmax, pal=None):
    pts = []
    for _ in range(n):
        a = rng.uniform(0, 2 * math.pi); d = math.sqrt(rng.uniform(0.05, 1)); r = rng.uniform(rmin, rmax)
        pts.append((cx + math.cos(a) * d * max(4, rx - r * 0.7), cy + math.sin(a) * d * max(4, ry - r * 0.7), r, pal))
    return pts

def crown(rng, pts, pal, fleck=True, shade=True):
    pts = [(x, y, r, p or pal) for x, y, r, p in pts]
    s = ''
    for x, y, r, p in pts:   # the dark rim, scalloped like leaves at the edge
        s += f'<circle cx="{x + 1.4:.1f}" cy="{y + 2.2:.1f}" r="{r + 2:.1f}" fill="{p[0]}"/>'
        k0 = rng.uniform(0, 6.3)
        s += ''.join(f'<circle cx="{x + math.cos(k0 + k * 0.9) * r * 0.92:.1f}" cy="{y + math.sin(k0 + k * 0.9) * r * 0.92 + 1:.1f}" r="{r * 0.3:.1f}" fill="{p[0]}"/>' for k in range(7))
    body = ''
    for x, y, r, p in sorted(pts, key=lambda t: t[1]):
        body += f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r:.1f}" fill="{p[1]}"/>'
        body += ''.join(f'<circle cx="{x + math.cos(k * 1.1 + r) * r * 0.86:.1f}" cy="{y + math.sin(k * 1.1 + r) * r * 0.86:.1f}" r="{r * 0.24:.1f}" fill="{p[1]}"/>' for k in range(6))
        body += f'<circle cx="{x - r * 0.28:.1f}" cy="{y - r * 0.3:.1f}" r="{r * 0.62:.1f}" fill="{p[2]}" opacity=".9"/>'
        body += f'<circle cx="{x - r * 0.42:.1f}" cy="{y - r * 0.46:.1f}" r="{r * 0.26:.1f}" fill="{p[3]}" opacity=".55"/>'
        if fleck:
            for _ in range(7):
                a = rng.uniform(0, 6.3); d = rng.uniform(0.2, 0.85) * r; fx, fy = x + math.cos(a) * d, y + math.sin(a) * d
                col = p[3] if math.cos(a) + math.sin(a) < -0.4 else p[0]
                body += f'<ellipse cx="{fx:.1f}" cy="{fy:.1f}" rx="2.6" ry="1.4" fill="{col}" opacity=".7" transform="rotate({rng.uniform(-60, 60):.0f} {fx:.1f} {fy:.1f})"/>'
    s += body
    if shade:   # the underside of the crown in shadow
        cid = uid(); clip = ''.join(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r + 2:.1f}"/>' for x, y, r, _ in pts)
        y0 = min(y - r for x, y, r, _ in pts); y1 = max(y + r for x, y, r, _ in pts); x0 = min(x - r for x, y, r, _ in pts) - 4; x1 = max(x + r for x, y, r, _ in pts) + 4
        s += f'<clipPath id="{cid}">{clip}</clipPath><rect x="{x0:.0f}" y="{y0:.0f}" width="{x1 - x0:.0f}" height="{y1 - y0 + 4:.0f}" fill="url(#crownshade)" clip-path="url(#{cid})"/>'
    return s

def leafy(seed, trunk_h, trunk_w, pal, spread=34, depth=3, recolor=None, bark='url(#bark)', per_tip=2, r=(14, 22), fill_n=10, shrink=(0.62, 0.8), lean=0, box=None):
    # The crown grows from the branch tips (so leaves always cover the branches), filled in between.
    for k in range(60):   # pick a growth that stands balanced over its trunk and fits the picture
        rng = random.Random(seed + k * 101); tips = []
        br = grow(rng, 0, 0, lean + rng.uniform(-3, 3), trunk_h, trunk_w, depth, spread, fill=bark, shrink=shrink, tips=tips)
        xs = [x for x, _ in tips]
        if abs(sum(xs) / len(xs)) < 7 and max(abs(x) for x in xs) + r[1] < 86 and min(y for _, y in tips) - r[1] > -290: break
    pts = []
    for tx, ty in tips: pts += blob(rng, tx, ty - 4, r[1] * 0.8, r[1] * 0.6, per_tip, *r)
    xs = [x for x, _ in tips]; ys = [y for _, y in tips]
    cx, cy = sum(xs) / len(xs), sum(ys) / len(ys) + 8
    rx = (max(xs) - min(xs)) / 2 * 0.8 + 4; ry = max((max(ys) - min(ys)) / 2 * 0.8 + r[1] * 0.6, rx * 0.5)
    cy = min(cy, max(ys) - ry * 0.5)
    # A full round crown from the tips down to just above the first fork, as broad as it is tall or more.
    top, bottom = min(ys) - r[1] * 0.3, -trunk_h - r[1] * 0.4
    if bottom - top > 20:
        cy, ry = (top + bottom) / 2, (bottom - top) / 2
        rx = max(rx, ry * 0.95); cx = 0
    pts += blob(rng, cx, cy, rx, ry, fill_n, *r)
    if recolor:
        top, bot = min(y - rr for _, y, rr, _ in pts), max(y + rr for _, y, rr, _ in pts)
        pts = [(x, y, rr, recolor((y - top) / (bot - top), rng)) for x, y, rr, _ in pts]
    if box is not None: box.extend([min(xs) - r[1], max(xs) + r[1], min(ys) - r[1], max(ys) + r[1]])
    return shadow(max(xs) - min(xs) + 60, 30) + drawn(br) + roots(trunk_w, bark) + crown(rng, pts, pal)

# ---- conifers: tiers of needled boughs, drooping tips, light on the left; snow optional
def conifer(seed, h, half, tiers, pal, snow=False, trunk_w=14, char=False):
    rng = random.Random(seed)
    s = shadow(half * 2 + 10, 26) + f'<path d="M{-trunk_w / 2} 0 L{-trunk_w * 0.35} {-h * 0.35} L{trunk_w * 0.35} {-h * 0.35} L{trunk_w / 2} 0 Z" fill="{"url(#char)" if char else "url(#bark)"}" stroke="#1e140c" {L}/>' + roots(trunk_w * 0.7, 'url(#char)' if char else 'url(#bark)')
    base = -h * 0.16; top = -h
    for i in range(tiers):
        t = i / tiers
        yb = base + (top - base) * t * 0.92; yt = yb - (h * 0.84) / tiers * 1.9
        w = half * (1 - t * 0.82) * rng.uniform(0.92, 1.05)
        if char and rng.random() < 0.3: w *= 0.6
        n = max(4, int(w / 7))
        pts = [(0 + rng.uniform(-1.5, 1.5), yt)]
        pts.append((-w * 0.5, (yt + yb) / 2 + 4))
        for k in range(n + 1):
            x = -w + 2 * w * k / n; pts.append((x, yb + (6 if k % 2 == 0 else -2) + rng.uniform(-1.5, 1.5) - (abs(x) / w) * -4))
        pts.append((w * 0.5, (yt + yb) / 2 + 4))
        poly = lambda dx=0, dy=0, sc=1.0: 'M' + ' L'.join(f'{px * sc + dx:.1f} {(py - yt) * sc + yt + dy:.1f}' for px, py in pts) + ' Z'
        s += f'<path d="{poly(1, 3, 1.06)}" fill="{pal[0]}"/><path d="{poly()}" fill="{pal[1]}"/>'
        lp = [(px, py) for px, py in pts if px <= 0.5]
        s += '<path d="M' + ' L'.join(f'{px:.1f} {py:.1f}' for px, py in lp) + f' L0 {yb - 4:.1f} Z" fill="{pal[2]}" opacity=".75"/>'
        for k in range(int(w / 4)):   # needles along the bough
            x = rng.uniform(-w * 0.9, w * 0.9); y = yb - rng.uniform(0, (yb - yt) * 0.6) * (1 - abs(x) / w)
            s += f'<path d="M{x:.1f} {y:.1f} l{-2 if x < 0 else 2} 5" stroke="{pal[3] if x < 0 else pal[0]}" stroke-width="1" opacity=".7"/>'
        if snow:
            sp = [(pts[0][0], yt - 1)] + [(px * 0.86, py - 6 - (2 if k % 2 else 0)) for k, (px, py) in enumerate(pts[2:-1])]
            s += '<path d="M' + ' L'.join(f'{px:.1f} {py:.1f}' for px, py in sp[:1] + [(-w * 0.86, yb - 6)]) + ''.join(f' Q{px:.1f} {py + 5:.1f} {px + w * 0.86 * 2 / n / 2:.1f} {py:.1f}' for px, py in sp[1::2]) + f' L{w * 0.86:.1f} {yb - 6:.1f} Z" fill="#f4f8ff" opacity=".95"/>'
            s += f'<path d="M{-w * 0.5:.1f} {(yt + yb) / 2:.1f} L0 {yt + 2:.1f}" stroke="#ffffff" stroke-width="2" opacity=".8"/>'
        if char and rng.random() < 0.5:
            ex, ey = rng.uniform(-w * 0.6, w * 0.6), yb - 4
            s += f'<circle cx="{ex:.1f}" cy="{ey:.1f}" r="7" fill="url(#emberglow)"/><circle cx="{ex:.1f}" cy="{ey:.1f}" r="1.6" fill="#ffb347"/>'
    if snow: s += f'<path d="M-3 {top - 2:.1f} C-2 {top - 8:.1f} 2 {top - 8:.1f} 3 {top - 2:.1f} Z" fill="#ffffff"/>'
    return s

# ---- Region 1 and the default trees
def oak(): return leafy(4, 70, 24, GREEN, spread=40, per_tip=2, r=(18, 26), fill_n=26)
def oak_young(): return leafy(12, 40, 10, GREEN2, spread=36, depth=2, r=(12, 17), fill_n=12)
def pine(): return conifer(3, 230, 62, 6, ('#0c2a18', '#1f4a2c', '#3a7444', '#6aa070'))
def pine_tall(): return conifer(8, 292, 70, 8, ('#0c2a18', '#1d4628', '#356e40', '#6aa070'))

def birch():
    rng = random.Random(21)
    tips = []
    mids = []
    br = grow(rng, 0, 0, 2, 88, 12, 3, 24, fill='url(#birch)', edge='#6a645c', tips=tips, mids=mids, shrink=(0.55, 0.72))
    marks = ''.join(f'<path d="M{-5 + rng.uniform(-1, 1):.1f} {-y} l{rng.uniform(4, 9):.1f} {rng.uniform(-1, 1):.1f}" stroke="#1c1a18" stroke-width="{rng.uniform(1.2, 2.4):.1f}" stroke-linecap="round"/>' for y in range(14, 86, 10))
    pts = []
    for tx, ty in tips: pts += blob(rng, tx, ty - 6, 22, 18, 3, 9, 14)
    for (mx, my), w in mids:
        if my < -100: pts += blob(rng, mx, my, 16, 12, 2, 9, 13)
    return shadow(130, 26) + drawn(br) + roots(8, 'url(#birch)', '#6a645c') + marks + crown(rng, pts, BIRCHG)

def cypress():
    rng = random.Random(5); pts = []
    for i in range(30):
        t = i / 29; y = -40 - t * 220; w = 34 * math.sin(math.pi * (t ** 0.75)) + 4; r = 9 + 7 * math.sin(math.pi * (t ** 0.75))
        pts.append((rng.uniform(-max(1, w - r), max(1, w - r)), y, r, None))
    return shadow(80, 22) + f'<rect x="-6" y="-46" width="12" height="46" fill="url(#bark)" {L}/>' + roots(8) + crown(rng, pts, CYPRESS)

def maple_autumn():
    def col(t, rng):   # turning from the top down: rust and amber above, green below
        if t < 0.4: return RUST if rng.random() < 0.6 else AMBER
        if t < 0.65: return rng.choice((RUST, AMBER, GREEN))
        return GREEN if rng.random() < 0.75 else AMBER
    return leafy(31, 70, 20, GREEN, spread=40, recolor=col, r=(17, 25), fill_n=24)

def sakura():
    rng = random.Random(14)
    tips = []
    br = grow(rng, 0, 0, -6, 64, 20, 4, 52, fill='url(#darkbark)', edge='#140e0a', bendmax=18, shrink=(0.7, 0.85), tips=tips)
    pts = []
    for tx, ty in tips: pts += blob(rng, tx, ty - 4, 26, 18, 3, 12, 18)
    petals = ''.join(f'<ellipse cx="{rng.uniform(-90, 90):.1f}" cy="{rng.uniform(-6, 4):.1f}" rx="2.2" ry="1.3" fill="#f8bcd4" opacity=".9"/>' for _ in range(40))
    falling = ''.join(f'<ellipse cx="{rng.uniform(-80, 80):.1f}" cy="{rng.uniform(-120, -20):.1f}" rx="2" ry="1.2" fill="#ffd0e2" transform="rotate({rng.uniform(0, 90):.0f})"/>' for _ in range(0))
    return shadow(190, 34) + petals + drawn(br) + roots(16, 'url(#darkbark)', '#140e0a') + crown(rng, pts, PINK) + falling

def street_tree():
    rng = random.Random(40)
    s = shadow(110, 26) + '<path d="M-34 -2 L34 -2 L30 8 L-30 8 Z" fill="#3a3e44"/><path d="M-30 0 L30 0 L26 6 L-26 6 Z" fill="none" stroke="#5a6068" stroke-width="1"/>'
    s += ''.join(f'<path d="M{x} -1 L{x - 1} 7" stroke="#22262a" stroke-width="1.6"/>' for x in range(-26, 28, 6))
    s += '<path d="M-14 0 L-12 -70 M14 0 L12 -70" stroke="#c8a26a" stroke-width="3"/><path d="M-12 -44 L12 -44" stroke="#4a4038" stroke-width="2"/>'
    return s + leafy(40, 84, 11, GREEN2, spread=30, depth=2, r=(14, 20), fill_n=16)[len(shadow(1, 30)) - 2:] if False else s + leafy(40, 84, 11, GREEN2, spread=30, depth=2, r=(14, 20), fill_n=16)

# ---- Region 2: the charred forest
def burnt_pine(): return conifer(17, 220, 56, 6, ('#060504', '#1a1514', '#2e2624', '#5a4c48'), char=True, trunk_w=12)

def scorched_oak():
    rng = random.Random(33); tips = []
    br = grow(rng, 0, 0, 0, 62, 24, 4, 32, fill='url(#char)', edge='#050404', tips=tips, shrink=(0.6, 0.74))
    ash = ''.join(f'<ellipse cx="{x + rng.uniform(-6, 6):.1f}" cy="{y + rng.uniform(-4, 4):.1f}" rx="{rng.uniform(3, 6):.1f}" ry="{rng.uniform(2, 3):.1f}" fill="#8a807a" opacity=".45"/>' for x, y in tips[::2])
    embers = ''.join(f'<circle cx="{x}" cy="{y}" r="8" fill="url(#emberglow)"/><path d="M{x} {y - 4} l1 4 l-1 4" stroke="#ff8a2a" stroke-width="1.6"/>' for x, y in ((3, -40), (-4, -64)))
    return shadow(180, 30) + drawn(br) + roots(24, 'url(#char)', '#050404') + ash + embers

def ash_birch():
    rng = random.Random(45)
    br = grow(rng, 0, 0, 3, 92, 12, 3, 26, fill='url(#ashbark)', edge='#4a4440', bendmax=8, shrink=(0.55, 0.72))
    scars = ''.join(f'<path d="M{-6 + rng.uniform(-1, 1):.1f} {-y} l{rng.uniform(5, 11):.1f} {rng.uniform(-1, 1):.1f}" stroke="#141110" stroke-width="{rng.uniform(1.5, 3):.1f}" stroke-linecap="round"/>' for y in range(10, 90, 9))
    soot = '<path d="M-6 0 L-6 -50 C-2 -40 2 -46 6 -30 L6 0 Z" fill="#1a1514" opacity=".7"/>'
    return shadow(120, 24) + drawn(br) + roots(8, 'url(#ashbark)', '#4a4440') + scars + soot

def emberleaf():
    rng = random.Random(52); box = []
    tree = leafy(52, 70, 20, EMBER, spread=40, bark='url(#darkbark)', r=(17, 25), fill_n=24, box=box)
    x0, x1, y0, y1 = box
    glow = f'<ellipse cx="{(x0 + x1) / 2:.0f}" cy="{(y0 + y1) / 2:.0f}" rx="{(x1 - x0) / 2 + 30:.0f}" ry="{(y1 - y0) / 2 + 30:.0f}" fill="url(#emberglow)"/>'
    sparks = ''.join(f'<circle cx="{rng.uniform(x0 - 10, x1 + 10):.1f}" cy="{rng.uniform(y0 - 30, y1):.1f}" r="{rng.uniform(1, 2):.1f}" fill="#ffe08a"/>' for _ in range(26))
    return glow + tree + sparks

# ---- Region 3 coast and the Region 7 oasis
def frond(x, y, ang, ln, droop, col, lt, rng, stiff=False):
    a = math.radians(ang); ex, ey = x + math.sin(a) * ln, y - math.cos(a) * ln * 0.55 + droop
    cx, cy = x + math.sin(a) * ln * 0.5, y - ln * (0.62 if not stiff else 0.5)
    s = ''
    for k in range(1, 22):
        t = k / 22; px = (1 - t) ** 2 * x + 2 * (1 - t) * t * cx + t * t * ex; py = (1 - t) ** 2 * y + 2 * (1 - t) * t * cy + t * t * ey
        tx, ty = 2 * (1 - t) * (cx - x) + 2 * t * (ex - cx), 2 * (1 - t) * (cy - y) + 2 * t * (ey - cy); m = math.hypot(tx, ty) or 1; tx, ty = tx / m, ty / m
        ll = (1 - t * 0.7) * (16 if not stiff else 12)
        for sgn in (-1, 1):
            nx, ny = -ty * sgn, tx * sgn
            s += f'<path d="M{px:.1f} {py:.1f} L{px + (nx * 0.8 + tx * 0.5) * ll:.1f} {py + (ny * 0.8 + tx * 0 + ty * 0.5) * ll + ll * 0.35:.1f}" stroke="{col if sgn > 0 else lt}" stroke-width="2.4" stroke-linecap="round"/>'
    return s + f'<path d="M{x:.1f} {y:.1f} Q{cx:.1f} {cy:.1f} {ex:.1f} {ey:.1f}" fill="none" stroke="#c8b06a" stroke-width="1.6"/>'

def palm_trunk(lean, h, w0, w1, fill, diamond=False):
    pts = [(lean * (t ** 2) * 1.0, -h * t) for t in [i / 20 for i in range(21)]]
    left = [(x - (w0 + (w1 - w0) * i / 20) / 2, y) for i, (x, y) in enumerate(pts)]
    right = [(x + (w0 + (w1 - w0) * i / 20) / 2, y) for i, (x, y) in enumerate(pts)]
    d = 'M' + ' L'.join(f'{x:.1f} {y:.1f}' for x, y in left + right[::-1]) + ' Z'
    s = f'<path d="{d}" fill="{fill}" stroke="#2a1e14" stroke-width="1.1"/>'
    for i in range(1, 20):
        (x, y), w = pts[i], w0 + (w1 - w0) * i / 20
        if diamond:
            s += f'<path d="M{x - w / 2:.1f} {y:.1f} L{x:.1f} {y - 6:.1f} L{x + w / 2:.1f} {y:.1f}" fill="none" stroke="#3e2c1e" stroke-width="1.2"/>'
        else:
            s += f'<path d="M{x - w / 2:.1f} {y + 1:.1f} Q{x:.1f} {y + 4:.1f} {x + w / 2:.1f} {y + 1:.1f}" fill="none" stroke="#3e2c1e" stroke-width="1.3"/>'
    return s, pts[-1]

def coconut_palm():
    rng = random.Random(61)
    trunk, (tx, ty) = palm_trunk(34, 230, 20, 12, 'url(#palmbark)')
    back = ''.join(frond(tx, ty, a, 92, 34, '#1f5a2c', '#2f7a3a', rng) for a in (-150, -110, 110, 150, 180))
    front = ''.join(frond(tx, ty, a, 96, 40, '#2f7a3a', '#4fa050', rng) for a in (-80, -40, 0, 40, 80))
    nuts = ''.join(f'<circle cx="{tx + dx}" cy="{ty + dy}" r="6" fill="#5a3e1e" stroke="#2a1c0e"/><circle cx="{tx + dx - 2}" cy="{ty + dy - 2}" r="2" fill="#8a6a3e"/>' for dx, dy in ((-6, 6), (5, 7), (0, 12)))
    dry = f'<path d="M{tx} {ty + 4} Q{tx - 14} {ty + 20} {tx - 20} {ty + 50}" stroke="#8a6a3a" stroke-width="3" fill="none"/>'
    return shadow(150, 30) + trunk + dry + back + nuts + front

def date_palm():
    rng = random.Random(66)
    trunk, (tx, ty) = palm_trunk(0, 200, 24, 20, 'url(#palmbark)', diamond=True)
    back = ''.join(frond(tx, ty, a, 80, 18, '#3e6a52', '#5a8a6a', rng, stiff=True) for a in (-140, -100, 100, 140, -170, 170))
    front = ''.join(frond(tx, ty, a, 86, 24, '#4e7e62', '#76a684', rng, stiff=True) for a in (-70, -35, 0, 35, 70))
    dates = ''.join(f'<path d="M{tx + dx} {ty + 4} L{tx + dx * 1.3} {ty + 26}" stroke="#c89a3a" stroke-width="1.4"/>' + ''.join(f'<circle cx="{tx + dx * 1.3 + rng.uniform(-5, 5):.1f}" cy="{ty + 22 + rng.uniform(0, 14):.1f}" r="2.6" fill="#d8762a" stroke="#7a3a10" stroke-width=".5"/>' for _ in range(9)) for dx in (-12, 12))
    return shadow(130, 28) + trunk + back + dates + front

def broadleaf():
    box = []
    tree = leafy(71, 66, 16, TROPIC, spread=38, r=(16, 23), fill_n=20, box=box)
    x0, x1, y0, y1 = box; cx, cy, rx, ry = (x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2 - 8, (y1 - y0) / 2 - 8
    leaves = ''
    for a in range(-170, 180, 24):
        r = math.radians(a); x, y = cx + math.cos(r) * rx, cy + math.sin(r) * ry
        x2, y2 = x + math.cos(r) * 26, y + math.sin(r) * 18 + 6
        leaves += f'<path d="M{x:.1f} {y:.1f} Q{(x + x2) / 2 - 8:.1f} {(y + y2) / 2 - 8:.1f} {x2:.1f} {y2:.1f} Q{(x + x2) / 2 + 6:.1f} {(y + y2) / 2 + 8:.1f} {x:.1f} {y:.1f} Z" fill="#1f6a34" stroke="#0e3a1e"/><path d="M{x:.1f} {y:.1f} L{x2:.1f} {y2:.1f}" stroke="#7fd88a" stroke-width=".8" opacity=".7"/>'
    i = tree.index('<circle', tree.index('fill="#0e3a1e"') - 60)
    return tree[:i] + leaves + tree[i:]

def frangipani():
    rng = random.Random(77); tips = []
    br = grow(rng, 0, 0, 0, 60, 22, 3, 44, fill='url(#greybark)', edge='#1e1a16', shrink=(0.7, 0.85), bendmax=8, tips=tips)
    s = shadow(160, 30) + drawn(br) + roots(18, 'url(#greybark)', '#1e1a16')
    for tx, ty in tips:
        for a in range(-150, 160, 38):
            r = math.radians(a + rng.uniform(-10, 10)); ln = rng.uniform(24, 34)
            x2, y2 = tx + math.sin(r) * ln, ty - math.cos(r) * ln * 0.7
            s += f'<path d="M{tx:.1f} {ty:.1f} Q{(tx + x2) / 2 + 6:.1f} {(ty + y2) / 2 - 6:.1f} {x2:.1f} {y2:.1f} Q{(tx + x2) / 2 - 6:.1f} {(ty + y2) / 2 + 6:.1f} {tx:.1f} {ty:.1f} Z" fill="#2f7a3a" stroke="#14401e" stroke-width=".8"/>'
        for _ in range(3):
            fx, fy = tx + rng.uniform(-12, 12), ty - rng.uniform(4, 16)
            s += ''.join(f'<ellipse cx="{fx + math.cos(math.radians(k * 72)) * 4:.1f}" cy="{fy + math.sin(math.radians(k * 72)) * 4:.1f}" rx="4.4" ry="2.6" fill="#fffaf0" stroke="#d8c8a0" stroke-width=".4" transform="rotate({k * 72 + 30} {fx + math.cos(math.radians(k * 72)) * 4:.1f} {fy + math.sin(math.radians(k * 72)) * 4:.1f})"/>' for k in range(5)) + f'<circle cx="{fx:.1f}" cy="{fy:.1f}" r="2.4" fill="#f6c83a"/>'
    return s

# ---- Region 4: the tundra
def snow_pine(): return conifer(9, 240, 64, 6, ('#0e2a24', '#1f4a3c', '#2f6250', '#7aa094'), snow=True)
def snow_pine_small(): return conifer(19, 130, 40, 4, ('#0e2a24', '#1f4a3c', '#2f6250', '#7aa094'), snow=True, trunk_w=9)

# ---- Region 5: the marsh
def moss(mids, rng, n=10):
    s = ''
    for (x, y), w in rng.sample(mids, min(n, len(mids))):
        for k in range(rng.randint(3, 5)):
            x0 = x + rng.uniform(-6, 6); ln = rng.uniform(18, 46)
            s += f'<path d="M{x0:.1f} {y:.1f} q{rng.uniform(-4, 4):.1f} {ln / 2:.1f} {rng.uniform(-3, 3):.1f} {ln:.1f}" stroke="#8a9a80" stroke-width="{rng.uniform(1.4, 2.6):.1f}" fill="none" opacity=".85" stroke-linecap="round"/>'
        s += f'<ellipse cx="{x:.1f}" cy="{y + 3:.1f}" rx="7" ry="3" fill="#7a8a70" opacity=".85"/>'
    return s

def marsh_tree(seed, water=False):
    rng = random.Random(seed); mids = []
    br = grow(rng, 0, 0, rng.uniform(-4, 4), 64, 22, 4, 34, fill='url(#darkbark)', edge='#0c0907', bendmax=18, mids=mids, shrink=(0.6, 0.74))
    knees = ''.join(f'<path d="M{x - 4} 0 L{x - 2} {-h} L{x + 2} {-h} L{x + 4} 0 Z" fill="url(#darkbark)" stroke="#0c0907"/>' for x, h in ((-40, 12), (-28, 8), (34, 10), (46, 6)))
    pool = ''
    if water:
        pool = ('<ellipse cx="0" cy="0" rx="100" ry="22" fill="#24342e"/><ellipse cx="0" cy="0" rx="100" ry="22" fill="none" stroke="#5a7a6a" stroke-width="1.2"/>'
                '<ellipse cx="0" cy="2" rx="40" ry="7" fill="none" stroke="#8aa89a" stroke-width="1" opacity=".7"/><ellipse cx="0" cy="3" rx="64" ry="12" fill="none" stroke="#8aa89a" stroke-width=".8" opacity=".45"/>'
                '<path d="M-60 -4 L-40 -4 M30 6 L56 6" stroke="#c8dcd0" stroke-width="1.2" opacity=".6"/>')
        knees = ''
    return (shadow(150, 28) if not water else '') + pool + knees + drawn(br) + roots(22, 'url(#darkbark)', '#0c0907') + moss(mids, rng)

def marsh_moss(): return marsh_tree(83)
def drowned(): return marsh_tree(91, water=True)

PROPS6 = [('Oak', oak), ('Young Oak', oak_young), ('Pine', pine), ('Tall Pine', pine_tall), ('Birch', birch), ('Cypress', cypress), ('Autumn Maple', maple_autumn),
          ('Sakura', sakura), ('Street Tree', street_tree),
          ('Burnt Pine', burnt_pine), ('Scorched Oak', scorched_oak), ('Ash Birch', ash_birch), ('Emberleaf', emberleaf),
          ('Coconut Palm', coconut_palm), ('Broadleaf', broadleaf), ('Frangipani', frangipani), ('Date Palm', date_palm),
          ('Snow Pine', snow_pine), ('Small Snow Pine', snow_pine_small), ('Moss-Hung Marsh Tree', marsh_moss), ('Drowned Grove Tree', drowned)]

FLOORS = {'Oak': 'lawn', 'Young Oak': 'meadow', 'Pine': 'meadow', 'Tall Pine': 'dirt_path', 'Birch': 'meadow', 'Cypress': 'lawn', 'Autumn Maple': 'lawn',
          'Sakura': 'lawn', 'Street Tree': 'concrete_pavers', 'Burnt Pine': 'volcanic_ash', 'Scorched Oak': 'volcanic_ash', 'Ash Birch': 'volcanic_ash', 'Emberleaf': 'volcanic_ash',
          'Coconut Palm': 'beach_sand', 'Broadleaf': 'tall_grass', 'Frangipani': 'beach_sand', 'Date Palm': 'desert_sand',
          'Snow Pine': 'snow', 'Small Snow Pine': 'snow', 'Moss-Hung Marsh Tree': 'marsh', 'Drowned Grove Tree': 'marsh'}

if __name__ == '__main__':
    out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    (out / 'props6.json').write_text(json.dumps({'defs': DEFS.replace('</defs>', DEFS2 + DEFS6 + '</defs>'), 'props': [[n, f()] for n, f in PROPS6], 'floors': FLOORS}), encoding='utf-8')
    print('ok set 6', len(PROPS6))
