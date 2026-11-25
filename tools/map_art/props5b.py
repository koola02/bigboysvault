# Set 5b (the owner, 25 Nov 2026: "For the dead trees and cactus - add more variation - like small, bigger, more branches etc").
# The approved Saguaro Cactus, Agave and Dead Tree from set 2 stay as they are; these are extra shapes, so a desert or a
# wasteland never shows the same plant twice in a row. The dead trees grow from a seeded branching rule, so each one is
# its own shape but redraws the same every time.
import json, sys, pathlib, math, random
from props import DEFS, shadow, L
from props2 import DEFS2

RIB = '#2a4a22'

# ---- cactuses
def trunk(w, h):
    ribs = ''.join(f'<path d="M{x} -3 L{x} {-h + w * 0.7}" stroke="{RIB}" stroke-width="1" opacity=".6"/>' for x in (-w * 0.5, 0, w * 0.5))
    return f'<path d="M{-w} 0 L{-w} {-h + w} A{w} {w} 0 0 1 {w} {-h + w} L{w} 0 Z" fill="url(#cactus)" {L}/>' + ribs

def arm(side, w, a, d, u, t):
    # one arm: out from the trunk at height a, a rounded elbow, then up by u; side 1 = right, -1 = left
    g = (f'<path d="M{w - 2} {-a} L{w + d - t} {-a} C{w + d} {-a} {w + d} {-a} {w + d} {-a - t} L{w + d} {-a - u} '
         f'A{t / 2} {t / 2} 0 0 0 {w + d - t} {-a - u} L{w + d - t} {-a - t} L{w - 2} {-a - t} Z" fill="url(#cactus)" {L}/>'
         f'<path d="M{w + d - t / 2} {-a - t} L{w + d - t / 2} {-a - u + 2}" stroke="{RIB}" stroke-width="1" opacity=".6"/>')
    return g if side > 0 else f'<g transform="scale(-1 1)">{g}</g>'

def bloom(x, y, c='#f4f0e8'):
    return ''.join(f'<circle cx="{x + dx}" cy="{y + dy}" r="3.4" fill="{c}" stroke="#8a6a4a" stroke-width=".5"/>' for dx, dy in ((-4, 0), (4, 0), (0, -4))) + f'<circle cx="{x}" cy="{y - 1}" r="2" fill="#f2c12e"/>'

def saguaro(h, w, arms, flowers=False):
    g = shadow(40 + w * 3 + max([d for _, _, d, _ in arms] or [0]) * 1.5)
    g += ''.join(arm(s, w, a, d, u, w * 1.3) for s, a, d, u in arms)
    g += trunk(w, h)
    if flowers:
        g += bloom(0, -h + 2) + ''.join(bloom(s * (w + d - w * 0.65), -a - u + 2) for s, a, d, u in arms[:2])
    return g

def young_saguaro(): return saguaro(64, 9, [])
def saguaro_one_arm(): return saguaro(130, 11, [(1, 60, 18, 46)])
def saguaro_giant(): return saguaro(232, 15, [(-1, 90, 26, 70), (1, 110, 24, 76), (-1, 150, 18, 50), (1, 168, 16, 40)], flowers=True)
def saguaro_crooked(): return saguaro(170, 13, [(-1, 70, 30, 40), (1, 96, 20, 90), (1, 140, 14, 24)])

def barrel():
    ribs = ''.join(f'<path d="M{x * 0.3} -2 Q{x} -24 {x * 0.4} -46" fill="none" stroke="{RIB}" stroke-width="1.2" opacity=".7"/>' for x in (-26, -14, 0, 14, 26))
    spines = ''.join(f'<path d="M{x} {y} l-3 -4 M{x} {y} l3 -4" stroke="#f2e6b8" stroke-width=".8"/>' for x, y in ((-16, -14), (0, -20), (14, -12), (-8, -32), (10, -34), (-22, -28), (22, -26)))
    flw = ''.join(f'<ellipse cx="{x}" cy="-48" rx="4" ry="6" fill="#f2c12e" stroke="#a8761a" stroke-width=".5" transform="rotate({x * 2} {x} -48)"/>' for x in (-8, 0, 8))
    return shadow(70, 22) + f'<path d="M-30 0 C-36 -20 -24 -48 0 -48 C24 -48 36 -20 30 0 Z" fill="url(#cactus)" {L}/>' + ribs + spines + flw

def prickly_pear():
    pads = ((0, -22, 0, 20, 24), (-20, -54, -22, 15, 20), (18, -58, 18, 16, 21), (-28, -88, -8, 12, 16), (6, -94, 10, 13, 17), (30, -90, 30, 10, 14))
    g = shadow(100, 26)
    for x, y, r, rx, ry in pads:
        g += f'<ellipse cx="{x}" cy="{y}" rx="{rx}" ry="{ry}" fill="url(#cactus)" transform="rotate({r} {x} {y})" {L}/>'
        g += ''.join(f'<circle cx="{x + dx * rx}" cy="{y + dy * ry}" r="1.1" fill="#f2e6b8"/>' for dx, dy in ((-.4, -.3), (.3, -.4), (0, .2), (-.3, .5), (.4, .3)))
    return g + ''.join(f'<ellipse cx="{x}" cy="{y}" rx="4" ry="5" fill="#c2306a" stroke="#6a1838" stroke-width=".6"/>' for x, y in ((-30, -104), (2, -111), (36, -104), (12, -112)))

def cluster():
    g = shadow(110, 26)
    for x, h, w in ((-30, 46, 8), (24, 58, 9), (-6, 84, 10), (40, 30, 7), (-46, 26, 6)):
        g += f'<g transform="translate({x} 0)">{trunk(w, h)}</g>'
    return g + bloom(-6, -82, '#f6a8c8')

def cholla():
    rng = random.Random(7); g = shadow(90, 24); pts = [(0, 0)]
    def seg(i, ang, ln):
        x, y = pts[i]; ex, ey = x + ln * math.sin(math.radians(ang)), y - ln * math.cos(math.radians(ang)); pts.append((ex, ey))
        return (f'<path d="M{x:.1f} {y:.1f} L{ex:.1f} {ey:.1f}" stroke="#4f7a34" stroke-width="11" stroke-linecap="round"/>'
                f'<path d="M{x:.1f} {y:.1f} L{ex:.1f} {ey:.1f}" stroke="#86b862" stroke-width="3.4" stroke-linecap="round" opacity=".6"/>')
    for i, ang, ln in ((0, 0, 40), (1, -38, 24), (1, 34, 26), (1, 4, 22), (2, -64, 18), (2, -10, 20), (3, 10, 18), (3, 62, 16), (4, -4, 16)):
        g += seg(i, ang, ln)
    return g + ''.join(f'<circle cx="{rng.uniform(-40, 40):.1f}" cy="{rng.uniform(-96, -6):.1f}" r=".9" fill="#f8f0d0"/>' for _ in range(70))

# ---- dead trees: tapered limbs from a seeded branching rule
def limb(x, y, ang, ln, w0, w1, bend):
    a1, a2 = math.radians(ang), math.radians(ang + bend)
    mx, my = x + math.sin(a1) * ln / 2, y - math.cos(a1) * ln / 2
    ex, ey = mx + math.sin(a2) * ln / 2, my - math.cos(a2) * ln / 2
    def side(px, py, a, w, s): return px + math.cos(a) * w / 2 * s, py + math.sin(a) * w / 2 * s
    wm = (w0 + w1) / 2
    p = [side(x, y, a1, w0, -1), side(mx, my, (a1 + a2) / 2, wm, -1), side(ex, ey, a2, w1, -1), side(ex, ey, a2, w1, 1), side(mx, my, (a1 + a2) / 2, wm, 1), side(x, y, a1, w0, 1)]
    d = 'M' + ' L'.join(f'{px:.1f} {py:.1f}' for px, py in p) + ' Z'
    return f'<path d="{d}" fill="url(#bark)" stroke="#1e140c" stroke-width="1.2" stroke-linejoin="round"/><circle cx="{ex:.1f}" cy="{ey:.1f}" r="{w1 / 2:.1f}" fill="#4a3424"/>', ex, ey, ang + bend

def grow(rng, x, y, ang, ln, w, depth, spread, out):
    w1 = max(1.4, w * 0.68)
    svg, ex, ey, a = limb(x, y, ang, ln, w, w1, rng.uniform(-14, 14))
    out.append((depth, svg))
    if depth == 0 or ln < 8: return
    n = rng.choice((2, 2, 3)) if depth > 1 else rng.choice((1, 2, 2))
    for i in range(n):
        da = (i - (n - 1) / 2) * spread + rng.uniform(-12, 12)
        grow(rng, ex, ey, a + da, ln * rng.uniform(0.62, 0.8), w1 * rng.uniform(0.75, 0.95), depth - 1, spread, out)

def dead(seed, trunk_len, width, depth, spread=34, lean=0, hollow=False, base='', after=''):
    rng = random.Random(seed); out = []
    grow(rng, 0, 0, lean, trunk_len, width, depth, spread, out)
    out.sort(key=lambda t: -t[0])
    roots = f'<path d="M{-width * 1.3} 0 C{-width * 0.6} -4 {-width * 0.5} -14 {-width * 0.5} -22 L{width * 0.5} -22 C{width * 0.5} -14 {width * 0.6} -4 {width * 1.3} 0 Z" fill="url(#bark)" stroke="#1e140c" stroke-width="1.2"/>'
    hole = f'<ellipse cx="2" cy="{-trunk_len * 0.45}" rx="{width * 0.22}" ry="{width * 0.38}" fill="#1a120c"/>' if hollow else ''
    grain = f'<path d="M-2 -6 C0 {-trunk_len * 0.3} -3 {-trunk_len * 0.6} 0 {-trunk_len * 0.9}" fill="none" stroke="#2a1c12" stroke-width="1" opacity=".6"/>'
    return shadow(60 + width * 3, 24) + base + ''.join(s for _, s in out) + roots + grain + hole + after

def dead_sapling(): return dead(3, 34, 7, 3, 40)
def dead_snag(): return dead(11, 120, 16, 2, 26)
def dead_leaning(): return dead(21, 70, 14, 4, 30, lean=12)
def dead_big(): return dead(5, 74, 26, 5, 28, hollow=True)
def dead_wide(): return dead(42, 50, 20, 5, 46)
def dead_twisted(): return dead(77, 70, 18, 5, 38, lean=8, hollow=True)

def dead_stump():
    return (shadow(80, 22) + '<path d="M-30 0 C-20 -4 -16 -10 -16 -16 L-15 -40 L15 -40 L16 -16 C16 -10 20 -4 30 0 Z" fill="url(#bark)" stroke="#1e140c" stroke-width="1.2"/>'
            '<path d="M14 -30 L30 -50 L33 -47 L16 -24 Z" fill="url(#bark)" stroke="#1e140c" stroke-width="1"/>'
            '<path d="M-8 -6 C-6 -18 -9 -28 -7 -38 M6 -4 C8 -16 5 -28 7 -38" fill="none" stroke="#2a1c12" stroke-width="1" opacity=".6"/>'
            '<ellipse cx="0" cy="-40" rx="15" ry="5" fill="#c8a478" stroke="#3a2a1e"/><ellipse cx="0" cy="-40" rx="8" ry="2.6" fill="none" stroke="#8a6a4a"/><ellipse cx="0" cy="-40" rx="3" ry="1" fill="none" stroke="#8a6a4a"/>')

def fallen_log():
    return (shadow(150, 22) + f'<path d="M-66 -2 L60 -6 L60 -30 L-66 -26 Z" fill="url(#bark)" stroke="#1e140c" stroke-width="1.2" {L}/>'
            '<ellipse cx="60" cy="-18" rx="7" ry="12" fill="#c8a478" stroke="#3a2a1e"/><ellipse cx="60" cy="-18" rx="3.4" ry="6" fill="none" stroke="#8a6a4a"/>'
            '<ellipse cx="-66" cy="-14" rx="6" ry="12" fill="#1a120c"/>'
            '<path d="M-20 -26 L-30 -56 L-26 -58 L-14 -28 M20 -28 L36 -52 L40 -50 L26 -28" fill="url(#bark)" stroke="#1e140c" stroke-width="1"/>'
            '<path d="M-50 -14 C-20 -16 10 -18 50 -20" fill="none" stroke="#2a1c12" stroke-width="1" opacity=".6"/>')

PROPS5B = [('Young Saguaro', young_saguaro), ('Saguaro One Arm', saguaro_one_arm), ('Crooked Saguaro', saguaro_crooked), ('Giant Saguaro In Bloom', saguaro_giant),
           ('Barrel Cactus', barrel), ('Prickly Pear', prickly_pear), ('Cactus Cluster', cluster), ('Cholla', cholla),
           ('Dead Sapling', dead_sapling), ('Dead Snag', dead_snag), ('Leaning Dead Tree', dead_leaning), ('Wide Dead Tree', dead_wide),
           ('Twisted Dead Tree', dead_twisted), ('Big Hollow Dead Tree', dead_big), ('Dead Stump', dead_stump), ('Fallen Log', fallen_log)]

FLOORS = {n: 'desert_sand' for n, _ in PROPS5B[:8]}
FLOORS.update({'Dead Sapling': 'dry_grass', 'Dead Snag': 'marsh', 'Leaning Dead Tree': 'desert_sand', 'Wide Dead Tree': 'dry_grass',
               'Twisted Dead Tree': 'volcanic_ash', 'Big Hollow Dead Tree': 'meadow', 'Dead Stump': 'snow', 'Fallen Log': 'soil'})

if __name__ == '__main__':
    out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    (out / 'props5b.json').write_text(json.dumps({'defs': DEFS.replace('</defs>', DEFS2 + '</defs>'), 'props': [[n, f()] for n, f in PROPS5B], 'floors': FLOORS}), encoding='utf-8')
    print('ok set 5b', len(PROPS5B))
