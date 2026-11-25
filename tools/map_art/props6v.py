# Set 6, the trees, with versions (the owner, 25 Nov 2026: "Add at least 3 variations to each type of the trees. Add 1
# design containing 2 or 3 trees in 1 frame"). Each kind keeps the tree first shown and gains three more (smaller,
# bigger, other shapes), plus one picture of two or three growing together. Builds on the drawing rules in props6.py.
import json, sys, pathlib, math, random
from props import DEFS, shadow, L
from props2 import DEFS2
from props6 import (DEFS6, GREEN, GREEN2, BIRCHG, CYPRESS, TROPIC, RUST, AMBER, PINK, EMBER, grow, drawn, roots, blob, crown,
                    leafy, conifer, frond, palm_trunk)

GREEN3 = ('#10301a', '#285a2c', '#467e3c', '#80b45a')
PINK2 = ('#a85a7a', '#f4c0d4', '#fde0ea', '#ffffff')

# ---- Region 1 and the default trees
def oak(): return leafy(4, 70, 24, GREEN, spread=40, per_tip=2, r=(18, 26), fill_n=26)
def oak_young(): return leafy(12, 40, 10, GREEN2, spread=36, depth=2, r=(12, 17), fill_n=12)
def oak_broad(): return leafy(104, 56, 22, GREEN2, spread=48, r=(17, 25), fill_n=26)
def oak_old(): return leafy(57, 80, 28, GREEN3, spread=34, r=(18, 27), fill_n=30)

PINEPAL = ('#0c2a18', '#1f4a2c', '#3a7444', '#6aa070')
def pine(): return conifer(3, 230, 62, 6, PINEPAL)
def pine_tall(): return conifer(8, 292, 70, 8, ('#0c2a18', '#1d4628', '#356e40', '#6aa070'))
def pine_small(): return conifer(23, 140, 44, 5, ('#10301c', '#24522e', '#407a48', '#78ac78'), trunk_w=10)
def pine_slim(): return conifer(29, 262, 48, 8, ('#0a2414', '#183e24', '#2e6238', '#5a9060'))

def birch(seed=21, h=88, w=12, spread=24, trunks=(2,)):
    rng = random.Random(seed); out = []; tips = []; mids = []; marks = ''
    for lean in trunks:
        grow(rng, 0, 0, lean, h, w, 3, spread, fill='url(#birch)', edge='#6a645c', tips=tips, mids=mids, shrink=(0.55, 0.72), out=out)
        a = math.radians(lean)
        marks += ''.join(f'<path d="M{math.sin(a) * y - w * 0.4:.1f} {-y * math.cos(a):.1f} l{rng.uniform(w * 0.3, w * 0.7):.1f} {rng.uniform(-1, 1):.1f}" stroke="#1c1a18" stroke-width="{rng.uniform(1.2, 2.4):.1f}" stroke-linecap="round"/>' for y in range(14, int(h) - 2, 10))
    pts = []
    for tx, ty in tips: pts += blob(rng, tx, ty - 6, 22, 18, 3, 9, 14)
    for (mx, my), ww in mids:
        if my < -h - 12: pts += blob(rng, mx, my, 16, 12, 2, 9, 13)
    return shadow(130, 26) + drawn(out) + roots(w * 0.7, 'url(#birch)', '#6a645c') + marks + crown(rng, pts, BIRCHG)
def birch_young(): return birch(33, 58, 8, 28)
def birch_twin(): return birch(51, 78, 10, 22, trunks=(-9, 11))
def birch_tall(): return birch(64, 104, 13, 20)

def cypress(seed=5, h=220, wmax=34, n=30):
    rng = random.Random(seed); pts = []
    for i in range(n):
        t = i / (n - 1); y = -40 - t * h; w = wmax * math.sin(math.pi * (t ** 0.75)) + 4; r = 9 + (wmax / 5) * math.sin(math.pi * (t ** 0.75))
        pts.append((rng.uniform(-max(1, w - r), max(1, w - r)), y, r, None))
    return shadow(wmax * 2 + 12, 22) + f'<rect x="-6" y="-46" width="12" height="46" fill="url(#bark)" {L}/>' + roots(8) + crown(rng, pts, CYPRESS)
def cypress_small(): return cypress(11, 120, 24, 18)
def cypress_slender(): return cypress(17, 244, 24, 34)
def cypress_broad(): return cypress(23, 180, 44, 32)

def maple(seed=31, th=70, tw=20, spread=40, late=0.0, r=(17, 25), fill_n=24, depth=3):
    def col(t, rng):   # turning from the top down; `late` turns more of it
        t -= late
        if t < 0.4: return RUST if rng.random() < 0.6 else AMBER
        if t < 0.65: return rng.choice((RUST, AMBER, GREEN))
        return GREEN if rng.random() < 0.75 else AMBER
    return leafy(seed, th, tw, GREEN, spread=spread, recolor=col, r=r, fill_n=fill_n, depth=depth)
def maple_autumn(): return maple()
def maple_young(): return maple(88, 42, 11, 38, 0.1, r=(12, 17), fill_n=12, depth=2)
def maple_red(): return maple(140, 74, 22, 42, 0.6, fill_n=26)
def maple_wide(): return maple(65, 56, 20, 50, 0.25, fill_n=26)

def sakura(seed=14, th=64, tw=20, spread=52, depth=4, pal=PINK, per=3):
    for k in range(40):
        rng = random.Random(seed + k * 97); tips = []
        br = grow(rng, 0, 0, rng.uniform(-8, 8), th, tw, depth, spread, fill='url(#darkbark)', edge='#140e0a', bendmax=18, shrink=(0.7, 0.85), tips=tips)
        xs = [x for x, _ in tips]
        if abs(sum(xs) / len(xs)) < 12 and max(abs(x) for x in xs) < 80 and min(y for _, y in tips) > -280: break
    pts = []
    for tx, ty in tips: pts += blob(rng, tx, ty - 4, 26, 18, per, 12, 18)
    petals = ''.join(f'<ellipse cx="{rng.uniform(-90, 90):.1f}" cy="{rng.uniform(-6, 4):.1f}" rx="2.2" ry="1.3" fill="{pal[2]}" opacity=".9"/>' for _ in range(40))
    return shadow(190, 34) + petals + drawn(br) + roots(tw * 0.8, 'url(#darkbark)', '#140e0a') + crown(rng, pts, pal)
def sakura_young(): return sakura(25, 44, 12, 46, 3)
def sakura_pale(): return sakura(37, 66, 22, 56, 4, PINK2)
def sakura_tall(): return sakura(49, 74, 18, 34, 4)

def street_tree(seed=40, th=84, pal=GREEN2, planter=False, r=(14, 20)):
    s = shadow(110, 26)
    if planter:
        s += f'<rect x="-36" y="-26" width="72" height="28" rx="3" fill="url(#stone)" {L}/><rect x="-32" y="-28" width="64" height="6" fill="#4a3a2a"/>'
    else:
        s += '<path d="M-34 -2 L34 -2 L30 8 L-30 8 Z" fill="#3a3e44"/><path d="M-30 0 L30 0 L26 6 L-26 6 Z" fill="none" stroke="#5a6068" stroke-width="1"/>'
        s += ''.join(f'<path d="M{x} -1 L{x - 1} 7" stroke="#22262a" stroke-width="1.6"/>' for x in range(-26, 28, 6))
        s += '<path d="M-14 0 L-12 -70 M14 0 L12 -70" stroke="#c8a26a" stroke-width="3"/><path d="M-12 -44 L12 -44" stroke="#4a4038" stroke-width="2"/>'
    tree = leafy(seed, th, 11, pal, spread=30, depth=2, r=r, fill_n=16)
    return s + (f'<g transform="translate(0 -24)">{tree}</g>' if planter else tree)
def street_small(): return street_tree(55, 62, GREEN, r=(12, 17))
def street_tall(): return street_tree(62, 100, GREEN3, r=(15, 21))
def street_planter(): return street_tree(73, 70, GREEN2, planter=True, r=(13, 18))

# ---- Region 2: the charred forest
CHAR = ('#060504', '#1a1514', '#2e2624', '#5a4c48')
def burnt_pine(): return conifer(17, 220, 56, 6, CHAR, char=True, trunk_w=12)
def burnt_pine_small(): return conifer(27, 140, 40, 4, CHAR, char=True, trunk_w=9)
def burnt_pine_tall(): return conifer(33, 270, 50, 7, CHAR, char=True, trunk_w=13)
def burnt_pine_broken(): return conifer(41, 190, 62, 5, CHAR, char=True, trunk_w=14)

def scorched_oak(seed=33, th=62, tw=24, spread=32, depth=4):
    for k in range(40):
        rng = random.Random(seed + k * 89); tips = []
        br = grow(rng, 0, 0, rng.uniform(-4, 4), th, tw, depth, spread, fill='url(#char)', edge='#050404', tips=tips, shrink=(0.6, 0.74))
        xs = [x for x, _ in tips]
        if abs(sum(xs) / len(xs)) < 10 and max(abs(x) for x in xs) < 86: break
    ash = ''.join(f'<ellipse cx="{x + rng.uniform(-6, 6):.1f}" cy="{y + rng.uniform(-4, 4):.1f}" rx="{rng.uniform(3, 6):.1f}" ry="{rng.uniform(2, 3):.1f}" fill="#8a807a" opacity=".45"/>' for x, y in tips[::2])
    embers = ''.join(f'<circle cx="{x}" cy="{y:.0f}" r="8" fill="url(#emberglow)"/><path d="M{x} {y - 4:.0f} l1 4 l-1 4" stroke="#ff8a2a" stroke-width="1.6"/>' for x, y in ((3, -th * 0.6), (-4, -th * 0.95)))
    return shadow(180, 30) + drawn(br) + roots(tw, 'url(#char)', '#050404') + ash + embers
def scorched_small(): return scorched_oak(47, 42, 14, 38, 3)
def scorched_big(): return scorched_oak(59, 72, 30, 30, 4)
def scorched_wide(): return scorched_oak(71, 50, 22, 46, 4)

def ash_birch(seed=45, h=92, w=12, spread=26, trunks=(3,)):
    rng = random.Random(seed); out = []; scars = ''
    for lean in trunks:
        grow(rng, 0, 0, lean, h, w, 3, spread, fill='url(#ashbark)', edge='#4a4440', bendmax=8, shrink=(0.55, 0.72), out=out)
        a = math.radians(lean)
        scars += ''.join(f'<path d="M{math.sin(a) * y - w * 0.5:.1f} {-y * math.cos(a):.1f} l{rng.uniform(w * 0.4, w * 0.9):.1f} {rng.uniform(-1, 1):.1f}" stroke="#141110" stroke-width="{rng.uniform(1.5, 3):.1f}" stroke-linecap="round"/>' for y in range(10, int(h) - 2, 9))
    soot = f'<path d="M{-w / 2} 0 L{-w / 2} -50 C-2 -40 2 -46 {w / 2} -30 L{w / 2} 0 Z" fill="#1a1514" opacity=".7"/>'
    return shadow(120, 24) + drawn(out) + roots(w * 0.7, 'url(#ashbark)', '#4a4440') + scars + soot
def ash_birch_young(): return ash_birch(52, 62, 8, 30)
def ash_birch_twin(): return ash_birch(63, 80, 10, 22, trunks=(-10, 9))
def ash_birch_snapped(): return ash_birch(77, 70, 13, 30)

def emberleaf(seed=52, th=70, tw=20, spread=40, r=(17, 25), fill_n=24, depth=3, mix=0.0):
    rng = random.Random(seed); box = []
    rec = (lambda t, g: RUST if g.random() < mix else EMBER) if mix else None
    tree = leafy(seed, th, tw, EMBER, spread=spread, bark='url(#darkbark)', r=r, fill_n=fill_n, box=box, depth=depth, recolor=rec)
    x0, x1, y0, y1 = box
    glow = f'<ellipse cx="{(x0 + x1) / 2:.0f}" cy="{(y0 + y1) / 2:.0f}" rx="{(x1 - x0) / 2 + 30:.0f}" ry="{(y1 - y0) / 2 + 30:.0f}" fill="url(#emberglow)"/>'
    sparks = ''.join(f'<circle cx="{rng.uniform(x0 - 10, x1 + 10):.1f}" cy="{rng.uniform(y0 - 30, y1):.1f}" r="{rng.uniform(1, 2):.1f}" fill="#ffe08a"/>' for _ in range(26))
    return glow + tree + sparks
def emberleaf_young(): return emberleaf(66, 42, 11, 38, (12, 17), 12, 2)
def emberleaf_big(): return emberleaf(78, 78, 26, 38, (18, 26), 30)
def emberleaf_dim(): return emberleaf(90, 60, 18, 46, (16, 23), 22, mix=0.5)

# ---- Region 3 coast and the Region 7 oasis
def coconut_palm(seed=61, lean=34, h=230, fl=94):
    rng = random.Random(seed)
    trunk, (tx, ty) = palm_trunk(lean, h, 20 * h / 230 + 2, 12, 'url(#palmbark)')
    back = ''.join(frond(tx, ty, a, fl * 0.97, 34, '#1f5a2c', '#2f7a3a', rng) for a in (-150, -110, 110, 150, 180))
    front = ''.join(frond(tx, ty, a, fl, 40, '#2f7a3a', '#4fa050', rng) for a in (-80, -40, 0, 40, 80))
    nuts = ''.join(f'<circle cx="{tx + dx:.1f}" cy="{ty + dy:.1f}" r="6" fill="#5a3e1e" stroke="#2a1c0e"/><circle cx="{tx + dx - 2:.1f}" cy="{ty + dy - 2:.1f}" r="2" fill="#8a6a3e"/>' for dx, dy in ((-6, 6), (5, 7), (0, 12)))
    dry = f'<path d="M{tx:.1f} {ty + 4:.1f} Q{tx - 14:.1f} {ty + 20:.1f} {tx - 20:.1f} {ty + 50:.1f}" stroke="#8a6a3a" stroke-width="3" fill="none"/>'
    return shadow(150, 30) + trunk + dry + back + nuts + front
def coconut_young(): return coconut_palm(85, 10, 130, 70)
def coconut_left(): return coconut_palm(73, -40, 200, 84)
def coconut_tall(): return coconut_palm(97, 18, 262, 90)

def date_palm(seed=66, h=200, lean=0, fl=84, dates=True):
    rng = random.Random(seed)
    trunk, (tx, ty) = palm_trunk(lean, h, 24, 20, 'url(#palmbark)', diamond=True)
    back = ''.join(frond(tx, ty, a, fl * 0.95, 18, '#3e6a52', '#5a8a6a', rng, stiff=True) for a in (-140, -100, 100, 140, -170, 170))
    front = ''.join(frond(tx, ty, a, fl, 24, '#4e7e62', '#76a684', rng, stiff=True) for a in (-70, -35, 0, 35, 70))
    fruit = ''.join(f'<path d="M{tx + dx:.1f} {ty + 4:.1f} L{tx + dx * 1.3:.1f} {ty + 26:.1f}" stroke="#c89a3a" stroke-width="1.4"/>' + ''.join(f'<circle cx="{tx + dx * 1.3 + rng.uniform(-5, 5):.1f}" cy="{ty + 22 + rng.uniform(0, 14):.1f}" r="2.6" fill="#d8762a" stroke="#7a3a10" stroke-width=".5"/>' for _ in range(9)) for dx in (-12, 12)) if dates else ''
    return shadow(130, 28) + trunk + back + fruit + front
def date_young(): return date_palm(76, 110, 0, 70, False)
def date_tall(): return date_palm(86, 226, 0, 84)
def date_lean(): return date_palm(96, 180, 26, 80)

def broadleaf(seed=71, th=66, tw=16, spread=38, r=(16, 23), fill_n=20, depth=3):
    box = []
    tree = leafy(seed, th, tw, TROPIC, spread=spread, r=r, fill_n=fill_n, box=box, depth=depth)
    x0, x1, y0, y1 = box; cx, cy, rx, ry = (x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2 - 8, (y1 - y0) / 2 - 8
    leaves = ''
    for a in range(-170, 180, 24):
        rr = math.radians(a); x, y = cx + math.cos(rr) * rx, cy + math.sin(rr) * ry
        x2, y2 = x + math.cos(rr) * 26, y + math.sin(rr) * 18 + 6
        leaves += f'<path d="M{x:.1f} {y:.1f} Q{(x + x2) / 2 - 8:.1f} {(y + y2) / 2 - 8:.1f} {x2:.1f} {y2:.1f} Q{(x + x2) / 2 + 6:.1f} {(y + y2) / 2 + 8:.1f} {x:.1f} {y:.1f} Z" fill="#1f6a34" stroke="#0e3a1e"/><path d="M{x:.1f} {y:.1f} L{x2:.1f} {y2:.1f}" stroke="#7fd88a" stroke-width=".8" opacity=".7"/>'
    i = tree.index('<circle', tree.index('fill="#0e3a1e"') - 60)
    return tree[:i] + leaves + tree[i:]
def broadleaf_young(): return broadleaf(82, 40, 10, 36, (12, 17), 12, 2)
def broadleaf_big(): return broadleaf(93, 76, 22, 36, (18, 26), 28)
def broadleaf_wide(): return broadleaf(104, 54, 18, 50, (16, 24), 26)

def frangipani(seed=77, th=60, tw=22, spread=44, depth=3, petal='#fffaf0', heart='#f6c83a'):
    for k in range(40):
        rng = random.Random(seed + k * 83); tips = []
        br = grow(rng, 0, 0, rng.uniform(-4, 4), th, tw, depth, spread, fill='url(#greybark)', edge='#1e1a16', shrink=(0.7, 0.85), bendmax=8, tips=tips)
        xs = [x for x, _ in tips]
        if abs(sum(xs) / len(xs)) < 10 and max(abs(x) for x in xs) < 70: break
    s = shadow(160, 30) + drawn(br) + roots(tw * 0.8, 'url(#greybark)', '#1e1a16')
    for tx, ty in tips:
        for a in range(-150, 160, 38):
            r = math.radians(a + rng.uniform(-10, 10)); ln = rng.uniform(24, 34)
            x2, y2 = tx + math.sin(r) * ln, ty - math.cos(r) * ln * 0.7
            s += f'<path d="M{tx:.1f} {ty:.1f} Q{(tx + x2) / 2 + 6:.1f} {(ty + y2) / 2 - 6:.1f} {x2:.1f} {y2:.1f} Q{(tx + x2) / 2 - 6:.1f} {(ty + y2) / 2 + 6:.1f} {tx:.1f} {ty:.1f} Z" fill="#2f7a3a" stroke="#14401e" stroke-width=".8"/>'
        for _ in range(3):
            fx, fy = tx + rng.uniform(-12, 12), ty - rng.uniform(4, 16)
            for k in range(5):
                px, py = fx + math.cos(math.radians(k * 72)) * 4, fy + math.sin(math.radians(k * 72)) * 4
                s += f'<ellipse cx="{px:.1f}" cy="{py:.1f}" rx="4.4" ry="2.6" fill="{petal}" stroke="#d8c8a0" stroke-width=".4" transform="rotate({k * 72 + 30} {px:.1f} {py:.1f})"/>'
            s += f'<circle cx="{fx:.1f}" cy="{fy:.1f}" r="2.4" fill="{heart}"/>'
    return s
def frangipani_pink(): return frangipani(88, 56, 20, 46, 3, '#ff9ac0', '#fff3a0')
def frangipani_young(): return frangipani(99, 40, 12, 40, 2)
def frangipani_big(): return frangipani(110, 70, 26, 40, 4, '#fff0c8', '#f2a03a')

# ---- Region 4: the tundra
SNOWPAL = ('#0e2a24', '#1f4a3c', '#2f6250', '#7aa094')
def snow_pine(): return conifer(9, 240, 64, 6, SNOWPAL, snow=True)
def snow_pine_small(): return conifer(19, 130, 40, 4, SNOWPAL, snow=True, trunk_w=9)
def snow_pine_tall(): return conifer(29, 284, 62, 8, SNOWPAL, snow=True)
def snow_pine_wide(): return conifer(39, 190, 72, 5, ('#122e28', '#244e40', '#356856', '#82a89a'), snow=True, trunk_w=16)

# ---- Region 5: the marsh
def moss(mids, rng, n=10):
    s = ''
    for (x, y), w in rng.sample(mids, min(n, len(mids))):
        for k in range(rng.randint(3, 5)):
            x0 = x + rng.uniform(-6, 6); ln = rng.uniform(18, 46)
            s += f'<path d="M{x0:.1f} {y:.1f} q{rng.uniform(-4, 4):.1f} {ln / 2:.1f} {rng.uniform(-3, 3):.1f} {ln:.1f}" stroke="#8a9a80" stroke-width="{rng.uniform(1.4, 2.6):.1f}" fill="none" opacity=".85" stroke-linecap="round"/>'
        s += f'<ellipse cx="{x:.1f}" cy="{y + 3:.1f}" rx="7" ry="3" fill="#7a8a70" opacity=".85"/>'
    return s

POOL = ('<ellipse cx="0" cy="0" rx="100" ry="22" fill="#24342e"/><ellipse cx="0" cy="0" rx="100" ry="22" fill="none" stroke="#5a7a6a" stroke-width="1.2"/>'
        '<ellipse cx="0" cy="2" rx="40" ry="7" fill="none" stroke="#8aa89a" stroke-width="1" opacity=".7"/><ellipse cx="0" cy="3" rx="64" ry="12" fill="none" stroke="#8aa89a" stroke-width=".8" opacity=".45"/>'
        '<path d="M-60 -4 L-40 -4 M30 6 L56 6" stroke="#c8dcd0" stroke-width="1.2" opacity=".6"/>')

def marsh_tree(seed, water=False, th=64, tw=22, spread=34, depth=4, lean=0, nmoss=10, pool=True):
    for k in range(40):
        rng = random.Random(seed + k * 79); mids = []; tips = []
        br = grow(rng, 0, 0, lean + rng.uniform(-4, 4), th, tw, depth, spread, fill='url(#darkbark)', edge='#0c0907', bendmax=18, mids=mids, tips=tips, shrink=(0.6, 0.74))
        xs = [x for x, _ in tips]
        if max(abs(x) for x in xs) < 84 and abs(sum(xs) / len(xs)) < 14 + abs(lean) * 2: break
    knees = '' if water else ''.join(f'<path d="M{x - 4} 0 L{x - 2} {-h} L{x + 2} {-h} L{x + 4} 0 Z" fill="url(#darkbark)" stroke="#0c0907"/>' for x, h in ((-40, 12), (-28, 8), (34, 10), (46, 6)))
    under = (POOL if pool else '') if water else shadow(150, 28)
    ring = '<ellipse cx="0" cy="1" rx="26" ry="5" fill="none" stroke="#8aa89a" stroke-width="1" opacity=".7"/>' if water else ''
    return under + knees + drawn(br) + roots(tw, 'url(#darkbark)', '#0c0907') + ring + moss(mids, rng, nmoss)

def marsh_moss(): return marsh_tree(83)
def marsh_small(): return marsh_tree(101, th=42, tw=14, depth=3, spread=38, nmoss=6)
def marsh_big(): return marsh_tree(113, th=72, tw=28, spread=30, nmoss=14)
def marsh_lean(): return marsh_tree(127, th=60, tw=20, spread=34, lean=14)
def drowned(pool=True): return marsh_tree(91, water=True, pool=pool)
def drowned_small(pool=True): return marsh_tree(131, water=True, th=40, tw=14, depth=3, spread=38, nmoss=6, pool=pool)
def drowned_big(pool=True): return marsh_tree(143, water=True, th=74, tw=26, spread=30, nmoss=14, pool=pool)
def drowned_stump(pool=True): return marsh_tree(157, water=True, th=40, tw=24, depth=2, spread=50, nmoss=5, pool=pool)

# ---- groups: two or three of a kind growing together, the one behind drawn first and a little higher
def group(*items, under=''):
    return under + ''.join(f'<g transform="translate({dx} {dy}) scale({k})">{f()}</g>' for f, dx, dy, k in sorted(items, key=lambda t: t[2]))

BIG_POOL = ('<ellipse cx="20" cy="0" rx="200" ry="34" fill="#24342e"/><ellipse cx="20" cy="0" rx="200" ry="34" fill="none" stroke="#5a7a6a" stroke-width="1.2"/>'
            '<path d="M-120 8 L-90 8 M60 14 L100 14 M150 -6 L180 -6" stroke="#c8dcd0" stroke-width="1.2" opacity=".6"/>')

TYPES = {
  'a': [
    ('Oak', [('Oak', oak), ('Young Oak', oak_young), ('Broad Oak', oak_broad), ('Old Oak', oak_old)], lambda: group((oak_old, -30, -22, 1), (oak_young, 150, 4, 1), (oak, 70, -4, 0.92)), 'lawn'),
    ('Pine', [('Pine', pine), ('Tall Pine', pine_tall), ('Small Pine', pine_small), ('Slim Pine', pine_slim)], lambda: group((pine_tall, 20, -24, 1), (pine, -50, 0, 1), (pine_small, 110, 4, 1)), 'meadow'),
    ('Birch', [('Birch', birch), ('Young Birch', birch_young), ('Twin Birch', birch_twin), ('Tall Birch', birch_tall)], lambda: group((birch_tall, 30, -20, 1), (birch, -50, 0, 1), (birch_young, 120, 4, 1)), 'meadow'),
    ('Cypress', [('Cypress', cypress), ('Small Cypress', cypress_small), ('Slender Cypress', cypress_slender), ('Broad Cypress', cypress_broad)], lambda: group((cypress_slender, 10, -18, 1), (cypress, -60, 0, 1), (cypress_small, 80, 2, 1)), 'lawn'),
    ('Autumn Maple', [('Autumn Maple', maple_autumn), ('Young Maple', maple_young), ('Red Maple', maple_red), ('Wide Maple', maple_wide)], lambda: group((maple_red, 40, -22, 0.95), (maple_autumn, -50, 0, 0.9), (maple_young, 150, 4, 1)), 'lawn'),
    ('Sakura', [('Sakura', sakura), ('Young Sakura', sakura_young), ('Pale Sakura', sakura_pale), ('Tall Sakura', sakura_tall)], lambda: group((sakura_tall, 40, -20, 0.95), (sakura, -50, 0, 0.9), (sakura_young, 150, 4, 1)), 'lawn'),
    ('Street Tree', [('Street Tree', street_tree), ('Small Street Tree', street_small), ('Tall Street Tree', street_tall), ('Street Tree In Planter', street_planter)], lambda: group((street_tree, -40, 0, 1), (street_tall, 100, 0, 1)), 'concrete_pavers'),
  ],
  'b': [
    ('Burnt Pine', [('Burnt Pine', burnt_pine), ('Small Burnt Pine', burnt_pine_small), ('Tall Burnt Pine', burnt_pine_tall), ('Broken Burnt Pine', burnt_pine_broken)], lambda: group((burnt_pine_tall, 20, -22, 1), (burnt_pine, -50, 0, 1), (burnt_pine_small, 110, 4, 1)), 'volcanic_ash'),
    ('Scorched Oak', [('Scorched Oak', scorched_oak), ('Small Scorched Oak', scorched_small), ('Big Scorched Oak', scorched_big), ('Wide Scorched Oak', scorched_wide)], lambda: group((scorched_big, 40, -20, 0.95), (scorched_small, -60, 0, 1), (scorched_oak, 140, 4, 0.85)), 'volcanic_ash'),
    ('Ash Birch', [('Ash Birch', ash_birch), ('Young Ash Birch', ash_birch_young), ('Twin Ash Birch', ash_birch_twin), ('Forked Ash Birch', ash_birch_snapped)], lambda: group((ash_birch, 20, -20, 1), (ash_birch_twin, -60, 0, 1), (ash_birch_young, 100, 4, 1)), 'volcanic_ash'),
    ('Emberleaf', [('Emberleaf', emberleaf), ('Young Emberleaf', emberleaf_young), ('Big Emberleaf', emberleaf_big), ('Dimming Emberleaf', emberleaf_dim)], lambda: group((emberleaf_big, 40, -22, 0.9), (emberleaf_dim, -50, 0, 0.85), (emberleaf_young, 150, 4, 1)), 'volcanic_ash'),
    ('Coconut Palm', [('Coconut Palm', coconut_palm), ('Young Coconut Palm', coconut_young), ('Left-Leaning Palm', coconut_left), ('Tall Coconut Palm', coconut_tall)], lambda: group((coconut_tall, 30, -20, 1), (coconut_left, -40, 0, 1), (coconut_young, 140, 4, 1)), 'beach_sand'),
    ('Broadleaf', [('Broadleaf', broadleaf), ('Young Broadleaf', broadleaf_young), ('Big Broadleaf', broadleaf_big), ('Wide Broadleaf', broadleaf_wide)], lambda: group((broadleaf_big, 40, -22, 0.9), (broadleaf, -50, 0, 0.9), (broadleaf_young, 150, 4, 1)), 'tall_grass'),
    ('Frangipani', [('Frangipani', frangipani), ('Pink Frangipani', frangipani_pink), ('Young Frangipani', frangipani_young), ('Big Frangipani', frangipani_big)], lambda: group((frangipani_big, 30, -20, 1), (frangipani_pink, -60, 0, 1), (frangipani_young, 130, 4, 1)), 'beach_sand'),
    ('Date Palm', [('Date Palm', date_palm), ('Young Date Palm', date_young), ('Tall Date Palm', date_tall), ('Leaning Date Palm', date_lean)], lambda: group((date_tall, 20, -22, 1), (date_palm, -60, 0, 1), (date_young, 120, 4, 1)), 'desert_sand'),
  ],
  'c': [
    ('Snow Pine', [('Snow Pine', snow_pine), ('Small Snow Pine', snow_pine_small), ('Tall Snow Pine', snow_pine_tall), ('Wide Snow Pine', snow_pine_wide)], lambda: group((snow_pine_tall, 10, -22, 1), (snow_pine, -60, 0, 1), (snow_pine_small, 100, 4, 1)), 'snow'),
    ('Moss-Hung Marsh Tree', [('Moss-Hung Marsh Tree', marsh_moss), ('Small Marsh Tree', marsh_small), ('Big Marsh Tree', marsh_big), ('Leaning Marsh Tree', marsh_lean)], lambda: group((marsh_big, 40, -20, 0.9), (marsh_small, -60, 0, 1), (marsh_moss, 150, 4, 0.85)), 'marsh'),
    ('Drowned Grove Tree', [('Drowned Grove Tree', drowned), ('Small Drowned Tree', drowned_small), ('Big Drowned Tree', drowned_big), ('Drowned Stump', drowned_stump)],
     lambda: group((lambda: drowned_big(False), 40, -16, 0.9), (lambda: drowned_small(False), -60, 2, 1), (lambda: drowned_stump(False), 150, 6, 1), under=BIG_POOL), 'marsh'),
  ],
}

if __name__ == '__main__':
    out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    defs = DEFS.replace('</defs>', DEFS2 + DEFS6 + '</defs>')
    for key, rows in TYPES.items():
        props, floors, wide = [], {}, []
        for tname, vs, grp, fl in rows:
            for n, f in vs: props.append([n, f()]); floors[n] = fl
            gn = f'{tname} Group'; props.append([gn, grp()]); floors[gn] = fl; wide.append(gn)
        (out / f'props6{key}.json').write_text(json.dumps({'defs': defs, 'props': props, 'floors': floors, 'wide': wide}), encoding='utf-8')
        print('ok set 6' + key, len(props))
