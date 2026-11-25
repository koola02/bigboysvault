# Set 10, sheet d's temples made rich (the owner, 25 Nov 2026: "The step pyramid looks broken, add touches of gold and
# shine or something to the temples so they don't look plain and improve design more"). Gold that catches the light
# (a bright gradient and small sparkles), painted blue and gold bands, fire bowls, banners and guardian lions; the step
# pyramid and the ziggurat rebuilt so each terrace sits on the one below, set back, with the stair climbing to a shrine.
import json, sys, pathlib, random, math
from buildings import wall_pattern, sh, uid, T, ST
from buildings25 import KX, KY, P, face, box, cyl, column, dome, plume, ground_shadow, tex, stylobate, MARBLE

def gold_def():
    g = uid('au')
    return g, (f'<linearGradient id="{g}" x1="0" y1="0" x2=".4" y2="1"><stop offset="0" stop-color="#fff6c0"/><stop offset=".35" stop-color="#f0c850"/>'
               f'<stop offset=".7" stop-color="#c8961e"/><stop offset="1" stop-color="#8a6010"/></linearGradient>')

def sparkle(x, y, r=7):
    return (f'<circle cx="{x}" cy="{y}" r="{r * 2.2:.1f}" fill="#fff8d0" opacity=".25"/>'
            f'<path d="M{x} {y - r * 1.6:.1f} L{x + r * 0.28:.1f} {y - r * 0.28:.1f} L{x + r * 1.6:.1f} {y} L{x + r * 0.28:.1f} {y + r * 0.28:.1f} L{x} {y + r * 1.6:.1f} L{x - r * 0.28:.1f} {y + r * 0.28:.1f} L{x - r * 1.6:.1f} {y} L{x - r * 0.28:.1f} {y - r * 0.28:.1f} Z" fill="#ffffff"/>')

def brazier(x, y, G, s=1.0):
    """A gold fire bowl on a stand, its flame and its glow."""
    return (f'<ellipse cx="{x}" cy="{y - 64 * s:.0f}" rx="{70 * s:.0f}" ry="{50 * s:.0f}" fill="#ffb040" opacity=".16"/>'
            f'<path d="M{x - 6 * s:.0f} {y} L{x - 3 * s:.0f} {y - 40 * s:.0f} L{x + 3 * s:.0f} {y - 40 * s:.0f} L{x + 6 * s:.0f} {y} Z" fill="url(#{G})" stroke="#6a4a10"/>'
            f'<path d="M{x - 20 * s:.0f} {y - 40 * s:.0f} Q{x} {y - 24 * s:.0f} {x + 20 * s:.0f} {y - 40 * s:.0f} L{x + 16 * s:.0f} {y - 48 * s:.0f} L{x - 16 * s:.0f} {y - 48 * s:.0f} Z" fill="url(#{G})" stroke="#6a4a10"/>'
            f'<path d="M{x - 13 * s:.0f} {y - 48 * s:.0f} Q{x - 16 * s:.0f} {y - 74 * s:.0f} {x - 2 * s:.0f} {y - 96 * s:.0f} Q{x + 2 * s:.0f} {y - 76 * s:.0f} {x + 9 * s:.0f} {y - 86 * s:.0f} Q{x + 18 * s:.0f} {y - 66 * s:.0f} {x + 13 * s:.0f} {y - 48 * s:.0f} Z" fill="#ff8a2a"/>'
            f'<path d="M{x - 6 * s:.0f} {y - 48 * s:.0f} Q{x - 6 * s:.0f} {y - 66 * s:.0f} {x + 1 * s:.0f} {y - 78 * s:.0f} Q{x + 8 * s:.0f} {y - 62 * s:.0f} {x + 6 * s:.0f} {y - 48 * s:.0f} Z" fill="#ffe08a"/>')

def banner(x, y, h, col, G):
    return (f'<path d="M{x} {y} L{x} {y - h}" stroke="url(#{G})" stroke-width="5"/><circle cx="{x}" cy="{y - h - 4}" r="6" fill="url(#{G})"/>'
            f'<path d="M{x + 2} {y - h + 6} L{x + 42} {y - h + 12} Q{x + 36} {y - h + 40} {x + 44} {y - h + 70} L{x + 2} {y - h + 64} Z" fill="{col}" stroke="{sh(col, 0.6)}"/>'
            f'<path d="M{x + 4} {y - h + 20} L{x + 40} {y - h + 25} M{x + 4} {y - h + 50} L{x + 40} {y - h + 56}" stroke="url(#{G})" stroke-width="3"/>')

def lion(x, y, G, flip=False):
    """A stone lion lying on a plinth, gold on its mane and collar."""
    sg = -1 if flip else 1
    body = (f'<path d="M{x - 52 * sg} 0 C{x - 56 * sg} -30 {x - 30 * sg} -44 {x} -42 L{x + 26 * sg} -46 C{x + 46 * sg} -70 {x + 74 * sg} -66 {x + 76 * sg} -40 '
            f'C{x + 78 * sg} -24 {x + 68 * sg} -10 {x + 70 * sg} 0 Z" fill="#e0c088" stroke="#8a6a3a" stroke-width="1.5"/>')
    mane = f'<path d="M{x + 30 * sg} -46 C{x + 30 * sg} -72 {x + 70 * sg} -78 {x + 80 * sg} -52 C{x + 72 * sg} -60 {x + 50 * sg} -60 {x + 40 * sg} -40 Z" fill="url(#{G})" stroke="#8a6010"/>'
    return (f'<g transform="translate(0 {y})">' + box(x - 70, 0, 140, 34, 40, '#c8a060') + f'<g transform="translate(0 -34)">{body}{mane}'
            f'<circle cx="{x + 64 * sg}" cy="-40" r="3" fill="#2a1e14"/><path d="M{x - 40 * sg} -8 L{x - 66 * sg} -6" stroke="#8a6a3a" stroke-width="5" stroke-linecap="round"/></g></g>')

# ---------------------------------------------------------------- the desert temple
def desert_temple_rich():
    Wp = 14 * T; d = 5 * T; stone, pdef = tex('stone', '#d8b478', 320); G, gdef = gold_def()
    s = pdef + gdef + ground_shadow(0, Wp, d, 120)
    s += box(300, -10, Wp - 600, 300, d * 0.8, stone)
    for x in (0, Wp - 300):
        s += box(x, 0, 300, 440, d, stone)
        s += box(x - 10, -440, 320, 26, d + 8, f'url(#{G})', top='#d8bc84', side='#c8a060')        # the gold cornice, a stone roof
        s += ''.join(f'<rect x="{x - 10 + k * 20}" y="-414" width="10" height="18" fill="#1e4a9a"/>' for k in range(16))  # blue and gold stripes under it
        for row in range(3):
            for k in range(3):
                rx, ry = x + 36 + k * 80, -390 + row * 112
                s += f'<rect x="{rx}" y="{ry}" width="66" height="94" fill="#1e3a7a" opacity=".85" stroke="url(#{G})" stroke-width="3"/>'
                s += ''.join(f'<path d="M{rx + 10 + j * 13} {ry + 12} l0 {(j * 17) % 34 + 26}" stroke="url(#{G})" stroke-width="3"/>' for j in range(4))
                s += f'<circle cx="{rx + 33}" cy="{ry + 80}" r="5" fill="url(#{G})"/>'
        s += banner(x + 40, -440, 160, '#b8202a', G) + banner(x + 250, -440, 160, '#1e4a9a', G)
    for x in range(345, int(Wp) - 330, 70):
        s += column(x, -10, 270, 18, '#e8cc90')
        s += f'<path d="M{x - 30} -262 Q{x} -300 {x + 30} -262 L{x + 18} -248 L{x - 18} -248 Z" fill="url(#{G})" stroke="#8a6010"/>'        # papyrus capitals in gold
        s += f'<rect x="{x - 18}" y="-120" width="36" height="10" fill="#1e4a9a"/><rect x="{x - 18}" y="-110" width="36" height="5" fill="url(#{G})"/>'
    s += box(290, -280, Wp - 580, 28, d * 0.8, f'url(#{G})', top='#d8bc84', side='#c8a060')
    cx = Wp / 2
    s += f'<path d="M{cx - 72} -10 L{cx - 72} -212 L{cx + 72} -212 L{cx + 72} -10" fill="none" stroke="url(#{G})" stroke-width="14"/><path d="M{cx - 60} -10 L{cx - 60} -200 L{cx + 60} -200 L{cx + 60} -10 Z" fill="#1e140e"/>'
    # the winged sun over the door
    s += f'<circle cx="{cx}" cy="-244" r="26" fill="url(#{G})" stroke="#8a6010" stroke-width="2"/>'
    for sg in (-1, 1):
        for k in range(4):
            s += f'<path d="M{cx + sg * 26} {-250 + k * 5} C{cx + sg * (70 + k * 6)} {-262 + k * 6} {cx + sg * (120 + k * 10)} {-246 + k * 6} {cx + sg * (160 - k * 12)} {-244 + k * 7} C{cx + sg * (110 + k * 6)} {-236 + k * 5} {cx + sg * 70} {-236 + k * 4} {cx + sg * 26} {-238 + k * 4} Z" fill="{["url(#" + G + ")", "#1e4a9a", "url(#" + G + ")", "#2a7a6a"][k]}" stroke="#6a4a10" stroke-width=".8"/>'
    s += sparkle(cx - 8, -256, 9) + sparkle(x + 0, 0, 0)[:0]
    for x in (230, Wp - 270):   # obelisks with gold caps and carved lines
        s += box(x, 40, 40, 16, 40, '#b8905a') + face([(x + 6, 24), (x + 34, 24), (x + 26, -250), (x + 14, -250)], '#e8cc90', 0.98) + face([(x + 34, 24), (x + 50, 2), (x + 34, -262), (x + 26, -250)], '#e8cc90', 0.62)
        s += f'<path d="M{x + 14} -250 L{x + 20} -286 L{x + 26} -250 Z" fill="url(#{G})"/>' + ''.join(f'<path d="M{x + 16} {y} l8 0" stroke="#8a6a3a" stroke-width="2"/>' for y in range(-220, 0, 26)) + sparkle(x + 20, -276, 6)
    s += lion(cx - 230, 24, G) + lion(cx + 230, 24, G, flip=True)
    s += brazier(cx - 110, 40, G) + brazier(cx + 110, 40, G)
    s += sparkle(40, -446, 6) + sparkle(Wp - 260, -446, 6) + sparkle(cx + 40, -294, 5)
    return s, Wp, 440 + d * KY + 140

# ---------------------------------------------------------------- the step pyramid and the ziggurat
def stepped_rich(wt, levels, tint='#d8c8a8', seed=340, jade='#2a8a7a', zig=False):
    Wp = wt * T; d = 0.62 * wt * T; stone, pdef = tex('stone', tint, seed); G, gdef = gold_def()
    s = pdef + gdef + ground_shadow(0, Wp, d, 140)
    h = 74; inx = Wp / (2 * levels + 3); ind = d / (2 * levels + 3)
    sw = 96
    tiers = []
    for k in range(levels):
        x = k * inx + k * ind * KX; y = -k * h - k * ind * KY; w = Wp - 2 * k * inx; dd = d - 2 * k * ind
        tiers.append((x, y, w, dd))
    for x, y, w, dd in tiers:
        s += box(x, y, w, h, dd, stone, top=sh(tint, 1.05))
        s += f'<rect x="{x}" y="{y - h}" width="{w}" height="7" fill="url(#{G})"/>'                    # gold along each terrace's edge
        n = max(2, int(w / 110))
        for j in range(n):   # glazed panels in the terrace fronts
            px = x + 22 + j * (w - 44 - 60) / max(1, n - 1)
            if abs(px + 30 - (x + w / 2)) < sw / 2 + 36: continue
            s += f'<rect x="{px:.0f}" y="{y - h + 18}" width="60" height="{h - 32}" fill="{jade if not zig else "#1e4a9a"}" stroke="url(#{G})" stroke-width="2.5"/>'
            s += f'<path d="M{px + 30:.0f} {y - h + 26} l12 {h / 2 - 22:.0f} l-12 {h / 2 - 22:.0f} l-12 {-(h / 2 - 22):.0f} Z" fill="url(#{G})" opacity=".9"/>'
    # the stair climbing from the ground to the top terrace, set back with it, gold rails each side
    tx, ty, tw, tdd = tiers[-1]
    top_y = ty - h
    bx0, bx1 = Wp / 2 - sw / 2, Wp / 2 + sw / 2
    tx0, tx1 = tx + tw / 2 - sw / 2, tx + tw / 2 + sw / 2
    s += face([(bx0, 0), (bx1, 0), (tx1, top_y), (tx0, top_y)], sh(tint, 1.1), 1.0)
    steps = levels * 6
    s += ''.join(f'<path d="M{bx0 + (tx0 - bx0) * t:.0f} {top_y * t:.0f} L{bx1 + (tx1 - bx1) * t:.0f} {top_y * t:.0f}" stroke="{sh(tint, 0.62)}" stroke-width="2.5"/>' for t in [k / steps for k in range(1, steps)])
    s += f'<path d="M{bx0 - 8} 0 L{tx0 - 8} {top_y}" stroke="url(#{G})" stroke-width="9"/><path d="M{bx1 + 8} 0 L{tx1 + 8} {top_y}" stroke="url(#{G})" stroke-width="9"/>'
    # the shrine on the top, gold roofed, columns at its door, fire bowls either side
    cx = tx + tw / 2 + tdd * KX * 0.35; cy = top_y - tdd * KY * 0.35
    s += box(cx - 90, cy, 180, 110, 80, sh(tint, 1.08))
    s += f'<path d="M{cx - 26} {cy} L{cx - 26} {cy - 74} Q{cx} {cy - 96} {cx + 26} {cy - 74} L{cx + 26} {cy} Z" fill="#1e140e" stroke="url(#{G})" stroke-width="5"/>'
    s += column(cx - 64, cy, 108, 10, '#f0e2c0') + column(cx + 64, cy, 108, 10, '#f0e2c0')
    ox, oy = 80 * KX, -80 * KY
    s += face([(cx - 104, cy - 110), (cx + 104, cy - 110), (cx + 104 + ox, cy - 110 + oy), (cx - 104 + ox, cy - 110 + oy)], f'url(#{G})', 1.12)
    s += face([(cx - 104, cy - 110), (cx + 104, cy - 110), (cx + 70, cy - 150), (cx - 70, cy - 150)], f'url(#{G})', 0.95) + face([(cx - 70, cy - 150), (cx + 70, cy - 150), (cx + 70 + ox, cy - 150 + oy), (cx - 70 + ox, cy - 150 + oy)], f'url(#{G})', 1.2)
    s += sparkle(cx - 40, cy - 140, 8) + sparkle(cx + 60, cy - 128, 5)
    s += brazier(cx - 130, cy, G, 0.9) + brazier(cx + 130, cy, G, 0.9)
    s += brazier(Wp / 2 - sw / 2 - 50, 20, G) + brazier(Wp / 2 + sw / 2 + 50, 20, G)
    return s, Wp, -cy + 300

# ---------------------------------------------------------------- the temple of columns and the rotundas
def parthenon_rich(wt=12):
    Wp = wt * T; d = 5 * T; G, gdef = gold_def()
    s = gdef + ground_shadow(0, Wp, d, 80) + stylobate(0, Wp, 3, d)
    base = -48
    s += box(50, base, Wp - 100, 290, d - 70, '#d8d4ca')
    ox, oy = (d - 40) * KX, -(d - 40) * KY
    s += ''.join(column(Wp - 26 + ox * t, base + oy * t, 300, 12) for t in (0.85, 0.62, 0.4, 0.2))
    xs = [26 + k * (Wp - 52) / 8 for k in range(9)]
    for x in xs:
        s += column(x, base, 300) + f'<rect x="{x - 20}" y="{base - 300 + 2}" width="40" height="6" fill="url(#{G})"/>'
    s += box(6, base - 290, Wp - 12, 34, d - 20, '#eeeae0')
    s += f'<rect x="6" y="{base - 290}" width="{Wp - 12}" height="18" fill="#1e3a7a"/>' + ''.join(f'<circle cx="{x}" cy="{base - 281}" r="5" fill="url(#{G})"/>' for x in range(24, int(Wp) - 10, 34))   # a blue frieze with gold rosettes
    yb = base - 324; rise = 120; cx = Wp / 2
    s += face([(-2, yb), (cx, yb - rise), (cx + ox, yb - rise + oy), (-2 + ox, yb + oy)], '#e8e4da', 1.12) + face([(Wp + 2, yb), (Wp + 2 + ox, yb + oy), (cx + ox, yb - rise + oy), (cx, yb - rise)], '#e8e4da', 0.66)
    s += face([(-2, yb), (Wp + 2, yb), (cx, yb - rise)], '#f2efe6', 0.97) + face([(40, yb - 6), (Wp - 40, yb - 6), (cx, yb - rise + 20)], '#1e3a7a', 1.0)
    # gold figures in the pediment, gold ornaments on its corners and peak
    s += f'<circle cx="{cx}" cy="{yb - 44}" r="18" fill="url(#{G})" stroke="#8a6010"/>' + ''.join(f'<path d="M{cx + sg * (40 + k * 60)} {yb - 6} L{cx + sg * (46 + k * 60)} {yb - 40 + k * 10} L{cx + sg * (62 + k * 60)} {yb - 44 + k * 10} L{cx + sg * (66 + k * 60)} {yb - 6} Z" fill="url(#{G})" stroke="#8a6010"/>' for sg in (-1, 1) for k in range(4))
    for px, py in ((-2, yb), (Wp + 2, yb), (cx, yb - rise)):
        s += f'<path d="M{px - 16} {py} Q{px} {py - 46} {px + 16} {py} Z" fill="url(#{G})" stroke="#8a6010"/>' + sparkle(px, py - 30, 6)
    s += f'<path d="M{cx} {yb - rise} L{cx + ox} {yb - rise + oy}" stroke="url(#{G})" stroke-width="6"/>'
    s += brazier(60, 0, G) + brazier(Wp - 60, 0, G)
    return s, Wp, -base + 324 + 120 + d * KY + 80

def rotunda_rich(wt=12):
    Wp = wt * T; cx = Wp / 2; r = Wp * 0.36; G, gdef = gold_def()
    s = gdef + ground_shadow(0, Wp, 3 * T, 60)
    s += f'<ellipse cx="{cx}" cy="-14" rx="{r + 46}" ry="{(r + 46) * 0.36}" fill="#ebe7dc" stroke="#b8b4aa"/><ellipse cx="{cx}" cy="-26" rx="{r + 30}" ry="{(r + 30) * 0.36}" fill="#f2efe6" stroke="#b8b4aa"/>'
    s += cyl(cx, -30, r - 18, 270, '#d8d4ca', top=False, ry=(r - 18) * 0.36)
    s += f'<path d="M{cx - 40} -30 L{cx - 40} -200 A40 40 0 0 1 {cx + 40} -200 L{cx + 40} -30 Z" fill="#1e3a7a" stroke="url(#{G})" stroke-width="6"/>'
    for k in range(8):
        a = math.pi * k / 7; x = cx - r * math.cos(a); y = -30 + r * 0.32 * math.sin(a)
        s += column(x, y, 280, 13) + f'<rect x="{x - 20}" y="{y - 280 + 2}" width="40" height="6" fill="url(#{G})"/>'
    s += f'<path d="M{cx - r - 12} -310 A{r + 12} {(r + 12) * 0.36} 0 0 0 {cx + r + 12} -310 L{cx + r + 12} -340 A{r + 12} {(r + 12) * 0.36} 0 0 1 {cx - r - 12} -340 Z" fill="#eeeae0" stroke="#a8a49c"/>'
    s += f'<path d="M{cx - r - 12} -322 A{r + 12} {(r + 12) * 0.36} 0 0 0 {cx + r + 12} -322" stroke="url(#{G})" stroke-width="8" fill="none"/>'
    s += dome(cx, -340, r, '#e8c050')
    s += sparkle(cx - r * 0.45, -340 - r * 0.62, 10) + sparkle(cx + r * 0.2, -340 - r * 0.85, 6)
    s += brazier(cx - r - 30, -4, G) + brazier(cx + r + 30, -4, G)
    return s, Wp, 340 + r * 1.35 + 80

RICH = [('Desert Temple', desert_temple_rich, 'desert_sand'), ('Step Pyramid', lambda: stepped_rich(12, 5), 'desert_sand'),
        ('Ziggurat', lambda: stepped_rich(14, 4, '#c89a70', 341, zig=True), 'desert_sand'), ('Parthenon', parthenon_rich, 'marble'),
        ('Rotunda', rotunda_rich, 'marble'), ('Small Rotunda', lambda: rotunda_rich(8), 'marble')]

if __name__ == '__main__':
    out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    items = []
    for name, f, fl in RICH:
        s, Wp, Hp = f(); items.append([name, s, Wp + 220, Hp, fl])
    (out / 'buildings_temples.json').write_text(json.dumps({'items': items}), encoding='utf-8')
    print('ok temples', len(items))
