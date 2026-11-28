"""Four background proposals for Big Boys Vault (the owner, 28 Nov 2026): a quiet graphic identity on the white page.
Fine-line, collector-style geometry only: Poké Ball circles, card outlines, binder pockets, energy-like marks, badge
facets, rarity shapes. Navy, steel blue, muted violet, silver; 3-5% strength. Each proposal is one tall tile (wide for
computers, narrow for phones) that repeats down the page, its shapes at different sizes, places and croppings."""
import math, pathlib, random
OUT = pathlib.Path(__file__).parent
NAVY, STEEL, VIOLET, SILVER = '#14234a', '#3e6290', '#62558f', '#8a93a8'

def f(x): return f'{x:.1f}'.rstrip('0').rstrip('.')

def g(inner, rot=0, cx=0, cy=0, op=1.0):
    t = f' transform="rotate({f(rot)} {f(cx)} {f(cy)})"' if rot else ''
    return f'<g{t} opacity="{op}">{inner}</g>'

def ball(cx, cy, r, col, op, sw=2.0, rot=0, rings=True):
    """Poké Ball geometry: the circle, its band (broken at the button), the button's two rings, an outer orbit."""
    gap = r * 0.30
    s = [f'<circle cx="{f(cx)}" cy="{f(cy)}" r="{f(r)}"/>',
         f'<path d="M{f(cx-r)} {f(cy)}H{f(cx-gap)}M{f(cx+gap)} {f(cy)}H{f(cx+r)}"/>',
         f'<circle cx="{f(cx)}" cy="{f(cy)}" r="{f(gap)}"/>',
         f'<circle cx="{f(cx)}" cy="{f(cy)}" r="{f(gap*0.55)}"/>']
    if rings:
        s.append(f'<circle cx="{f(cx)}" cy="{f(cy)}" r="{f(r*1.12)}" stroke-dasharray="2 10"/>')
        s.append(f'<path d="M{f(cx-r)} {f(cy+r*0.06)}H{f(cx-gap)}" />')
    return g(f'<g fill="none" stroke="{col}" stroke-width="{f(sw)}" stroke-linecap="round">{"".join(s)}</g>', rot, cx, cy, op)

def ball_fill(cx, cy, r, col, op, rot=0):
    """A solid ball half (the top), as a soft tint."""
    gap = r * 0.30
    d = f'M{f(cx-r)} {f(cy)}A{f(r)} {f(r)} 0 0 1 {f(cx+r)} {f(cy)}H{f(cx+gap)}A{f(gap)} {f(gap)} 0 0 0 {f(cx-gap)} {f(cy)}Z'
    return g(f'<path d="{d}" fill="{col}"/>', rot, cx, cy, op)

def card(x, y, w, col, op, sw=1.6, rot=0, inner=True):
    """A trading card's outline: 63 x 88, rounded, with its frame, picture window and text lines."""
    h = w * 88 / 63; r = w * 0.05; cx, cy = x + w / 2, y + h / 2
    s = [f'<rect x="{f(x)}" y="{f(y)}" width="{f(w)}" height="{f(h)}" rx="{f(r)}"/>']
    if inner:
        m = w * 0.06
        s.append(f'<rect x="{f(x+m)}" y="{f(y+m)}" width="{f(w-2*m)}" height="{f(h-2*m)}" rx="{f(r*.6)}"/>')
        s.append(f'<rect x="{f(x+m*1.6)}" y="{f(y+h*0.13)}" width="{f(w-3.2*m)}" height="{f(h*0.38)}"/>')
        for k in range(3):
            yy = y + h * (0.62 + k * 0.08)
            s.append(f'<path d="M{f(x+m*1.6)} {f(yy)}H{f(x+w*(0.82 - k*0.18))}"/>')
    return g(f'<g fill="none" stroke="{col}" stroke-width="{f(sw)}" stroke-linecap="round">{"".join(s)}</g>', rot, cx, cy, op)

def card_fill(x, y, w, col, op, rot=0):
    h = w * 88 / 63
    return g(f'<rect x="{f(x)}" y="{f(y)}" width="{f(w)}" height="{f(h)}" rx="{f(w*.05)}" fill="{col}"/>', rot, x + w / 2, y + h / 2, op)

def binder(x, y, cell, cols, rows, col, op, sw=1.4, rot=0):
    """A binder page: pockets in a grid, each with its open top edge."""
    h = cell * 88 / 63; gap = cell * 0.08
    W = cols * cell + (cols + 1) * gap; H = rows * h + (rows + 1) * gap
    s = [f'<rect x="{f(x)}" y="{f(y)}" width="{f(W)}" height="{f(H)}" rx="{f(cell*.08)}"/>']
    for i in range(cols):
        for j in range(rows):
            px, py = x + gap + i * (cell + gap), y + gap + j * (h + gap)
            s.append(f'<rect x="{f(px)}" y="{f(py)}" width="{f(cell)}" height="{f(h)}" rx="{f(cell*.04)}"/>')
            s.append(f'<path d="M{f(px+cell*.12)} {f(py+h*.07)}H{f(px+cell*.88)}" stroke-dasharray="1 5"/>')
    # the binder's rings
    for k in range(3):
        ry = y + H * (0.2 + k * 0.3)
        s.append(f'<circle cx="{f(x-cell*.12)}" cy="{f(ry)}" r="{f(cell*.07)}"/>')
    return g(f'<g fill="none" stroke="{col}" stroke-width="{f(sw)}" stroke-linecap="round">{"".join(s)}</g>', rot, x + W / 2, y + H / 2, op)

def energy(cx, cy, r, kind, col, op, sw=1.6, fill=False):
    """Energy-like marks, our own geometry: a circle holding a flame, leaf, drop, bolt, eye, star, crescent or fist-block."""
    k = r * 0.58
    shapes = {
        'flame': f'M{f(cx)} {f(cy-k)}C{f(cx+k*.9)} {f(cy-k*.1)} {f(cx+k*.7)} {f(cy+k)} {f(cx)} {f(cy+k)}C{f(cx-k*.7)} {f(cy+k)} {f(cx-k*.9)} {f(cy+k*.1)} {f(cx)} {f(cy-k)}Z',
        'leaf': f'M{f(cx-k)} {f(cy+k)}C{f(cx-k)} {f(cy-k*.4)} {f(cx-k*.2)} {f(cy-k)} {f(cx+k)} {f(cy-k)}C{f(cx+k)} {f(cy+k*.2)} {f(cx+k*.2)} {f(cy+k)} {f(cx-k)} {f(cy+k)}ZM{f(cx-k)} {f(cy+k)}L{f(cx+k*.4)} {f(cy-k*.4)}',
        'drop': f'M{f(cx)} {f(cy-k)}L{f(cx+k*.62)} {f(cy+k*.15)}A{f(k*.66)} {f(k*.66)} 0 1 1 {f(cx-k*.62)} {f(cy+k*.15)}Z',
        'bolt': f'M{f(cx+k*.2)} {f(cy-k)}L{f(cx-k*.55)} {f(cy+k*.12)}H{f(cx)}L{f(cx-k*.2)} {f(cy+k)}L{f(cx+k*.55)} {f(cy-k*.12)}H{f(cx)}Z',
        'eye': f'M{f(cx-k)} {f(cy)}Q{f(cx)} {f(cy-k*1.1)} {f(cx+k)} {f(cy)}Q{f(cx)} {f(cy+k*1.1)} {f(cx-k)} {f(cy)}ZM{f(cx+k*.32)} {f(cy)}A{f(k*.32)} {f(k*.32)} 0 1 1 {f(cx-k*.32)} {f(cy)}A{f(k*.32)} {f(k*.32)} 0 1 1 {f(cx+k*.32)} {f(cy)}',
        'star': ' '.join(('M' if i == 0 else 'L') + f'{f(cx + (k if i % 2 == 0 else k*.42) * math.sin(i*math.pi/5))} {f(cy - (k if i % 2 == 0 else k*.42) * math.cos(i*math.pi/5))}' for i in range(10)) + 'Z',
        'moon': f'M{f(cx+k*.3)} {f(cy-k)}A{f(k)} {f(k)} 0 1 0 {f(cx+k*.3)} {f(cy+k)}A{f(k*.75)} {f(k*.75)} 0 1 1 {f(cx+k*.3)} {f(cy-k)}Z',
        'gear': ' '.join(('M' if i == 0 else 'L') + f'{f(cx + (k if i % 2 == 0 else k*.7) * math.cos(i*math.pi/6))} {f(cy + (k if i % 2 == 0 else k*.7) * math.sin(i*math.pi/6))}' for i in range(12)) + 'Z',
    }
    inner = f'<path d="{shapes[kind]}"/>'
    paint = f'fill="{col}" stroke="none"' if fill else f'fill="none" stroke="{col}" stroke-width="{f(sw)}" stroke-linejoin="round"'
    ring = f'<circle cx="{f(cx)}" cy="{f(cy)}" r="{f(r)}" fill="none" stroke="{col}" stroke-width="{f(sw)}"/>'
    return g(f'{ring}<g {paint}>{inner}</g>', 0, 0, 0, op)

def badge(cx, cy, r, sides, col, op, sw=1.5, rot=0):
    """A gym-badge-like gem: a polygon with facets to the centre and a smaller inner polygon."""
    pts = [(cx + r * math.cos(rot + i * 2 * math.pi / sides), cy + r * math.sin(rot + i * 2 * math.pi / sides)) for i in range(sides)]
    inn = [(cx + r * .5 * math.cos(rot + i * 2 * math.pi / sides), cy + r * .5 * math.sin(rot + i * 2 * math.pi / sides)) for i in range(sides)]
    poly = lambda p: 'M' + 'L'.join(f'{f(a)} {f(b)}' for a, b in p) + 'Z'
    facets = ''.join(f'M{f(a)} {f(b)}L{f(c)} {f(d)}' for (a, b), (c, d) in zip(pts, inn))
    return f'<g opacity="{op}" fill="none" stroke="{col}" stroke-width="{f(sw)}" stroke-linejoin="round"><path d="{poly(pts)}"/><path d="{poly(inn)}"/><path d="{facets}"/></g>'

def rarity(cx, cy, s, kind, col, op):
    """Rarity-like marks: a dot, a diamond, a star, filled."""
    if kind == 'dot': d = f'<circle cx="{f(cx)}" cy="{f(cy)}" r="{f(s*.5)}"/>'
    elif kind == 'diamond': d = f'<path d="M{f(cx)} {f(cy-s*.7)}L{f(cx+s*.5)} {f(cy)}L{f(cx)} {f(cy+s*.7)}L{f(cx-s*.5)} {f(cy)}Z"/>'
    else: d = '<path d="' + ' '.join(('M' if i == 0 else 'L') + f'{f(cx + (s*.7 if i % 2 == 0 else s*.3) * math.sin(i*math.pi/5))} {f(cy - (s*.7 if i % 2 == 0 else s*.3) * math.cos(i*math.pi/5))}' for i in range(10)) + 'Z"/>'
    return f'<g opacity="{op}" fill="{col}">{d}</g>'

def svg(w, h, body):
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">{"".join(body)}</svg>'

# ---------- A: Poké Ball Orbit — oversized ball geometry cropped at the edges, orbits, a few rarity marks ----------
def A(w, h, wide):
    s = 1 if wide else .62
    b = [ball(w*0.98, h*0.06, 520*s, NAVY, .05, 2.4*s),
         ball_fill(w*0.98, h*0.06, 520*s, STEEL, .025),
         ball(w*0.02, h*0.36, 380*s, STEEL, .05, 2*s, rot=-18),
         ball(w*0.88, h*0.62, 260*s, VIOLET, .045, 1.8*s, rot=24),
         ball(w*0.06, h*0.86, 460*s, NAVY, .045, 2.2*s, rot=8),
         ball_fill(w*0.06, h*0.86, 460*s, VIOLET, .02, rot=8)]
    for (x, y, k, c) in [(.18, .12, 'star', VIOLET), (.82, .30, 'diamond', STEEL), (.12, .55, 'dot', SILVER), (.9, .45, 'star', NAVY), (.7, .9, 'diamond', VIOLET), (.3, .7, 'star', SILVER)]:
        b.append(rarity(w*x, h*y, 24*s, k, c, .07))
    b.append(badge(w*0.93, h*0.82, 84*s, 8, SILVER, .09, 1.6, .39))
    b.append(badge(w*0.07, h*0.18, 66*s, 6, STEEL, .055, 1.6))
    return svg(w, h, b)

# ---------- B: Binder Pockets — binder pages and fanned card outlines, a few energy marks ----------
def B(w, h, wide):
    s = 1 if wide else .6
    b = [binder(w*0.80, h*0.03, 120*s, 3, 3, NAVY, .045, 1.6, rot=8),
         binder(-w*0.06, h*0.40, 110*s, 3, 3, STEEL, .045, 1.5, rot=-6),
         binder(w*0.74, h*0.74, 95*s, 3, 2, VIOLET, .045, 1.4, rot=-10)]
    for i, (rot, col) in enumerate([(-14, NAVY), (-2, STEEL), (11, VIOLET)]):
        b.append(card(w*0.02 + i*14*s, h*0.10 + i*8*s, 210*s, col, .05, 1.6, rot=rot))
    b.append(card_fill(w*0.04, h*0.11, 210*s, STEEL, .02, rot=-2))
    for i, (rot, col) in enumerate([(-8, STEEL), (6, NAVY)]):
        b.append(card(w*0.84 + i*20*s, h*0.47 + i*10*s, 170*s, col, .05, 1.5, rot=rot))
    b.append(card(w*0.06, h*0.82, 240*s, NAVY, .045, 1.6, rot=12))
    for (x, y, k, c) in [(.25, .3, 'flame', STEEL), (.9, .33, 'drop', VIOLET), (.2, .68, 'leaf', NAVY), (.6, .96, 'bolt', STEEL)]:
        b.append(energy(w*x, h*y, 64*s, k, c, .055, 1.8))
    return svg(w, h, b)

# ---------- C: Energy Constellation — energy-like marks joined by fine lines, rarity stars between, one big ball arc ----------
def C(w, h, wide):
    s = 1 if wide else .62
    rnd = random.Random(7)
    kinds = ['flame', 'leaf', 'drop', 'bolt', 'eye', 'gear', 'moon', 'star']
    nodes = []
    for side in (0, 1):
        for j in range(5 if wide else 4):
            x = (rnd.uniform(.02, .16) if side == 0 else rnd.uniform(.84, .98)) * w
            y = (j + rnd.uniform(.1, .9)) / (5 if wide else 4) * h
            nodes.append((x, y))
    b = [ball(w*1.02, h*0.5, 640*s, NAVY, .04, 2*s, rings=True), ball(-w*0.05, h*0.05, 300*s, STEEL, .04, 1.8*s)]
    lines = []
    for side in (0, 1):
        pts = [n for n in nodes if (n[0] < w/2) == (side == 0)]
        for a, c in zip(pts, pts[1:]):
            lines.append(f'M{f(a[0])} {f(a[1])}L{f(c[0])} {f(c[1])}')
    b.append(f'<path d="{"".join(lines)}" fill="none" stroke="{SILVER}" stroke-width="1.2" stroke-dasharray="2 8" opacity=".14"/>')
    cols = [NAVY, STEEL, VIOLET]
    for i, (x, y) in enumerate(nodes):
        b.append(energy(x, y, (52 + (i % 3) * 18) * s, kinds[i % len(kinds)], cols[i % 3], .06, 1.5))
    for i in range(14):
        x = rnd.choice([rnd.uniform(.0, .2), rnd.uniform(.8, 1.0)]) * w
        b.append(rarity(x, rnd.uniform(0, 1) * h, rnd.choice([12, 16, 22]) * s, rnd.choice(['dot', 'diamond', 'star']), rnd.choice([SILVER, VIOLET, STEEL]), .09))
    return svg(w, h, b)

# ---------- D: Collector's Blueprint — everything at once, as a fine technical drawing: ball arcs, card + pocket, badges, rarity, measure ticks ----------
def D(w, h, wide):
    s = 1 if wide else .6
    b = [ball(w*0.97, h*0.10, 430*s, NAVY, .045, 1.6*s, rot=-12),
         card(w*0.02, h*0.06, 230*s, STEEL, .05, 1.4, rot=-9),
         card(w*0.06, h*0.07, 230*s, VIOLET, .035, 1.2, rot=4, inner=False),
         binder(w*0.78, h*0.40, 85*s, 3, 3, STEEL, .04, 1.2, rot=0),
         ball(w*0.0, h*0.55, 300*s, VIOLET, .045, 1.4*s, rot=30),
         card(w*0.83, h*0.74, 190*s, NAVY, .045, 1.4, rot=10),
         ball(w*0.12, h*0.92, 220*s, STEEL, .045, 1.4*s, rot=-20)]
    for (x, y, r, n, c) in [(.9, .30, 40, 8, SILVER), (.1, .36, 32, 6, STEEL), (.92, .62, 28, 5, VIOLET), (.2, .76, 44, 8, NAVY)]:
        b.append(badge(w*x, h*y, r*1.8*s, n, c, .06 if c != SILVER else .09, 1.5, .2))
    for (x, y, k) in [(.06, .27, 'flame'), (.95, .5, 'bolt'), (.05, .66, 'drop'), (.88, .92, 'leaf')]:
        b.append(energy(w*x, h*y, 50*s, k, STEEL, .055, 1.6))
    # measure ticks along the edges, like a grading ruler
    ticks = ''.join(f'M{f(w*0.005)} {f(h*y/100)}H{f(w*0.005 + (14 if y % 5 == 0 else 7))}' for y in range(0, 100))
    ticks += ''.join(f'M{f(w*0.995)} {f(h*y/100)}H{f(w*0.995 - (14 if y % 5 == 0 else 7))}' for y in range(0, 100))
    b.append(f'<path d="{ticks}" stroke="{SILVER}" stroke-width="1" opacity=".18"/>')
    for (x, y, k, c) in [(.16, .2, 'star', VIOLET), (.86, .2, 'diamond', STEEL), (.14, .5, 'dot', SILVER), (.85, .85, 'star', NAVY)]:
        b.append(rarity(w*x, h*y, 22*s, k, c, .07))
    return svg(w, h, b)

if __name__ == '__main__':
  for name, fn in [('a', A), ('b', B), ('c', C), ('d', D)]:
    (OUT / f'bg-{name}-wide.svg').write_text(fn(1600, 2600, True), encoding='utf-8')
    (OUT / f'bg-{name}-narrow.svg').write_text(fn(800, 1800, False), encoding='utf-8')
  print('ok')
