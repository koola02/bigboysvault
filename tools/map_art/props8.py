# Set 11, sheet i: Region 3's corals, seen from above through clear shallow water (64 px a map square, the foot at 0,0):
# brain coral, staghorn, a sea fan, tube corals, table coral, an anemone with small fish, a giant clam, sea urchins and a
# bed of sea grass; and a coral garden of them together. Shown on the new reef water.
import json, sys, pathlib, math, random
from props import DEFS, shadow
from buildings import sh, uid
from buildings25 import cyl

def under(s):   # a little of the water's blue and its moving light over a coral
    return f'<g>{s}</g>'

def soft_shadow(w, h=None):
    return f'<ellipse cx="6" cy="4" rx="{w / 2}" ry="{(h or w * 0.3) / 2}" fill="#0a3a5a" opacity=".25"/>'

def brain(r=46, col='#d8a070', seed=1):
    g = uid('br'); rng = random.Random(seed)
    s = soft_shadow(r * 2.2) + f'<radialGradient id="{g}" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="{sh(col, 1.3)}"/><stop offset=".6" stop-color="{col}"/><stop offset="1" stop-color="{sh(col, 0.55)}"/></radialGradient>'
    s += f'<ellipse cx="0" cy="{-r * 0.55}" rx="{r}" ry="{r * 0.72}" fill="url(#{g})" stroke="{sh(col, 0.5)}" stroke-width="1.5"/>'
    for k in range(9):   # the winding grooves
        y = -r * 0.55 + (k - 4) * r * 0.15; w = r * math.sqrt(max(0.05, 1 - ((k - 4) / 4.6) ** 2)) * 0.9
        d = f'M{-w:.0f} {y:.0f} ' + ' '.join(f'Q{-w + (j + 0.5) * w / 3:.0f} {y + (6 if j % 2 else -6) * (0.6 + rng.random() * 0.6):.0f} {-w + (j + 1) * w / 3:.0f} {y:.0f}' for j in range(6))
        s += f'<path d="{d}" fill="none" stroke="{sh(col, 0.62)}" stroke-width="2"/>'
    return s

def staghorn(col='#c89060', seed=2, n=7, size=1.0):
    rng = random.Random(seed); s = soft_shadow(110 * size)
    def branch(x, y, a, ln, w, depth):
        nonlocal s
        ex, ey = x + math.sin(math.radians(a)) * ln, y - math.cos(math.radians(a)) * ln
        s += f'<path d="M{x:.1f} {y:.1f} L{ex:.1f} {ey:.1f}" stroke="{sh(col, 0.75 + depth * 0.08)}" stroke-width="{w:.1f}" stroke-linecap="round"/>'
        if depth == 0: s += f'<circle cx="{ex:.1f}" cy="{ey:.1f}" r="{w * 0.55:.1f}" fill="{sh(col, 1.35)}"/>'; return
        for da in (-28, 26):
            branch(ex, ey, a + da + rng.uniform(-10, 10), ln * rng.uniform(0.6, 0.8), w * 0.72, depth - 1)
    for k in range(n): branch(rng.uniform(-14, 14) * size, 0, -60 + k * 120 / (n - 1) + rng.uniform(-8, 8), 34 * size, 9 * size, 3)
    return s

def fan(col='#9a4ab8', size=1.0):
    s = soft_shadow(100 * size)
    s += f'<path d="M0 0 L-4 -20 C-60 -40 -70 -120 -20 -150 C20 -170 70 -130 60 -70 C56 -40 20 -24 4 -20 Z" fill="{col}" opacity=".9" stroke="{sh(col, 0.55)}" stroke-width="2" transform="scale({size})"/>'
    s += ''.join(f'<path d="M0 -20 Q{-20 + k * 10} {-80} {-56 + k * 16} {-130 + abs(k - 4) * 6}" stroke="{sh(col, 0.6)}" stroke-width="1.6" fill="none" transform="scale({size})"/>' for k in range(9))
    s += ''.join(f'<path d="M{-50 + k * 3} {-30 - k * 12} L{50 - k * 2} {-30 - k * 12}" stroke="{sh(col, 1.25)}" stroke-width=".9" opacity=".7" transform="scale({size})"/>' for k in range(9))
    return s

def tubes(col='#e8823a', seed=3):
    rng = random.Random(seed); s = soft_shadow(100)
    for x, h, r in sorted([(rng.uniform(-36, 36), rng.uniform(26, 66), rng.uniform(7, 11)) for _ in range(9)], key=lambda t: -t[1] + t[0] * 0):
        s += cyl(x, rng.uniform(-6, 4), r, h, col, top=False) + f'<ellipse cx="{x:.1f}" cy="{-h:.1f}" rx="{r:.1f}" ry="{r * 0.4:.1f}" fill="{sh(col, 1.3)}"/><ellipse cx="{x:.1f}" cy="{-h:.1f}" rx="{r * 0.6:.1f}" ry="{r * 0.24:.1f}" fill="#4a1a0a"/>'
    return s

def table(col='#8ab070'):
    g = uid('tb')
    s = soft_shadow(150, 40) + f'<rect x="-8" y="-40" width="16" height="40" fill="{sh(col, 0.7)}"/>'
    s += f'<radialGradient id="{g}" cx=".4" cy=".35"><stop offset="0" stop-color="{sh(col, 1.3)}"/><stop offset="1" stop-color="{sh(col, 0.75)}"/></radialGradient><ellipse cx="0" cy="-48" rx="74" ry="26" fill="url(#{g})" stroke="{sh(col, 0.5)}" stroke-width="2"/>'
    s += ''.join(f'<circle cx="{74 * 0.85 * math.cos(a):.0f}" cy="{-48 + 26 * 0.85 * math.sin(a):.0f}" r="2" fill="{sh(col, 1.4)}"/>' for a in [k * math.pi / 14 for k in range(28)])
    s += ''.join(f'<path d="M0 -48 L{70 * math.cos(a):.0f} {-48 + 24 * math.sin(a):.0f}" stroke="{sh(col, 0.85)}" stroke-width="1"/>' for a in [k * math.pi / 8 for k in range(16)])
    return s

def anemone(col='#e870a0', seed=4):
    rng = random.Random(seed); s = soft_shadow(90)
    s += f'<ellipse cx="0" cy="-10" rx="26" ry="12" fill="{sh(col, 0.6)}"/>'
    for k in range(34):
        a = rng.uniform(0, 2 * math.pi); r0 = rng.uniform(4, 20); ln = rng.uniform(18, 34)
        x0, y0 = r0 * math.cos(a), -12 + r0 * 0.45 * math.sin(a)
        s += f'<path d="M{x0:.1f} {y0:.1f} q{rng.uniform(-8, 8):.1f} {-ln / 2:.1f} {math.cos(a) * 10 + rng.uniform(-6, 6):.1f} {-ln:.1f}" stroke="{col}" stroke-width="4.5" stroke-linecap="round" fill="none"/><circle cx="{x0 + math.cos(a) * 10:.1f}" cy="{y0 - ln:.1f}" r="2.6" fill="{sh(col, 1.4)}"/>'
    for x, y, f in ((-46, -60, 1), (40, -76, -1)):   # two small striped fish nearby
        s += f'<g transform="translate({x} {y}) scale({f} 1)"><ellipse cx="0" cy="0" rx="13" ry="7" fill="#f28a2a" stroke="#3a1a0a"/><path d="M-4 -6 L-4 6 M5 -5 L5 5" stroke="#ffffff" stroke-width="3"/><path d="M12 0 L20 -6 L20 6 Z" fill="#f28a2a" stroke="#3a1a0a"/><circle cx="-7" cy="-1" r="1.6" fill="#1a1a1a"/></g>'
    return s

def clam():
    s = soft_shadow(110, 36)
    s += '<path d="M-52 -6 Q-56 -40 0 -46 Q56 -40 52 -6 Q0 6 -52 -6 Z" fill="#c8c0b0" stroke="#7a7060" stroke-width="2"/>'
    s += ''.join(f'<path d="M{-50 + k * 10} -8 Q{-44 + k * 10} -30 {-46 + k * 10.5} -42" stroke="#9a9080" stroke-width="1.5" fill="none"/>' for k in range(11))
    s += '<path d="M-44 -14 Q0 -36 44 -14 Q0 -2 -44 -14 Z" fill="#3a7ad8"/><path d="M-36 -16 Q0 -30 36 -16" stroke="#7ad8f0" stroke-width="3" fill="none"/>' + ''.join(f'<circle cx="{x}" cy="-18" r="2" fill="#a8f0ff"/>' for x in range(-30, 34, 10))
    return s

def urchins():
    s = ''
    for x, y, r in ((-24, 0, 12), (18, 6, 10), (0, -14, 8)):
        s += f'<ellipse cx="{x + 4}" cy="{y + 3}" rx="{r + 6}" ry="{r * 0.5}" fill="#0a3a5a" opacity=".2"/><circle cx="{x}" cy="{y - r}" r="{r}" fill="#2a1a3a"/>' + ''.join(f'<path d="M{x} {y - r} L{x + (r + 10) * math.cos(a):.1f} {y - r + (r + 10) * math.sin(a):.1f}" stroke="#4a2a5a" stroke-width="1.6"/>' for a in [k * math.pi / 9 for k in range(18)])
    return s

def seagrass(seed=5):
    rng = random.Random(seed); s = ''
    for _ in range(9):
        x0 = rng.uniform(-60, 60); y0 = rng.uniform(-10, 10)
        for k in range(7):
            ln = rng.uniform(30, 60); sw = rng.uniform(-14, 14)
            s += f'<path d="M{x0:.0f} {y0:.0f} q{sw / 2:.0f} {-ln / 2:.0f} {sw:.0f} {-ln:.0f}" stroke="{rng.choice(["#2f8a4a", "#3fa05a", "#4fb06a"])}" stroke-width="3.4" fill="none" stroke-linecap="round"/>'
    return s

def garden():
    parts = [(brain(40, '#d8a070', 1), -170, -20), (staghorn('#c89060', 2, size=0.9), -60, -30), (tubes('#e8823a', 3), 140, -16),
             (anemone('#e870a0', 4), -110, 30), (brain(34, '#d89aa8', 13), 20, 34), (brain(30, '#c8b06a', 7), 130, 40), (urchins(), 190, 46), (seagrass(9), -190, 50), (staghorn('#e8a0b8', 11, 6, 0.7), 80, 60)]
    return ''.join(f'<g transform="translate({x} {y - 66})">{s}</g>' for s, x, y in sorted(parts, key=lambda t: t[2]))

ITEMS = [('Brain Coral', lambda: brain()), ('Staghorn Coral', lambda: staghorn()), ('Tube Coral', lambda: tubes()),
         ('Anemone And Fish', lambda: anemone()), ('Giant Clam', clam), ('Sea Urchins', urchins), ('Sea Grass', lambda: seagrass()),
         ('Pink Staghorn', lambda: staghorn('#e8a0b8', 11)), ('Coral Garden', garden)]

if __name__ == '__main__':
    out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    props = [[n, f()] for n, f in ITEMS]
    (out / 'props8.json').write_text(json.dumps({'defs': DEFS, 'props': props, 'floors': {n: 'reef_water' for n, _ in ITEMS}, 'wide': ['Coral Garden']}), encoding='utf-8')
    print('ok corals', len(props))
