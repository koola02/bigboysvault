# Set 10, houses and buildings (the owner, 25 Nov 2026: "Approved next"). Every building keeps the footprint it has on
# the map today (so no town is laid out again), drawn at true scale in the map's three-quarter view: the front wall,
# and the roof seen from above. A storey is about 3 m (150 px at 64 px a square), a door 2.1 m; so buildings rise above
# their footprint the way trees do, and the trainer can walk behind them. Light from the upper left, as everywhere.
# The Japanese houses and stalls of Pinewood, its shrine and all of Hoshiyuki Village are left as they are; the Poké
# Centers are the next set. This file holds the drawing rules and sheet 10a (Regions 1 to 3: houses, shops, the lab,
# the training centre, the lighthouse and the clock tower).
#   python buildings.py <out dir>      writes buildings_a.json for buildings_sheet.mjs
import json, sys, pathlib, math, random

T = 64                      # one map square
WT = None                   # set by export_buildings.py: draw for this many squares (the footprint's own width), release 38d
DOOR_AT = None              # set by export_buildings.py: a function of the width giving where the door stands
ST = 150                    # one storey
_n = [0]
def uid(p='b'):
    _n[0] += 1; return f'{p}{_n[0]}'

def sh(c, f):
    c = c.lstrip('#'); r, g, b = (int(c[i:i + 2], 16) for i in (0, 2, 4))
    if f >= 1: r, g, b = (int(v + (255 - v) * (f - 1)) for v in (r, g, b))
    else: r, g, b = (int(v * f) for v in (r, g, b))
    return '#%02x%02x%02x' % (max(0, min(255, r)), max(0, min(255, g)), max(0, min(255, b)))

# ---- wall and roof materials, as SVG patterns
def pat(pid, w, h, body): return f'<pattern id="{pid}" patternUnits="userSpaceOnUse" width="{w}" height="{h}">{body}</pattern>'

def wall_pattern(kind, tint, rng):
    pid = uid('w')
    if kind == 'brick':
        bricks = ''.join(f'<rect x="{x}" y="{y}" width="21" height="9" rx="1" fill="{sh(tint, rng.uniform(0.86, 1.1))}"/>'
                         for x, y in ((1, 1), (24, 1), (-11, 12), (12, 12), (35, 12)))
        return pid, pat(pid, 46, 22, f'<rect width="46" height="22" fill="#cfc5b4"/>' + bricks)
    if kind == 'siding':
        return pid, pat(pid, 40, 14, f'<rect width="40" height="14" fill="{tint}"/><rect y="12" width="40" height="2" fill="{sh(tint, 0.72)}"/><rect y="0" width="40" height="1.5" fill="{sh(tint, 1.12)}"/>')
    if kind == 'logs':
        return pid, pat(pid, 60, 20, f'<rect width="60" height="20" fill="{tint}"/><rect y="0" width="60" height="4" fill="{sh(tint, 1.18)}"/><rect y="15" width="60" height="5" fill="{sh(tint, 0.62)}"/><path d="M10 8 L28 8 M38 11 L54 11" stroke="{sh(tint, 0.8)}" stroke-width="1"/>')
    if kind == 'stone':
        blocks = ''.join(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="2" fill="{sh(tint, rng.uniform(0.85, 1.12))}"/>'
                         for x, y, w, h in ((1, 1, 26, 17), (29, 1, 34, 17), (1, 20, 17, 18), (20, 20, 25, 18), (47, 20, 16, 18)))
        return pid, pat(pid, 64, 40, f'<rect width="64" height="40" fill="{sh(tint, 0.6)}"/>' + blocks)
    if kind == 'shingle':
        rows = ''.join(f'<rect x="{x}" y="{y}" width="13" height="12" rx="2" fill="{sh(tint, rng.uniform(0.88, 1.1))}"/>' for x, y in ((0.5, 0), (14.5, 0), (-6.5, 13), (7.5, 13), (21.5, 13)))
        return pid, pat(pid, 28, 26, f'<rect width="28" height="26" fill="{sh(tint, 0.6)}"/>' + rows)
    if kind == 'tile':   # clay barrel tiles
        return pid, pat(pid, 18, 16, f'<rect width="18" height="16" fill="{sh(tint, 0.7)}"/><rect x="1" y="0" width="8" height="15" rx="4" fill="{tint}"/><rect x="2.5" y="1" width="3" height="12" rx="1.5" fill="{sh(tint, 1.2)}"/><rect x="10" y="2" width="7" height="13" rx="3.5" fill="{sh(tint, 0.85)}"/>')
    if kind == 'slate':
        rows = ''.join(f'<rect x="{x}" y="{y}" width="17" height="10" fill="{sh(tint, rng.uniform(0.86, 1.1))}"/>' for x, y in ((0.5, 0.5), (18.5, 0.5), (-8.5, 11.5), (9.5, 11.5), (27.5, 11.5)))
        return pid, pat(pid, 36, 22, f'<rect width="36" height="22" fill="{sh(tint, 0.55)}"/>' + rows)
    if kind == 'metal':
        return pid, pat(pid, 16, 20, f'<rect width="16" height="20" fill="{tint}"/><rect x="13" width="3" height="20" fill="{sh(tint, 1.2)}"/><rect x="15" width="1" height="20" fill="{sh(tint, 0.65)}"/>')
    if kind == 'glass':
        return pid, pat(pid, 40, 50, f'<rect width="40" height="50" fill="{tint}"/><path d="M0 50 L40 0" stroke="#ffffff" stroke-opacity=".18" stroke-width="10"/><rect width="40" height="50" fill="none" stroke="#3a4a5a" stroke-width="2.5"/>')
    if kind == 'panel':   # concrete or rendered panels
        return pid, pat(pid, 64, 75, f'<rect width="64" height="75" fill="{tint}"/><rect width="64" height="75" fill="none" stroke="{sh(tint, 0.82)}" stroke-width="1.2"/>')
    return pid, pat(pid, 64, 64, f'<rect width="64" height="64" fill="{tint}"/><circle cx="12" cy="20" r="1.2" fill="{sh(tint, 0.9)}"/><circle cx="44" cy="48" r="1" fill="{sh(tint, 0.88)}"/>')   # stucco

# ---- parts of the front wall
def window(x, y, w, h, frame='#f4f2ec', shutters=None, box=False, curtain=None, cross=True, rng=None):
    gid = uid('g')
    s = (f'<linearGradient id="{gid}" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stop-color="#cfe8f6"/><stop offset=".55" stop-color="#7aa8c8"/><stop offset="1" stop-color="#3a5a78"/></linearGradient>'
         f'<rect x="{x - 4}" y="{y - 4}" width="{w + 8}" height="{h + 8}" fill="{frame}" stroke="{sh(frame, 0.55)}" stroke-width="1"/>'
         f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="url(#{gid})"/>')
    if curtain: s += f'<path d="M{x} {y} L{x + w * 0.3} {y} L{x + w * 0.16} {y + h * 0.75} L{x} {y + h * 0.8} Z M{x + w} {y} L{x + w * 0.7} {y} L{x + w * 0.84} {y + h * 0.75} L{x + w} {y + h * 0.8} Z" fill="{curtain}" opacity=".85"/>'
    s += f'<path d="M{x + w * 0.15} {y + h} L{x + w * 0.55} {y} L{x + w * 0.75} {y} L{x + w * 0.35} {y + h} Z" fill="#ffffff" opacity=".22"/>'
    if cross: s += f'<path d="M{x + w / 2} {y} L{x + w / 2} {y + h} M{x} {y + h * 0.45} L{x + w} {y + h * 0.45}" stroke="{frame}" stroke-width="3"/>'
    s += f'<rect x="{x - 7}" y="{y + h + 3}" width="{w + 14}" height="5" fill="{sh(frame, 0.9)}" stroke="{sh(frame, 0.5)}" stroke-width=".8"/>'
    if shutters:
        for sx in (x - 4 - w * 0.42, x + w + 4):
            s += f'<rect x="{sx}" y="{y - 4}" width="{w * 0.42}" height="{h + 8}" fill="{shutters}" stroke="{sh(shutters, 0.6)}"/>' + ''.join(f'<path d="M{sx + 2} {yy} L{sx + w * 0.42 - 2} {yy}" stroke="{sh(shutters, 0.7)}" stroke-width="1"/>' for yy in range(int(y), int(y + h + 4), 6))
    if box:
        rng = rng or random.Random(1)
        s += f'<rect x="{x - 6}" y="{y + h + 8}" width="{w + 12}" height="11" fill="#7a4a2a" stroke="#3a2010"/>'
        s += ''.join(f'<circle cx="{x - 2 + k * (w + 4) / 6:.1f}" cy="{y + h + 6 + rng.uniform(-2, 2):.1f}" r="4" fill="{rng.choice(["#e8547a", "#f6d24a", "#ffffff", "#c58af0"])}"/><circle cx="{x + 2 + k * (w + 4) / 6:.1f}" cy="{y + h + 10:.1f}" r="3.5" fill="#3f7a34"/>' for k in range(7))
    return s

def door(x, w, h, col='#7a3a2a', glass=False, frame='#f4f2ec'):
    if glass:   # shop doors: two glass leaves in a dark frame
        gid = uid('g')
        return (f'<linearGradient id="{gid}" x1="0" y1="0" x2="0.5" y2="1"><stop offset="0" stop-color="#d8eef8"/><stop offset="1" stop-color="#5a88a8"/></linearGradient>'
                f'<rect x="{x - 5}" y="{-h - 5}" width="{w + 10}" height="{h + 5}" fill="#3a3e48"/><rect x="{x}" y="{-h}" width="{w}" height="{h}" fill="url(#{gid})"/>'
                f'<path d="M{x + w / 2} {-h} L{x + w / 2} 0" stroke="#3a3e48" stroke-width="4"/><path d="M{x + 6} -8 L{x + w * 0.4} {-h + 8}" stroke="#fff" stroke-opacity=".3" stroke-width="8"/>'
                f'<rect x="{x - 10}" y="-2" width="{w + 20}" height="6" fill="#4a4e58"/>')
    return (f'<rect x="{x - 6}" y="{-h - 6}" width="{w + 12}" height="{h + 6}" fill="{frame}" stroke="{sh(frame, 0.5)}"/>'
            f'<rect x="{x}" y="{-h}" width="{w}" height="{h}" fill="{col}"/>'
            f'<rect x="{x + 6}" y="{-h + 8}" width="{w / 2 - 9}" height="{h * 0.38}" fill="{sh(col, 0.82)}"/><rect x="{x + w / 2 + 3}" y="{-h + 8}" width="{w / 2 - 9}" height="{h * 0.38}" fill="{sh(col, 0.82)}"/>'
            f'<rect x="{x + 6}" y="{-h * 0.5}" width="{w / 2 - 9}" height="{h * 0.4}" fill="{sh(col, 0.82)}"/><rect x="{x + w / 2 + 3}" y="{-h * 0.5}" width="{w / 2 - 9}" height="{h * 0.4}" fill="{sh(col, 0.82)}"/>'
            f'<circle cx="{x + w - 8}" cy="{-h * 0.48}" r="3" fill="#e0c060" stroke="#6a5010"/>'
            f'<rect x="{x - 14}" y="-4" width="{w + 28}" height="8" rx="1" fill="#bdb6aa" stroke="#7a7468"/>')

def awning(x, y, w, cols=('#d83a3a', '#f4f2ec'), drop=26):
    n = max(4, int(w / 16)); sw = w / n
    s = ''.join(f'<path d="M{x + i * sw} {y} L{x + (i + 1) * sw} {y} L{x + (i + 1) * sw + 3} {y + drop} L{x + i * sw + 3} {y + drop} Z" fill="{cols[i % 2]}"/>' for i in range(n))
    s += ''.join(f'<path d="M{x + i * sw + 3} {y + drop} Q{x + (i + 0.5) * sw + 3} {y + drop + 9} {x + (i + 1) * sw + 3} {y + drop} Z" fill="{cols[i % 2]}"/>' for i in range(n))
    return s + f'<rect x="{x}" y="{y}" width="{w}" height="{drop}" fill="#000" opacity=".1"/><path d="M{x} {y} L{x + w} {y}" stroke="{sh(cols[0], 0.6)}" stroke-width="3"/>'

def sign(cx, y, text, bg='#2a4a8a', fg='#ffffff', h=30, w=None, ball=False):
    w = w or (len(text) * h * 0.62 + 24 + (h if ball else 0))
    s = f'<rect x="{cx - w / 2}" y="{y}" width="{w}" height="{h}" rx="4" fill="{bg}" stroke="{sh(bg, 0.55)}" stroke-width="2"/><rect x="{cx - w / 2 + 3}" y="{y + 2}" width="{w - 6}" height="{h * 0.3}" rx="2" fill="#fff" opacity=".18"/>'
    tx = cx + (h * 0.45 if ball else 0)
    if ball:
        bx, by, r = cx - w / 2 + h * 0.62, y + h / 2, h * 0.34
        s += f'<circle cx="{bx}" cy="{by}" r="{r + 1.5}" fill="#16131c"/><path d="M{bx - r} {by} A{r} {r} 0 0 1 {bx + r} {by} Z" fill="#e03a3e"/><path d="M{bx - r} {by} A{r} {r} 0 0 0 {bx + r} {by} Z" fill="#f4f4f4"/><circle cx="{bx}" cy="{by}" r="{r * 0.34}" fill="#f4f4f4" stroke="#16131c" stroke-width="1.5"/>'
    return s + f'<text x="{tx}" y="{y + h * 0.75}" text-anchor="middle" font-family="Arial Black, Arial" font-weight="900" font-size="{h * 0.66}" fill="{fg}" letter-spacing="1">{text}</text>'

def lamp(x, y):
    return f'<rect x="{x - 2}" y="{y}" width="4" height="10" fill="#2a2a2e"/><path d="M{x - 7} {y + 10} L{x + 7} {y + 10} L{x + 5} {y + 24} L{x - 5} {y + 24} Z" fill="#ffe6a0" stroke="#2a2a2e" stroke-width="1.5"/><ellipse cx="{x}" cy="{y + 18}" rx="22" ry="16" fill="#ffe6a0" opacity=".18"/>'

def plant(x, s=1.0):
    return (f'<path d="M{x - 12 * s} 0 L{x - 10 * s} {-22 * s} L{x + 10 * s} {-22 * s} L{x + 12 * s} 0 Z" fill="#b8643a" stroke="#6a3418"/>'
            + ''.join(f'<circle cx="{x + dx * s}" cy="{(-30 + dy) * s}" r="{9 * s}" fill="{c}"/>' for dx, dy, c in ((-7, 2, '#2f6a2a'), (7, 2, '#2f6a2a'), (0, -6, '#3f8a3a'), (-3, -2, '#5aa84a'))))

# ---- roofs seen from above
def roof(kind, x0, x1, yb, depth, back, mat, tint, rng, ov=14, snow=False):
    """The roof over a front wall from x0 to x1 whose top is at yb: `depth` is how far the front slope rises on the
    screen, `back` the sliver of the far slope beyond the ridge."""
    pid, pdef = wall_pattern(mat, tint, rng)
    s = pdef
    L, R = x0 - ov, x1 + ov
    yr, yt = yb - depth, yb - depth - back
    sg = uid('sn')
    if snow: s += f'<linearGradient id="{sg}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity=".95"/><stop offset=".72" stop-color="#eef4fa" stop-opacity=".9"/><stop offset=".9" stop-color="#e4eef6" stop-opacity="0"/></linearGradient>'
    def plane(pts, f):
        d = 'M' + ' L'.join(f'{px:.1f} {py:.1f}' for px, py in pts) + ' Z'
        shade = f'<path d="{d}" fill="#000" opacity="{(1 - f) * 0.9:.2f}"/>' if f < 1 else f'<path d="{d}" fill="#fff" opacity="{(f - 1) * 0.9:.2f}"/>'
        return f'<path d="{d}" fill="url(#{pid})" stroke="{sh(tint, 0.45)}" stroke-width="1.2"/>' + (f'<path d="{d}" fill="url(#{sg})"/>' if snow else '') + shade
    if kind in ('gable', 'hip'):
        hi = depth * 0.95 if kind == 'hip' else 0
        s += plane([(L, yt), (R, yt), (R - hi, yr), (L + hi, yr)], 1.12)
        if hi: s += plane([(L, yb), (L + hi, yr), (L, yt)], 1.0) + plane([(R, yb), (R - hi, yr), (R, yt)], 0.68)
        s += plane([(L, yb), (R, yb), (R - hi, yr), (L + hi, yr)], 0.86)
        s += f'<path d="M{L + hi} {yr} L{R - hi} {yr}" stroke="{sh(tint, 0.5)}" stroke-width="5" stroke-linecap="round"/><path d="M{L + hi} {yr - 1.5} L{R - hi} {yr - 1.5}" stroke="{sh(tint, 1.3)}" stroke-width="1.5"/>'
        s += f'<rect x="{L}" y="{yb - 2}" width="{R - L}" height="8" fill="{sh(tint, 0.5)}"/>'
        if snow: s += ''.join(f'<path d="M{xx - 2.5:.0f} {yb + 5} L{xx + 2.5:.0f} {yb + 5} L{xx:.0f} {yb + 5 + rng.uniform(7, 18):.0f} Z" fill="#e4f4fc" stroke="#a8c8dc" stroke-width=".6"/>' for xx in [L + 10 + k * 19 for k in range(int((R - L - 20) / 19))])
    elif kind == 'front':   # the gable faces us: the wall's triangle, the two slopes running back
        cx = (x0 + x1) / 2; gh = (x1 - x0) * 0.32
        s += f'<path d="M{x0} {yb} L{x1} {yb} L{cx} {yb - gh} Z" fill="url(#GABLE)"/>'
        s += plane([(L, yb + 4), (cx, yb - gh - 4), (cx, yb - gh - 4 - depth), (L, yb + 4 - depth)], 1.04)
        s += plane([(R, yb + 4), (cx, yb - gh - 4), (cx, yb - gh - 4 - depth), (R, yb + 4 - depth)], 0.7)
        s += f'<path d="M{L} {yb + 4} L{cx} {yb - gh - 4} L{R} {yb + 4}" fill="none" stroke="{sh(tint, 0.45)}" stroke-width="7" stroke-linejoin="round"/>'
    elif kind == 'flat':
        s += f'<rect x="{x0 - 4}" y="{yb - depth}" width="{x1 - x0 + 8}" height="{depth}" fill="{sh(tint, 1.05)}"/>'
        s += ''.join(f'<circle cx="{rng.uniform(x0, x1):.0f}" cy="{rng.uniform(yb - depth, yb):.0f}" r="1.3" fill="{sh(tint, 0.8)}"/>' for _ in range(int((x1 - x0) / 3)))
        s += f'<rect x="{x0 - 6}" y="{yb - depth - 8}" width="{x1 - x0 + 12}" height="8" fill="{sh(tint, 1.2)}" stroke="{sh(tint, 0.6)}"/>'
        s += f'<rect x="{x0 - 6}" y="{yb - 14}" width="{x1 - x0 + 12}" height="14" fill="{sh(tint, 0.9)}" stroke="{sh(tint, 0.6)}"/><rect x="{x0 - 6}" y="{yb - 14}" width="{x1 - x0 + 12}" height="3" fill="{sh(tint, 1.25)}"/>'
        s += f'<rect x="{x0 - 6}" y="{yb - depth - 8}" width="8" height="{depth}" fill="{sh(tint, 1.15)}"/><rect x="{x1 - 2}" y="{yb - depth - 8}" width="8" height="{depth}" fill="{sh(tint, 0.8)}"/>'
    return s

def chimney(x, y, col='#9a5a3a'):
    return (f'<rect x="{x}" y="{y - 46}" width="24" height="50" fill="{col}" stroke="{sh(col, 0.5)}"/><rect x="{x + 16}" y="{y - 46}" width="8" height="50" fill="#000" opacity=".2"/>'
            f'<rect x="{x - 3}" y="{y - 52}" width="30" height="8" fill="{sh(col, 0.75)}" stroke="{sh(col, 0.45)}"/>'
            f'<ellipse cx="{x + 12}" cy="{y - 66}" rx="10" ry="7" fill="#e8e8ec" opacity=".55"/><ellipse cx="{x + 20}" cy="{y - 82}" rx="13" ry="9" fill="#e8e8ec" opacity=".35"/>')

# ---- a whole building
def build(wt, storeys, wall, wtint, rkind, rmat, rtint, depth_t=3, seed=1, door_at=0.5, door_col='#7a3a2a', frame='#f4f2ec',
          shutters=None, boxes=False, curtain=None, chim=None, shop=None, extra='', extra_back='', win_w=46, win_h=70, porch=False, snow=False, stilts=0):
    wt = WT or wt
    rng = random.Random(seed)
    if DOOR_AT is not None: door_at = DOOR_AT(wt)   # the game: the door where the map's door square is
    Wp = wt * T; Fh = storeys * ST + 12
    pid, pdef = wall_pattern(wall, wtint, rng)
    depth = 30 + 4 * depth_t; back = 10       # only a little roof shows, for depth (the owner, 26 Nov 2026)
    s = pdef + f'<linearGradient id="GABLE"><stop offset="0" stop-color="{sh(wtint, 1.05)}"/><stop offset="1" stop-color="{sh(wtint, 0.92)}"/></linearGradient>'
    # the shadow the building casts on the ground (light from the upper left)
    s += f'<path d="M0 0 L{Wp} 0 L{Wp + 40} 26 L40 26 Z" fill="#000" opacity=".22"/>'
    s += extra_back
    s += f'<rect x="0" y="{-Fh}" width="{Wp}" height="{Fh}" fill="url(#{pid})"/>'
    lg = uid('l')
    s += f'<linearGradient id="{lg}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".1"/><stop offset="1" stop-color="#000" stop-opacity=".12"/></linearGradient><rect x="0" y="{-Fh}" width="{Wp}" height="{Fh}" fill="url(#{lg})"/>'
    s += f'<rect x="0" y="-16" width="{Wp}" height="16" fill="{sh(wtint, 0.62)}"/><rect x="0" y="-16" width="{Wp}" height="2" fill="{sh(wtint, 0.85)}"/>'
    s += f'<rect x="0" y="{-Fh}" width="6" height="{Fh}" fill="{frame}" opacity=".85"/><rect x="{Wp - 6}" y="{-Fh}" width="6" height="{Fh}" fill="{sh(frame, 0.8)}" opacity=".85"/>'
    for k in range(1, storeys): s += f'<rect x="0" y="{-k * ST - 8}" width="{Wp}" height="6" fill="{frame}" opacity=".9"/>'
    dw = 60 if not shop else 84
    dx = Wp * door_at - dw / 2
    # windows on every storey, kept clear of the door
    for k in range(storeys if win_w else 0):
        if k == 0 and shop: continue
        n = max(1, int((Wp - 40) / (win_w + 46)))
        xs = [40 + (Wp - 80 - win_w) * (i / (n - 1) if n > 1 else 0.5) for i in range(n)] if n > 1 else [Wp / 2 - win_w / 2]
        for x in xs:
            if k == 0 and abs((x + win_w / 2) - (dx + dw / 2)) < (win_w + dw) / 2 + 10: continue
            s += window(x, -k * ST - 40 - win_h, win_w, win_h, frame, shutters, boxes and k > 0 or boxes == 'all', curtain, rng=rng)
    if shop:
        s += f'<rect x="{18}" y="{-128}" width="{Wp - 36}" height="20" fill="{shop.get("band", "#3a3e48")}"/>'
        for x0, x1 in ((22, dx - 14), (dx + dw + 14, Wp - 22)):
            if x1 - x0 > 30: s += window(x0, -104, x1 - x0, 80, '#3a3e48', cross=False) + shop.get('display', '')
        s += door(dx, dw, 104, glass=True)
        if shop.get('awning'): s += awning(14, -132, Wp - 28, shop['awning'])
    else:
        s += door(dx, dw, 112, door_col, frame=frame) + lamp(dx + dw + 22, -132)
    if porch:
        s += f'<rect x="-10" y="-10" width="{Wp + 20}" height="14" fill="#c8b89a" stroke="#7a6a50"/>' + ''.join(f'<rect x="{x}" y="-60" width="5" height="52" fill="#f4f2ec" stroke="#9a948a" stroke-width=".8"/>' for x in range(-6, int(Wp) + 10, 16) if not (dx - 10 < x < dx + dw + 6)) + f'<rect x="-10" y="-64" width="{dx}" height="6" fill="#f4f2ec" stroke="#9a948a"/><rect x="{dx + dw + 4}" y="-64" width="{Wp - dx - dw + 6}" height="6" fill="#f4f2ec" stroke="#9a948a"/>'
    s += roof(rkind, 0, Wp, -Fh, depth, back, rmat, rtint, rng, snow=snow)
    if rkind == 'flat':   # what stands on a flat roof: air-conditioning units and a vent
        for ux in (Wp * 0.22, Wp * 0.62):
            uy = -Fh - depth * 0.55
            s += f'<rect x="{ux}" y="{uy}" width="44" height="30" fill="#c8ccd2" stroke="#6a7078"/><rect x="{ux}" y="{uy}" width="44" height="6" fill="#e8ecf0"/><circle cx="{ux + 22}" cy="{uy + 18}" r="9" fill="#5a6068"/><path d="M{ux + 13} {uy + 18} L{ux + 31} {uy + 18} M{ux + 22} {uy + 9} L{ux + 22} {uy + 27}" stroke="#8a9098" stroke-width="1.5"/>'
        s += f'<rect x="{Wp * 0.85}" y="{-Fh - depth * 0.4}" width="12" height="16" fill="#9aa0a8" stroke="#5a6068"/><rect x="{Wp * 0.85 - 3}" y="{-Fh - depth * 0.4 - 4}" width="18" height="5" fill="#7a8088"/>'
    if shop and shop.get('sign'):
        s += sign(Wp / 2, -ST - 6 if storeys > 1 else -Fh - 26, shop['sign'], shop.get('bg', '#2a4a8a'), shop.get('fg', '#fff'), 34, ball=shop.get('ball', False))
    if chim is not None: s += chimney(Wp * chim, -Fh - depth * 0.45)
    s += extra
    Hp = Fh + depth + back + (80 if chim is not None else 30) + (Wp * 0.32 if rkind == 'front' else 0)
    if stilts:   # raised on posts over wet ground, a flight of steps to the door
        under = ''.join(f'<rect x="{x}" y="-{stilts}" width="10" height="{stilts + 4}" fill="#4a3a2a" stroke="#2a1e14"/><rect x="{x}" y="-8" width="10" height="8" fill="#3a4a2a" opacity=".7"/>' for x in range(6, int(Wp) - 8, 48))
        dxs = Wp * door_at - 30
        steps = ''.join(f'<rect x="{dxs - 4}" y="{-stilts + k * stilts / 4:.0f}" width="68" height="6" fill="#8a6a48" stroke="#4a3420"/>' for k in range(4))
        s = f'<path d="M0 0 L{Wp} 0 L{Wp + 40} 26 L40 26 Z" fill="#000" opacity=".22"/>' + under + f'<g transform="translate(0 -{stilts})">{s}</g>' + steps
        Hp += stilts
    return s, Wp, Hp

# ---- sheet 10a: Regions 1 to 3
def your_house(): return build(4, 2, 'siding', '#efe4cc', 'gable', 'shingle', '#b0443a', chim=0.72, boxes=True, shutters='#3a6a8a', curtain='#e8d8b0', door_at=0.3)
def house2(): return build(4, 2, 'brick', '#a8553c', 'hip', 'slate', '#55606e', seed=2, door_at=0.5, door_col='#2a4a3a', boxes=True, chim=0.2)
def house3(): return build(4, 1, 'stucco', '#d8dfe6', 'front', 'tile', '#c0603a', seed=3, door_at=0.3, door_col='#3a5a8a', shutters='#6a8aa8', extra=plant(230) )
def house4(): return build(4, 2, 'stucco', '#f6f2ea', 'hip', 'tile', '#3f6a4a', seed=4, door_at=0.5, door_col='#5a3a2a', shutters='#3f6a4a', boxes=True, extra=plant(28) + plant(228))
def beach(n):
    cfg = [('#9ad8c8', '#5aa8b8', 'gable', 'metal', '#e8eef0'), ('#f4a890', '#e0e8ec', 'hip', 'shingle', '#4a8ab0'), ('#a8d0f0', '#f4f2ec', 'front', 'metal', '#e05a4a'), ('#f6e08a', '#f4f2ec', 'gable', 'shingle', '#3a8a8a')][n - 1]
    return build(4, 1, 'siding', cfg[0], cfg[2], cfg[3], cfg[4], seed=10 + n, door_at=0.5, door_col='#f4f2ec', frame=cfg[1], shutters=cfg[1] if n % 2 else None, porch=True, extra=plant(240, 0.8))
def mart():
    disp = ''
    return build(5, 1, 'panel', '#f2f4f8', 'flat', 'stucco', '#5a8ad0', seed=20, shop={'sign': 'MART', 'bg': '#2a5ab8', 'band': '#2a5ab8', 'ball': True}, door_at=0.5)
def lab():
    r = random.Random(30)
    s, Wp, Hp = build(5, 2, 'panel', '#eef0f2', 'flat', 'stucco', '#b8c0c8', seed=30, door_at=0.5, door_col='#4a5a6a', frame='#d8dde2', win_w=64, win_h=76)
    Fh = 2 * ST + 12; d = 56 + 66
    panels = ''.join(f'<path d="M{x} {-Fh - 8} L{x + 54} {-Fh - 8} L{x + 50} {-Fh - 30} L{x + 4} {-Fh - 30} Z" fill="#1e3a68" stroke="#c8d0d8" stroke-width="2"/><path d="M{x + 27} {-Fh - 8} L{x + 27} {-Fh - 30} M{x + 2} {-Fh - 19} L{x + 52} {-Fh - 19}" stroke="#8aa0c0" stroke-width="1"/>' for x in (20, 84, 148))
    dish = f'<path d="M{Wp - 70} {-Fh - 14} L{Wp - 60} {-Fh - 44}" stroke="#8a929a" stroke-width="4"/><ellipse cx="{Wp - 56}" cy="{-Fh - 58}" rx="26" ry="16" fill="#e8ecf0" stroke="#8a929a" stroke-width="2" transform="rotate(-25 {Wp - 56} {-Fh - 58})"/>'
    s += panels + dish + sign(Wp / 2, -ST - 2, 'LAB', '#4a6a8a', '#ffffff', 30)
    return s, Wp, Hp + 20
def training():
    s, Wp, Hp = build(7, 2, 'panel', '#d8dce2', 'flat', 'stucco', '#7a8290', depth_t=4, seed=40, shop={'sign': 'TRAINING CENTER', 'bg': '#c8402a', 'band': '#2a2e38'}, win_w=90, win_h=80)
    glass = f'<rect x="30" y="{-2 * ST - 4}" width="{Wp - 60}" height="{ST - 40}" fill="url(#{uid("x")})" opacity="0"/>'
    return s, Wp, Hp
def shopfront(wt, wall, tint, rk, rm, rt, sign_text, bg, awn=None, band='#3a3e48', seed=50, storeys=1, display='', fg='#fff'):
    return build(wt, storeys, wall, tint, rk, rm, rt, seed=seed, shop={'sign': sign_text, 'bg': bg, 'awning': awn, 'band': band, 'display': display, 'fg': fg})
def pokegoods(): return shopfront(4, 'stucco', '#fff4d8', 'gable', 'shingle', '#d8a020', 'POKÉ GOODS', '#e8a020', ('#f6c030', '#ffffff'), seed=51)
def boutique(): return shopfront(4, 'panel', '#2f5a48', 'flat', 'stucco', '#3a4a44', 'BOUTIQUE', '#1e3a2e', None, '#c8a040', seed=52, fg='#f2d68a')
def konbini(): return shopfront(4, 'panel', '#f4f6f8', 'flat', 'stucco', '#c8ccd2', 'MART 24', '#2a8a4a', None, '#e07a2a', seed=53)
def gear(): return shopfront(5, 'logs', '#8a5a34', 'gable', 'shingle', '#4a5a3a', 'GEAR', '#3a4a2a', ('#4a6a3a', '#e8dcc0'), seed=54, fg='#f2e0a8')
def souvenir(): return shopfront(5, 'siding', '#f2e2c8', 'gable', 'tile', '#c0603a', 'GIFTS', '#b8402a', ('#e05a4a', '#f6d24a'), seed=55)

def lighthouse():
    Wp = 2 * T; h = 560; cx = Wp / 2
    s = f'<path d="M0 0 L{Wp} 0 L{Wp + 60} 30 L60 30 Z" fill="#000" opacity=".2"/>'
    s += f'<rect x="-14" y="-24" width="{Wp + 28}" height="24" fill="#8a8a86" stroke="#4a4a46"/>'
    bands = ''.join(f'<path d="M{cx - 54 + 20 * k / 5} {-24 - k * 80} L{cx + 54 - 20 * k / 5} {-24 - k * 80} L{cx + 54 - 20 * (k + 1) / 5} {-24 - (k + 1) * 80} L{cx - 54 + 20 * (k + 1) / 5} {-24 - (k + 1) * 80} Z" fill="{"#d8342a" if k % 2 else "#f6f4ee"}"/>' for k in range(5))
    lg = uid('l')
    s += bands + f'<linearGradient id="{lg}" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity=".25"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".3"/></linearGradient><path d="M{cx - 54} -24 L{cx + 54} -24 L{cx + 34} -424 L{cx - 34} -424 Z" fill="url(#{lg})"/>'
    s += window(cx - 10, -180, 20, 30, '#f6f4ee', cross=False) + window(cx - 9, -330, 18, 26, '#f6f4ee', cross=False)
    s += f'<rect x="{cx - 50}" y="-436" width="100" height="12" fill="#2a2e34"/>' + ''.join(f'<rect x="{x}" y="-462" width="3" height="26" fill="#2a2e34"/>' for x in range(int(cx - 48), int(cx + 50), 10)) + f'<rect x="{cx - 50}" y="-464" width="100" height="4" fill="#2a2e34"/>'
    s += f'<rect x="{cx - 30}" y="-500" width="60" height="64" fill="#fff4c0" stroke="#2a2e34" stroke-width="4"/><ellipse cx="{cx}" cy="-470" rx="100" ry="50" fill="#fff4c0" opacity=".25"/><path d="M{cx} -500 L{cx} -436 M{cx - 30} -468 L{cx + 30} -468" stroke="#2a2e34" stroke-width="2"/>'
    s += f'<path d="M{cx - 40} -500 L{cx} -540 L{cx + 40} -500 Z" fill="#d8342a" stroke="#6a1410" stroke-width="2"/><circle cx="{cx}" cy="-546" r="6" fill="#2a2e34"/>'
    s += door(cx - 26, 52, 100, '#2a4a6a')
    return s, Wp, h

def clocktower():
    Wp = 4 * T; cx = Wp / 2; rng = random.Random(60)
    pid, pdef = wall_pattern('stone', '#c8b898', rng)
    s = pdef + f'<path d="M0 0 L{Wp} 0 L{Wp + 60} 30 L60 30 Z" fill="#000" opacity=".22"/>'
    s += f'<rect x="0" y="-200" width="{Wp}" height="200" fill="url(#{pid})"/>' + door(cx - 40, 80, 130, '#5a3a22')
    s += f'<rect x="40" y="-560" width="{Wp - 80}" height="360" fill="url(#{pid})"/><rect x="40" y="-560" width="10" height="360" fill="#fff" opacity=".15"/><rect x="{Wp - 50}" y="-560" width="10" height="360" fill="#000" opacity=".2"/>'
    s += roof('flat', 0, Wp, -200, 40, 0, 'slate', '#5a6470', rng).replace('stucco', 'slate')
    s += f'<circle cx="{cx}" cy="-430" r="58" fill="#f6f2e6" stroke="#5a4a2a" stroke-width="7"/>' + ''.join(f'<path d="M{cx + 48 * math.sin(a * math.pi / 6):.1f} {-430 - 48 * math.cos(a * math.pi / 6):.1f} L{cx + 40 * math.sin(a * math.pi / 6):.1f} {-430 - 40 * math.cos(a * math.pi / 6):.1f}" stroke="#2a2a2a" stroke-width="3"/>' for a in range(12))
    s += f'<path d="M{cx} -430 L{cx - 22} -450 M{cx} -430 L{cx + 30} -456" stroke="#1a1a1a" stroke-width="4" stroke-linecap="round"/><circle cx="{cx}" cy="-430" r="4" fill="#1a1a1a"/>'
    s += ''.join(f'<path d="M{x} -330 L{x} -280 L{x + 30} -280 L{x + 30} -330 A15 15 0 0 0 {x} -330 Z" fill="#2a2420"/>' for x in (70, cx - 15, Wp - 100))
    s += window(70, -150, 40, 60, '#e8dcc0') + window(Wp - 110, -150, 40, 60, '#e8dcc0')
    s += roof('hip', 40, Wp - 40, -560, 110, 20, 'slate', '#4a5868', rng, ov=18)
    s += f'<path d="M{cx} -690 L{cx} -730" stroke="#c8a040" stroke-width="3"/><circle cx="{cx}" cy="-734" r="5" fill="#c8a040"/>'
    return s, Wp, 740

SHEET_A = [('Your House', your_house, 'lawn'), ('Brick House', house2, 'lawn'), ('Cottage', house3, 'lawn'), ('Garden Villa', house4, 'lawn'),
           ('Beach House (Mint)', lambda: beach(1), 'beach_sand'), ('Beach House (Coral)', lambda: beach(2), 'beach_sand'), ('Beach House (Sky)', lambda: beach(3), 'beach_sand'), ('Beach House (Sun)', lambda: beach(4), 'beach_sand'),
           ('Pokémart', mart, 'concrete_pavers'), ("Professor's Lab", lab, 'concrete_pavers'), ('Training Center', training, 'concrete_pavers'),
           ('Poké Goods', pokegoods, 'concrete_pavers'), ('Boutique', boutique, 'concrete_pavers'), ('Corner Shop', konbini, 'concrete_pavers'),
           ('Gear Shop', gear, 'dirt_path'), ('Gift Shop', souvenir, 'concrete_pavers'), ('Lighthouse', lighthouse, 'flagstone'), ('Clock Tower', clocktower, 'cobblestone')]

if __name__ == '__main__':
    out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    items = []
    for name, f, fl in SHEET_A:
        s, Wp, Hp = f(); items.append([name, s, Wp, Hp, fl])
    (out / 'buildings_a.json').write_text(json.dumps({'items': items}), encoding='utf-8')
    print('ok sheet 10a', len(items))
