# The garden plots of Sunspire City (Region 7) and the Celestial Highlands (Region 8), redrawn in the approved style
# (they were flat flower specks and a tree of pink circles). A raised bed the size of its footprint (64 px a square),
# real flowers, two clipped shrubs, one tree from the approved set. Three tree sizes are shown for the owner to choose.
#   python garden.py <work dir>   (then SET=garden COLS=3 node props_sheet2.mjs <work dir> <floors dir> <out.png>)
import sys, json, pathlib, random, math
from props import DEFS, shadow
from props2 import DEFS2
import props6 as P6

STYLE = {
    'desert': dict(edge='#d8b478', lip='#ead0a0', line='#a8844a', soil='#5a3a22', flowers=['#f28a1e', '#f6c52e', '#d8287a', '#fff4e0', '#e8503a'], tree=P6.frangipani),
    # release 40: the city's slim pavement beds (the owner: "flat bed plants on side of the roads"), a concrete kerb
    'city': dict(edge='#c4c8ce', lip='#e8ebee', line='#98a0a8', soil='#3e3228', flowers=['#ff6a8a', '#ffd24a', '#ffffff', '#9ac8ff', '#ff9a4a'], tree=P6.frangipani),
    'sky': dict(edge='#f2efe6', lip='#ffffff', line='#c8c2b4', soil='#4a3a2e', flowers=['#f8b4cc', '#c8a8f0', '#ffffff', '#a8d4f8', '#ffd0e0'], tree=P6.sakura),
}

def flower(x, y, col, r, rng):
    s = ''.join(f'<ellipse cx="{x + math.cos(a) * r * 0.9:.1f}" cy="{y + math.sin(a) * r * 0.6:.1f}" rx="{r * 0.7:.1f}" ry="{r * 0.5:.1f}" fill="{col}" stroke="#00000022" stroke-width=".6"/>'
                for a in [k * math.tau / 5 + rng.uniform(0, 1) for k in range(5)])
    return s + f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r * 0.35:.1f}" fill="#f6d24a"/>'

def plant(x, y, cols, rng):
    s = ''.join(f'<path d="M{x:.1f} {y:.1f} q{rng.uniform(-8, 8):.1f} -8 {rng.uniform(-12, 12):.1f} -{rng.uniform(8, 14):.1f}" stroke="#3f7a34" stroke-width="3" fill="none" stroke-linecap="round"/>' for _ in range(4))
    s += ''.join(f'<ellipse cx="{x + rng.uniform(-9, 9):.1f}" cy="{y - rng.uniform(2, 8):.1f}" rx="5" ry="2.6" fill="{rng.choice(["#4f8a3a", "#5f9a44", "#3f7034"])}" transform="rotate({rng.uniform(-40, 40):.0f} {x:.1f} {y:.1f})"/>' for _ in range(5))
    col = rng.choice(cols)
    for _ in range(rng.randint(2, 4)): s += flower(x + rng.uniform(-9, 9), y - rng.uniform(9, 17), col, rng.uniform(3.2, 4.6), rng)
    return s

def shrub(x, y, rng):
    pts = P6.blob(rng, x, y - 16, 20, 15, 5, 9, 13)
    return f'<ellipse cx="{x}" cy="{y}" rx="22" ry="6" fill="#00000033"/>' + P6.crown(rng, pts, P6.GREEN)

def garden(wt=4, dt=2, style='desert', tree=0.75, seed=1):
    st, rng = STYLE[style], random.Random(seed)
    W, D, lip = wt * 64, dt * 64, 22
    x0, x1, yb = -W / 2 + 4, W / 2 - 4, -D + 10
    s = shadow(W + 10, 26, 0.25)
    # the bed: its back rim, its soil, its front wall of cut stone
    s += f'<rect x="{x0}" y="{yb}" width="{x1 - x0}" height="{D - 10}" rx="6" fill="{st["edge"]}"/>'
    s += f'<rect x="{x0 + 7}" y="{yb + 6}" width="{x1 - x0 - 14}" height="{D - 10 - lip - 8}" rx="4" fill="{st["soil"]}"/>'
    s += ''.join(f'<circle cx="{rng.uniform(x0 + 10, x1 - 10):.1f}" cy="{rng.uniform(yb + 9, -lip - 4):.1f}" r="{rng.uniform(1, 2.2):.1f}" fill="#00000030"/>' for _ in range(40))
    back = [(x, y) for y in (yb + 26, yb + 50) for x in range(int(x0) + 22, int(x1) - 14, 24)]
    front = [(x, y) for y in (-lip - 6,) for x in range(int(x0) + 34, int(x1) - 20, 24)]
    rng.shuffle(back)
    tx = x0 + (x1 - x0) * 0.36
    for x, y in sorted(back, key=lambda p: p[1]):
        if abs(x - tx) < 26 and y < yb + 40: continue
        s += plant(x + rng.uniform(-4, 4), y, st['flowers'], rng)
    s += f'<g transform="translate({tx:.1f} {yb + 30}) scale({tree})">{st["tree"]()}</g>'
    s += shrub(x0 + 22, -lip - 2, rng) + shrub(x1 - 22, -lip - 2, rng)
    for x, y in front: s += plant(x + rng.uniform(-4, 4), y, st['flowers'], rng)
    s += f'<rect x="{x0}" y="{-lip}" width="{x1 - x0}" height="{lip}" fill="{st["edge"]}" stroke="{st["line"]}" stroke-width="1.2"/>'
    s += ''.join(f'<path d="M{x} {-lip} L{x} 0" stroke="{st["line"]}" stroke-width="1.2"/>' for x in range(int(x0) + 30, int(x1), 34))
    s += f'<path d="M{x0} {-lip / 2} L{x1} {-lip / 2}" stroke="{st["line"]}" stroke-width=".9" opacity=".7"/><rect x="{x0 - 2}" y="{-lip - 4}" width="{x1 - x0 + 4}" height="6" rx="2" fill="{st["lip"]}" stroke="{st["line"]}" stroke-width=".8"/>'
    return s

SIZES = [('Small Tree', 0.55), ('Medium Tree', 0.75), ('Large Tree', 1.0)]
SHEET = [(f'{place} Garden · {name}', (lambda st=st, k=k: garden(4, 2, st, k, 7)), floor) for place, st, floor in (('Sunspire', 'desert', 'flagstone'), ('Skyreach', 'sky', 'meadow')) for name, k in SIZES]

if __name__ == '__main__':
    out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    (out / 'garden.json').write_text(json.dumps({'defs': DEFS.replace('</defs>', DEFS2 + P6.DEFS6 + '</defs>'), 'props': [[n, f()] for n, f, _ in SHEET],
                                                 'floors': {n: fl for n, _, fl in SHEET}, 'wide': [n for n, _, _ in SHEET]}), encoding='utf-8')
    print('ok garden', len(SHEET))
