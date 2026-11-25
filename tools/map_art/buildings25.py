# Set 10, redrawn in 2.5D (the owner, 25 Nov 2026: "The 4 still looks 2D and lacks details. The factory like building
# should be more 2.5D look and should exhaust realistic smoke flow"). Solid shapes seen from the map's three-quarter
# view: the front face, the top (lit), the right side going back (in shade; light comes from the upper left), round
# things shaded round. Smoke and steam rise in soft plumes that spread and drift with the wind (in the game they move).
# Sheet d (Region 7, Region 8, Team Rocket's keep) and the city's industrial buildings.
import json, sys, pathlib, random, math
from buildings import wall_pattern, sh, uid, window, door, sign, T, ST

KX, KY = 0.2, 0.28            # how depth shows: to the right and up; only a little side (the owner, 26 Nov 2026)

def P(pts): return 'M' + ' L'.join(f'{x:.1f} {y:.1f}' for x, y in pts) + ' Z'
def face(pts, fill, f=1.0, stroke='#00000055'):
    s = f'<path d="{P(pts)}" fill="{fill}" stroke="{stroke}" stroke-width="1.2" stroke-linejoin="round"/>'
    if f < 1: s += f'<path d="{P(pts)}" fill="#000" opacity="{(1 - f):.2f}"/>'
    elif f > 1: s += f'<path d="{P(pts)}" fill="#fff" opacity="{(f - 1):.2f}"/>'
    return s

def box(x, y, w, h, d, fill, top=None, side=None, ft=1.16, ff=0.94, fs=0.64):
    """A solid block: front face from (x, y) (bottom left) w wide and h high, d deep."""
    ox, oy = d * KX, -d * KY
    return (face([(x + w, y), (x + w + ox, y + oy), (x + w + ox, y - h + oy), (x + w, y - h)], side or fill, fs)
            + face([(x, y - h), (x + w, y - h), (x + w + ox, y - h + oy), (x + ox, y - h + oy)], top or fill, ft)
            + face([(x, y), (x + w, y), (x + w, y - h), (x, y - h)], fill, ff))

def cyl(cx, y, r, h, col, top=True, ry=None):
    """An upright cylinder (a column, a stack, a tank), shaded round."""
    g = uid('cy'); ry = ry or r * 0.38
    s = (f'<linearGradient id="{g}" x1="0" x2="1"><stop offset="0" stop-color="{sh(col, 0.78)}"/><stop offset=".3" stop-color="{sh(col, 1.18)}"/>'
         f'<stop offset=".55" stop-color="{col}"/><stop offset="1" stop-color="{sh(col, 0.45)}"/></linearGradient>'
         f'<path d="M{cx - r} {y} L{cx - r} {y - h} A{r} {ry} 0 0 0 {cx + r} {y - h} L{cx + r} {y} A{r} {ry} 0 0 1 {cx - r} {y} Z" fill="url(#{g})" stroke="#00000044"/>')
    if top: s += f'<ellipse cx="{cx}" cy="{y - h}" rx="{r}" ry="{ry}" fill="{sh(col, 1.2)}" stroke="#00000044"/>'
    return s

def column(cx, y, h, r=13, col='#f2efe6'):
    """A fluted stone column with its base and capital."""
    s = cyl(cx, y - 8, r, h - 20, col, top=False)
    s += ''.join(f'<path d="M{cx + k * r / 3:.1f} {y - 8} L{cx + k * r / 3:.1f} {y - h + 12}" stroke="{sh(col, 0.8)}" stroke-width="1"/>' for k in (-2, -1, 0, 1, 2))
    s += box(cx - r - 5, y, 2 * r + 10, 9, 8, sh(col, 0.97)) + box(cx - r - 7, y - h + 12, 2 * r + 14, 11, 8, sh(col, 0.97))
    return s

def dome(cx, y, r, col='#e0b850', lantern=True):
    g = uid('dm')
    s = (f'<radialGradient id="{g}" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="{sh(col, 1.45)}"/><stop offset=".45" stop-color="{col}"/><stop offset="1" stop-color="{sh(col, 0.45)}"/></radialGradient>'
         f'<path d="M{cx - r} {y} A{r} {r * 0.92} 0 0 1 {cx + r} {y} A{r} {r * 0.3} 0 0 1 {cx - r} {y} Z" fill="url(#{g})" stroke="{sh(col, 0.5)}" stroke-width="1.5"/>')
    s += ''.join(f'<path d="M{cx + r * math.sin(a):.1f} {y + r * 0.15 * math.cos(a):.1f} Q{cx + r * 0.55 * math.sin(a):.1f} {y - r * 0.75:.1f} {cx} {y - r * 0.92:.1f}" stroke="{sh(col, 0.62)}" stroke-width="1.4" fill="none"/>' for a in [k * math.pi / 8 - math.pi / 2 for k in range(1, 8)])
    if lantern: s += cyl(cx, y - r * 0.9, r * 0.12, r * 0.28, '#f2efe6') + f'<circle cx="{cx}" cy="{y - r * 1.25:.1f}" r="{r * 0.07:.1f}" fill="{col}" stroke="{sh(col, 0.5)}"/>'
    return s

def plume(x, y, n=14, drift=1.0, rise=1.0, size=1.0, col='#f4f6f8', dark=False, seed=1):
    """Smoke or steam leaving a stack: puffs that rise, spread, thin out and lean with the wind."""
    r = random.Random(seed); f = uid('bl')
    s = f'<filter id="{f}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="{5 * size:.1f}"/></filter><g filter="url(#{f})">'
    for k in range(n):
        t = k / (n - 1)
        px = x + drift * (t ** 1.6) * 260 * size + r.uniform(-8, 8) * size
        py = y - rise * t * 330 * size - r.uniform(0, 14) * size
        rad = (16 + t * 70) * size * r.uniform(0.85, 1.15)
        a = (0.85 - t * 0.75)
        c = sh(col, 0.6 + 0.4 * t) if dark else col
        s += f'<ellipse cx="{px:.0f}" cy="{py:.0f}" rx="{rad:.0f}" ry="{rad * 0.78:.0f}" fill="{c}" opacity="{a:.2f}"/>'
        s += f'<ellipse cx="{px - rad * 0.3:.0f}" cy="{py - rad * 0.3:.0f}" rx="{rad * 0.6:.0f}" ry="{rad * 0.45:.0f}" fill="#ffffff" opacity="{a * (0.25 if dark else 0.5):.2f}"/>'
    return s + '</g>'

def ground_shadow(x0, x1, d, extra=60):
    ox, oy = d * KX, -d * KY
    return f'<path d="{P([(x0 + 20, 0), (x1, 0), (x1 + ox + extra, oy + 30), (x1 + extra, 34), (x0 + 40, 34)])}" fill="#000" opacity=".22"/>'

def tex(kind, tint, seed=1):
    pid, pdef = wall_pattern(kind, tint, random.Random(seed)); return f'url(#{pid})', pdef

# ---------------------------------------------------------------- the industrial buildings (Voltaris)
def cooling_tower():
    Wp = 9 * T; cx = 250; d = 4 * T; g = uid('ct')
    s = ground_shadow(30, 520, d, 120)
    s += f'<linearGradient id="{g}" x1="0" x2="1"><stop offset="0" stop-color="#bcbec4"/><stop offset=".28" stop-color="#eceef0"/><stop offset=".6" stop-color="#c4c6cc"/><stop offset="1" stop-color="#7a7c84"/></linearGradient>'
    # the hyperbolic shell, its open top rim showing the dark inside, the ring of legs at its foot
    s += ''.join(f'<path d="M{cx + 240 * math.cos(a):.0f} {-14 + 70 * math.sin(a):.0f} L{cx + 228 * math.cos(a):.0f} {-58 + 66 * math.sin(a):.0f}" stroke="#6a6c72" stroke-width="7"/>' for a in [k * math.pi / 14 for k in range(15)])
    s += f'<path d="M{cx - 232} -50 C{cx - 150} -260 {cx - 138} -430 {cx - 160} -600 L{cx + 160} -600 C{cx + 138} -430 {cx + 150} -260 {cx + 232} -50 A232 66 0 0 1 {cx - 232} -50 Z" fill="url(#{g})" stroke="#5a5c62" stroke-width="2"/>'
    s += ''.join(f'<path d="M{cx - 232 + k * 4} {-50 - k * 55} Q{cx} {-50 - k * 55 + 52 - k * 3} {cx + 232 - k * 4} {-50 - k * 55}" stroke="#9a9ca2" stroke-width="1.3" fill="none" opacity=".7"/>' for k in range(1, 10))
    s += f'<ellipse cx="{cx}" cy="-600" rx="160" ry="44" fill="#d8dade" stroke="#5a5c62" stroke-width="2"/><ellipse cx="{cx}" cy="-598" rx="148" ry="37" fill="#2a2c30"/>'
    s += f'<rect x="{cx - 150}" y="-420" width="300" height="10" fill="#c83a2a" opacity=".8"/>'
    s += plume(cx - 20, -640, n=16, drift=0.9, rise=1.2, size=1.25, seed=7)   # steam, white
    s += box(440, 0, 90, 60, 80, '#8a929a') + cyl(500, -60, 12, 40, '#6a7078')    # the pump house beside it
    return s, Wp, 1080

def generator_hall(wt=14, title='GENERATOR HALL'):
    import buildings as _BW; wt = _BW.WT or wt
    Wp = wt * T; d = 5 * T; H = 2 * ST + 20
    wall, pdef = tex('panel', '#a8b0b8', 3); roofm, rdef = tex('metal', '#6a7078', 4)
    s = pdef + rdef + ground_shadow(0, Wp, d, 80)
    s += box(0, 0, Wp, H, d, wall, top=roofm, side=wall)
    # high windows, a sawtooth of roof lights, a big loading door, the sign, pipes, a transformer yard
    s += ''.join(window(x, -H + 26, 96, 70, '#5a6068', cross=True) for x in range(30, int(Wp) - 120, 150))
    ox, oy = d * KX, -d * KY
    for k in range(6):
        x0 = 30 + k * (Wp - 60) / 6; y0 = -H + oy * 0.25
        s += face([(x0 + ox * 0.2, y0 - 6), (x0 + (Wp - 60) / 6 * 0.8 + ox * 0.2, y0 - 6), (x0 + (Wp - 60) / 6 * 0.8 + ox * 0.6, y0 + oy * 0.4 - 40), (x0 + ox * 0.6, y0 + oy * 0.4 - 40)], '#7aa0c0', 1.1)
    s += f'<rect x="{Wp * 0.42}" y="-170" width="160" height="170" fill="#4a5058" stroke="#2a2e34" stroke-width="3"/>' + ''.join(f'<path d="M{Wp * 0.42} {y} L{Wp * 0.42 + 160} {y}" stroke="#3a3e44" stroke-width="2"/>' for y in range(-165, 0, 10))
    s += sign(Wp * 0.42 + 80, -214, title, '#2a3a4a', '#ffd34d', 30)
    s += f'<path d="M20 -40 L{Wp * 0.4} -40" stroke="#c8a040" stroke-width="10"/><path d="M20 -60 L{Wp * 0.38} -60" stroke="#5a8ab8" stroke-width="8"/>'
    for x in (Wp * 0.2, Wp * 0.62):   # two tall stacks set back on the roof, each with its smoke
        bx, by = x + ox * 0.6, oy * 0.6 - H
        s += cyl(bx, by, 24, 360, '#b8bcc2') + ''.join(f'<path d="M{bx - 24} {by - 60 - k * 110} L{bx + 24} {by - 60 - k * 110}" stroke="#c8402a" stroke-width="14"/>' for k in range(3))
        s += plume(bx, by - 380, n=16, drift=1.0, rise=1.0, size=1.0, col='#9a9ca2', dark=True, seed=int(x))
    s += box(Wp - 150, 0, 130, 70, 60, '#7a8088') + ''.join(f'<path d="M{Wp - 140 + k * 26} -70 L{Wp - 140 + k * 26} -110" stroke="#c8ccd2" stroke-width="5"/>' for k in range(5))
    return s, Wp, H + d * KY + 760

def warehouse25(text='IRONPORT 1', tint='#7a5a3a'):
    Wp = 10 * T; d = 5 * T; H = 2 * ST
    wall, pdef = tex('metal', '#8a929a', 5)
    s = pdef + ground_shadow(0, Wp, d, 60) + box(0, 0, Wp, H, d, wall, side=wall)
    ox, oy = d * KX, -d * KY
    s += face([(-10, -H), (Wp / 2 + ox / 2, -H - 70 + oy / 2), (Wp + 10, -H), (Wp + 10 + ox, -H + oy), (Wp / 2 + ox * 1.5, -H - 70 + oy * 1.5), (-10 + ox, -H + oy)], '#5a6270', 1.05)
    s += f'<path d="M{Wp / 2 + ox / 2:.0f} {-H - 70 + oy / 2:.0f} L{Wp / 2 + ox * 1.5:.0f} {-H - 70 + oy * 1.5:.0f}" stroke="#3a404a" stroke-width="5"/>'
    for x in (60, 260, 460):
        s += f'<rect x="{x}" y="-210" width="140" height="210" fill="#5a6068" stroke="#2a2e34" stroke-width="3"/>' + ''.join(f'<path d="M{x} {y} L{x + 140} {y}" stroke="#3a3e44" stroke-width="2"/>' for y in range(-205, 0, 10))
        s += f'<rect x="{x - 6}" y="-222" width="152" height="12" fill="{tint}"/>'
    s += sign(320, -262, text, '#2a3a4a', '#ffd34d', 32)
    s += ''.join(box(x, 0, 60, 46, 60, c) for x, c in ((Wp + 20, '#c0392b'), (Wp + 30, '#2f6fd1')))[:0]
    s += box(Wp - 60, 0, 70, 30, 50, '#9a7a4a')                                          # pallets by the door
    return s, Wp, H + 70 + d * KY + 40

# ---------------------------------------------------------------- Region 7
def adobe25(wt, storeys=1, text=None, seed=300):
    import buildings as _BW; wt = _BW.WT or wt
    Wp = wt * T; d = 3 * T; H = storeys * ST + 20
    wall, pdef = tex('stucco', '#d8a878', seed)
    s = pdef + ground_shadow(0, Wp, d, 50) + box(0, 0, Wp, H, d, wall, top='#c89868')
    s += box(-6, -H, Wp + 12, 16, d + 4, '#d0a070')                                       # the parapet round the roof
    ox, oy = d * KX, -d * KY
    s += ''.join(f'<rect x="{x}" y="{-H + 18}" width="14" height="12" rx="3" fill="#6a4424" stroke="#3a2410"/>' for x in range(20, int(Wp) - 20, 46))   # the vigas
    for k in range(storeys):
        for x in [40 + i * 110 for i in range(int((Wp - 60) / 110))]:
            if k == 0 and abs(x + 25 - Wp / 2) < 80: continue
            s += window(x, -k * ST - 120, 46, 60, '#a8744a', cross=False) + f'<rect x="{x - 4}" y="{-k * ST - 126}" width="54" height="8" fill="#6a4424"/>'
    s += door(Wp / 2 - 30, 60, 112, '#6a3a1a', frame='#a8744a')
    if text: s += sign(Wp / 2, -ST + 6, text, '#8a4a22', '#fff0d0', 30)
    s += ''.join(f'<path d="M{x - 10} 0 L{x - 13} -22 L{x + 13} -22 L{x + 10} 0 Z" fill="#b8643a" stroke="#6a3418"/><path d="M{x - 8} -22 Q{x} -44 {x + 8} -22" stroke="#4f8a3c" stroke-width="3" fill="none"/>' for x in (24, Wp - 24))
    s += f'<path d="M{Wp - 50 + ox * 0.6} {-H + oy * 0.6} L{Wp - 70 + ox * 0.6} {-H + oy * 0.6 - 70} M{Wp - 30 + ox * 0.6} {-H + oy * 0.6} L{Wp - 50 + ox * 0.6} {-H + oy * 0.6 - 70}" stroke="#6a4424" stroke-width="4"/>'   # a ladder to the roof
    return s, Wp, H + d * KY + 110

def pyramid25(wt, dt, seed=310, cap='#f2c94c'):
    import buildings as _BW; wt = _BW.WT or wt
    Wp = wt * T; d = dt * T; ox, oy = d * KX, -d * KY; Hh = Wp * 0.62
    stone, pdef = tex('stone', '#d8b878', seed)
    ax, ay = Wp / 2 + ox / 2, oy / 2 - Hh
    s = pdef + ground_shadow(0, Wp, d, 160)
    s += face([(Wp, 0), (Wp + ox, oy), (ax, ay)], stone, 0.62) + face([(0, 0), (Wp, 0), (ax, ay)], stone, 0.98)
    for k in range(1, 16):   # the courses of stone on both faces
        t = k / 16
        s += f'<path d="M{t * ax:.0f} {t * ay:.0f} L{Wp + t * (ax - Wp):.0f} {t * ay:.0f} L{Wp + ox + t * (ax - Wp - ox):.0f} {oy + t * (ay - oy):.0f}" stroke="#9a7a48" stroke-width="1.6" fill="none" opacity=".8"/>'
    ct = 0.88
    s += face([(ct * ax, ct * ay), (Wp + ct * (ax - Wp), ct * ay), (ax, ay)], cap, 1.05) + face([(Wp + ct * (ax - Wp), ct * ay), (Wp + ox + ct * (ax - Wp - ox), oy + ct * (ay - oy)), (ax, ay)], cap, 0.7)
    cx = Wp / 2
    s += box(cx - 70, 0, 140, 150, 40, stone) + f'<path d="M{cx - 40} 0 L{cx - 40} -100 L{cx} -130 L{cx + 40} -100 L{cx + 40} 0 Z" fill="#1e140e"/>'
    s += ''.join(f'<path d="M{cx + dx} -150 L{cx + dx} -50" stroke="#8a6a3a" stroke-width="3"/>' for dx in (-58, 58))
    return s, Wp, -ay + 40

def stepped25(wt, levels, tint='#d8c8a8', seed=340, gold=False):
    Wp = wt * T; d = 0.7 * wt * T; stone, pdef = tex('stone', tint, seed)
    s = pdef + ground_shadow(0, Wp, d, 120); h = 78; x = 0; w = Wp; dd = d; y = 0
    for k in range(levels):
        s += box(x, y, w, h, dd, stone)
        s += f'<path d="M{x} {y - h + 6} L{x + w} {y - h + 6}" stroke="{sh(tint, 0.7)}" stroke-width="3"/>'   # a carved band under each terrace
        inset = Wp / (levels * 2 + 2.5); x += inset; w -= 2 * inset; y -= h + inset * KY * 0.9; dd -= inset * 2; y += 0
        x += inset * KX * 0;
    cx = Wp / 2
    sw = 70   # the stair up the middle of the front, its treads lit
    s += face([(cx - sw / 2, 0), (cx + sw / 2, 0), (cx + sw / 2 - 10, y), (cx - sw / 2 + 10, y)], sh(tint, 1.05), 1.0)
    s += ''.join(f'<path d="M{cx - sw / 2 + 2} {yy:.0f} L{cx + sw / 2 - 2} {yy:.0f}" stroke="{sh(tint, 0.65)}" stroke-width="2"/>' for yy in [k * y / 24 for k in range(1, 24)])
    s += box(cx - 80, y, 160, 100, 90, stone) + f'<path d="M{cx - 22} {y} L{cx - 22} {y - 64} L{cx + 22} {y - 64} L{cx + 22} {y} Z" fill="#1e140e"/>'
    s += face([(cx - 92, y - 100), (cx + 92, y - 100), (cx + 92 + 90 * KX, y - 100 - 90 * KY), (cx - 92 + 90 * KX, y - 100 - 90 * KY)], '#c8a040' if gold else sh(tint, 0.85), 1.1)
    return s, Wp, -y + 260

def desert_temple25():
    Wp = 14 * T; d = 5 * T; stone, pdef = tex('stone', '#d0a86a', 320)
    s = pdef + ground_shadow(0, Wp, d, 120)
    s += box(300, -10, Wp - 600, 300, d * 0.8, stone)                                   # the hall behind
    for x in (0, Wp - 300):   # the two pylons, with reliefs and a cornice
        s += box(x, 0, 300, 440, d, stone)
        s += box(x - 8, -440, 316, 22, d + 6, '#c8a060')
        for row in range(3):
            for k in range(3):
                rx, ry = x + 40 + k * 80, -400 + row * 110
                s += f'<rect x="{rx}" y="{ry}" width="60" height="86" fill="#000" opacity=".1"/>' + ''.join(f'<path d="M{rx + 8 + j * 12} {ry + 10} l0 {(j * 13) % 30 + 20}" stroke="#7a5a30" stroke-width="2"/>' for j in range(4))
    s += ''.join(column(x, -10, 270, 18, '#e0c088') for x in range(345, int(Wp) - 330, 70))
    s += box(290, -280, Wp - 580, 26, d * 0.8, '#c8a060')
    cx = Wp / 2
    s += f'<path d="M{cx - 60} -10 L{cx - 60} -200 L{cx + 60} -200 L{cx + 60} -10 Z" fill="#1e140e"/>'
    s += f'<circle cx="{cx}" cy="-236" r="22" fill="#f2c94c" stroke="#a8802a" stroke-width="3"/><path d="M{cx - 24} -236 C{cx - 90} -250 {cx - 130} -226 {cx - 150} -232 C{cx - 120} -214 {cx - 70} -220 {cx - 24} -226 Z M{cx + 24} -236 C{cx + 90} -250 {cx + 130} -226 {cx + 150} -232 C{cx + 120} -214 {cx + 70} -220 {cx + 24} -226 Z" fill="#c8a040" stroke="#8a6a2a"/>'
    for x in (250, Wp - 290):   # two obelisks in front
        s += box(x, 30, 40, 16, 40, '#b8905a') + face([(x + 6, 14), (x + 34, 14), (x + 26, -250), (x + 14, -250)], '#e0c088', 0.98) + face([(x + 34, 14), (x + 34 + 16, 14 - 22), (x + 26 + 8, -262), (x + 26, -250)], '#e0c088', 0.62) + f'<path d="M{x + 14} -250 L{x + 20} -282 L{x + 26} -250 Z" fill="#f2c94c"/>'
    return s, Wp, 440 + d * KY + 80

def sunspire25():
    Wp = 6 * T; cx = Wp / 2; stone, pdef = tex('stone', '#e8c890', 350)
    s = pdef + ground_shadow(0, Wp, 3 * T, 260) + box(10, 0, Wp - 20, 70, 3 * T, stone)
    ox, oy = 2 * T * KX, -2 * T * KY
    b0, b1, tw = cx - 90, cx + 90, 36
    s += face([(b1, -70), (b1 + ox, -70 + oy), (cx + tw + ox * 0.5, -880 + oy * 0.5), (cx + tw, -880)], stone, 0.62)
    s += face([(b0, -70), (b1, -70), (cx + tw, -880), (cx - tw, -880)], stone, 0.98)
    s += ''.join(f'<path d="M{b0 + (cx - tw - b0) * t:.0f} {-70 - 810 * t:.0f} L{b1 + (cx + tw - b1) * t:.0f} {-70 - 810 * t:.0f} L{b1 + ox + (cx + tw + ox * 0.5 - b1 - ox) * t:.0f} {-70 + oy - (810 - oy * 0.5) * t + oy * 0 :.0f}" stroke="#a87a44" stroke-width="2.5" fill="none"/>' for t in [k / 9 for k in range(1, 9)])
    ax, ay = cx + ox * 0.25, -960
    s += face([(cx - tw, -880), (cx + tw, -880), (ax, ay)], '#f2c94c', 1.05) + face([(cx + tw, -880), (cx + tw + ox * 0.5, -880 + oy * 0.5), (ax, ay)], '#f2c94c', 0.68)
    s += f'<circle cx="{ax}" cy="{ay - 10}" r="18" fill="#fff4b0"/><circle cx="{ax}" cy="{ay - 10}" r="80" fill="#fff4b0" opacity=".18"/>'
    s += f'<path d="M{cx - 32} -70 L{cx - 32} -170 Q{cx} -205 {cx + 32} -170 L{cx + 32} -70 Z" fill="#1e140e"/>'
    return s, Wp, 1020

def ruin25(wt=5, tint='#a89a86', seed=330, floor_d=2):
    import buildings as _BW; wt = _BW.WT or wt
    Wp = wt * T; stone, pdef = tex('stone', tint, seed); r = random.Random(seed)
    s = pdef + ground_shadow(0, Wp, 2 * T, 40)
    s += box(0, 0, Wp * 0.55, 150, 50, stone)
    s += face([(0, -150), (30, -168), (60, -140), (100, -172), (Wp * 0.55, -150), (Wp * 0.55 + 50 * KX, -150 - 50 * KY), (30 + 50 * KX, -168 - 50 * KY)], '#8a7c6a', 1.1)
    s += box(Wp * 0.55 + 20, 0, 50, 280, 50, stone) + box(Wp * 0.55 + 14, -280, 62, 16, 56, sh(tint, 0.9))
    s += cyl(Wp - 60, 0, 22, 120, sh(tint, 1.05))
    s += ''.join(f'<g transform="rotate({r.uniform(-8, 8):.0f} {x} -12)"><ellipse cx="{x}" cy="-12" rx="26" ry="16" fill="{sh(tint, 0.95)}" stroke="#5a5048"/><ellipse cx="{x + 18}" cy="-12" rx="10" ry="15" fill="{sh(tint, 1.15)}" stroke="#5a5048"/></g>' for x in (Wp * 0.3, Wp * 0.8))
    s += f'<path d="M40 -30 Q60 -90 50 -150 M150 -20 Q170 -70 160 -120" stroke="#5f8a3a" stroke-width="3" fill="none"/>'
    return s, Wp, 330

def rockarch25():
    Wp = 6 * T; d = 70; gr = uid('ra')
    pdef = f'<linearGradient id="{gr}" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="#d8804a"/><stop offset=".5" stop-color="#b8643a"/><stop offset="1" stop-color="#8a4424"/></linearGradient>'
    rock = f'url(#{gr})'
    outer = [(0, 0), (-6, -130), (40, -230), (130, -275), (230, -270), (320, -220), (Wp, -150), (Wp, 0)]
    inner = [(Wp - 74, 0), (Wp - 86, -110), (Wp - 150, -180), (200, -186), (120, -150), (82, -80), (78, 0)]
    ox, oy = d * KX, -d * KY
    s = pdef + ground_shadow(0, Wp, d, 30)
    s += face([(x + ox, y + oy) for x, y in outer], '#b8643a', 0.6)
    s += f'<path d="{P(outer)[:-1]} L{" L".join(f"{x} {y}" for x, y in inner)} Z" fill="{rock}" stroke="#7a3a1a" stroke-width="1.5"/>'
    s += ''.join(f'<path d="M{x} {y} Q{x + 40} {y - 6} {x + 90} {y + 4}" stroke="#9a4a24" stroke-width="2.5" fill="none" opacity=".8"/>' for x, y in ((30, -200), (150, -252), (280, -210), (10, -110), (Wp - 70, -110), (20, -60), (Wp - 60, -50), (120, -236), (240, -238)))
    s += face([(78, 0), (82, -80), (82 + ox, -80 + oy), (78 + ox, oy)], '#8a4a22', 0.7)
    return s, Wp, 340

# ---------------------------------------------------------------- Region 8
MARBLE = '#f2efe6'
def stylobate(x0, x1, steps, d):
    return ''.join(box(x0 - 16 + k * 12, -k * 16, x1 - x0 + 32 - k * 24, 16, d - k * 10, '#ebe7dc') for k in range(steps))

def gable_roof(x0, x1, y, d, col='#e4e0d6', rise=110):
    ox, oy = d * KX, -d * KY; cx = (x0 + x1) / 2
    s = face([(x0, y), (cx, y - rise), (cx + ox, y - rise + oy), (x0 + ox, y + oy)], col, 1.12)            # the lit slope
    s += face([(x1, y), (x1 + ox, y + oy), (cx + ox, y - rise + oy), (cx, y - rise)], col, 0.66)
    s += face([(x0, y), (x1, y), (cx, y - rise)], sh(col, 1.0), 0.95)
    s += face([(x0 + 40, y - 6), (x1 - 40, y - 6), (cx, y - rise + 20)], sh(col, 0.9), 0.95)              # the pediment's relief
    return s

def parthenon25(wt=12):
    Wp = wt * T; d = 5 * T; s = ground_shadow(0, Wp, d, 80) + stylobate(0, Wp, 3, d)
    base = -48
    s += box(50, base, Wp - 100, 290, d - 70, '#d8d4ca')                                   # the cella behind the columns
    ox, oy = (d - 40) * KX, -(d - 40) * KY
    s += ''.join(column(Wp - 26 + ox * t, base + oy * t, 300, 12) for t in (0.85, 0.62, 0.4, 0.2))   # the side colonnade going back
    s += ''.join(column(x, base, 300) for x in [26 + k * (Wp - 52) / 8 for k in range(9)])
    s += box(6, base - 290, Wp - 12, 34, d - 20, '#eeeae0')
    s += ''.join(f'<rect x="{x}" y="{base - 284}" width="12" height="22" fill="#cfcbc2"/>' for x in range(20, int(Wp) - 20, 38))
    s += gable_roof(-2, Wp + 2, base - 324, d - 20, '#e8e4da', 120)
    return s, Wp, -base + 324 + 120 + d * KY + 40

def rotunda25(wt=12):
    Wp = wt * T; cx = Wp / 2; r = Wp * 0.36; s = ground_shadow(0, Wp, 3 * T, 60)
    s += f'<ellipse cx="{cx}" cy="-14" rx="{r + 46}" ry="{(r + 46) * 0.36}" fill="#ebe7dc" stroke="#b8b4aa"/><ellipse cx="{cx}" cy="-26" rx="{r + 30}" ry="{(r + 30) * 0.36}" fill="#f2efe6" stroke="#b8b4aa"/>'
    s += cyl(cx, -30, r - 18, 270, '#d8d4ca', top=False, ry=(r - 18) * 0.36)
    for k in range(12):   # columns all round; those at the back drawn first
        a = math.pi * (k / 11)
        s += column(cx + r * math.cos(a), -30 - r * 0.3 * math.sin(a), 280, 12) if math.sin(a) > 0.4 else ''
    for k in range(12):
        a = math.pi * (k / 11)
        if math.sin(a) <= 0.4: pass
    s += ''.join(column(cx - r * math.cos(math.pi * k / 7), -30 + r * 0.32 * math.sin(math.pi * k / 7), 280, 13) for k in range(8))
    s += f'<path d="M{cx - r - 12} -310 A{r + 12} {(r + 12) * 0.36} 0 0 0 {cx + r + 12} -310 L{cx + r + 12} -340 A{r + 12} {(r + 12) * 0.36} 0 0 1 {cx - r - 12} -340 Z" fill="#eeeae0" stroke="#a8a49c"/>'
    s += dome(cx, -340, r, '#e0b850')
    return s, Wp, 340 + r * 1.35 + 70

def sky_palace25():
    Wp = 16 * T; d = 5 * T; s = ground_shadow(0, Wp, d, 100) + stylobate(0, Wp, 4, d)
    base = -64; cx = Wp / 2
    for x0, x1, hh in ((20, 280, 300), (Wp - 280, Wp - 20, 300), (230, Wp - 230, 380)):   # two wings and the great hall
        s += box(x0, base, x1 - x0, hh, d - 40, MARBLE, top='#e8e4da')
        s += f'<rect x="{x0}" y="{base - hh}" width="{x1 - x0}" height="10" fill="#c8a040"/>'
    s += ''.join(column(x, base, 300, 12, '#fbfaf6') for x in range(40, 280, 48)) + ''.join(column(x, base, 300, 12, '#fbfaf6') for x in range(int(Wp) - 260, int(Wp) - 20, 48))
    s += ''.join(f'<path d="M{x} {base} L{x} {base - 230} A34 34 0 0 1 {x + 68} {base - 230} L{x + 68} {base} Z" fill="#b8cce8" stroke="#c8a040" stroke-width="3"/><path d="M{x + 8} {base - 30} L{x + 34} {base - 230}" stroke="#fff" stroke-opacity=".4" stroke-width="10"/>' for x in range(300, int(Wp) - 330, 110))
    s += f'<path d="M{cx - 80} {base} L{cx - 80} {base - 260} A80 80 0 0 1 {cx + 80} {base - 260} L{cx + 80} {base} Z" fill="#c8d8f0" stroke="#c8a040" stroke-width="6"/>'
    s += f'<path d="{P([(cx - 150, 0), (cx + 150, 0), (cx + 110, base), (cx - 110, base)])}" fill="#f4f2ec" stroke="#c8c4ba"/>' + ''.join(f'<path d="M{cx - 150 + k * 3.3:.0f} {k * base / 12:.0f} L{cx + 150 - k * 3.3:.0f} {k * base / 12:.0f}" stroke="#c8c4ba" stroke-width="1.5"/>' for k in range(1, 12))
    ox, oy = (d - 40) * KX * 0.5, -(d - 40) * KY * 0.5
    s += dome(150 + ox, base - 300 + oy, 95) + dome(Wp - 150 + ox, base - 300 + oy, 95) + cyl(cx + ox, base - 380 + oy, 150, 70, MARBLE, ry=48) + dome(cx + ox, base - 450 + oy, 160)
    for x, y in ((60, -560), (Wp - 90, -600), (cx - 330, -700)):   # crystals floating round it
        s += f'<path d="M{x} {y} L{x + 14} {y - 40} L{x + 28} {y} L{x + 14} {y + 30} Z" fill="#a8e8f8" stroke="#5ab8d8" stroke-width="2" opacity=".9"/><ellipse cx="{x + 14}" cy="{y}" rx="36" ry="36" fill="#bff0ff" opacity=".18"/>'
    return s, Wp, 64 + 450 + 160 * 1.3 + 60 + 140

def pavilion25():
    Wp = 4 * T; cx = Wp / 2; s = ground_shadow(0, Wp, 2 * T, 30)
    s += f'<ellipse cx="{cx}" cy="-10" rx="{cx + 6}" ry="34" fill="#ebe7dc" stroke="#b8b4aa"/>'
    s += ''.join(column(cx + 92 * math.cos(a), -16 - 24 * math.sin(a), 190, 10) for a in (math.pi * 0.25, math.pi * 0.75)) + ''.join(column(cx + 100 * math.cos(a), -10 + 18 * math.sin(a), 190, 11) for a in (math.pi * 0.1, math.pi * 0.9, math.pi * 0.5))
    g = uid('pv')
    s += f'<radialGradient id="{g}" cx=".35" cy=".3" r=".9"><stop offset="0" stop-color="#fff4c8"/><stop offset="1" stop-color="#b88a30"/></radialGradient><path d="M{cx - 128} -196 Q{cx} -330 {cx + 128} -196 Q{cx} -170 {cx - 128} -196 Z" fill="url(#{g})" stroke="#8a6a2a" stroke-width="2"/>'
    return s, Wp, 350

def sky_arch25():
    Wp = 4 * T; d = 50; s = ground_shadow(0, Wp, d, 30)
    ox, oy = d * KX, -d * KY
    s += face([(Wp, 0), (Wp + ox, oy), (Wp + ox, -330 + oy), (Wp, -330)], MARBLE, 0.62)
    s += face([(-10, -330), (Wp + 10, -330), (Wp + 10 + ox, -330 + oy), (-10 + ox, -330 + oy)], MARBLE, 1.15)
    s += f'<path d="M0 0 L0 -300 L{Wp} -300 L{Wp} 0 L{Wp - 62} 0 L{Wp - 62} -170 A{Wp / 2 - 62} {Wp / 2 - 62} 0 0 0 62 -170 L62 0 Z" fill="{MARBLE}" stroke="#b8b4aa" stroke-width="2"/>'
    s += f'<path d="M62 -170 A{Wp / 2 - 62} {Wp / 2 - 62} 0 0 1 {Wp - 62} -170 L{Wp - 62 + ox * 0.5} {-170 + oy * 0.5} A{Wp / 2 - 62} {Wp / 2 - 62} 0 0 0 {62 + ox * 0.5} {-170 + oy * 0.5} Z" fill="#cfcbc2"/>'
    s += f'<rect x="-10" y="-336" width="{Wp + 20}" height="36" fill="#f8f6f0" stroke="#c8a040" stroke-width="3"/><rect x="{Wp / 2 - 60}" y="-290" width="120" height="30" fill="#e8d088" stroke="#c8a040"/>'
    s += ''.join(f'<rect x="{x}" y="-290" width="20" height="290" fill="#fff" opacity=".35"/>' for x in (12, Wp - 50))
    return s, Wp, 400

def obelisk25():
    Wp = 2 * T; cx = Wp / 2; s = ground_shadow(0, Wp, 40, 60) + box(4, 0, Wp - 8, 36, 40, '#e8e4da')
    ox, oy = 22 * KX, -22 * KY
    s += face([(cx + 30, -36), (cx + 30 + ox, -36 + oy), (cx + 20 + ox, -430 + oy), (cx + 20, -430)], MARBLE, 0.62) + face([(cx - 30, -36), (cx + 30, -36), (cx + 20, -430), (cx - 20, -430)], MARBLE, 0.98)
    s += face([(cx - 20, -430), (cx + 20, -430), (cx + ox / 2, -476)], '#e0b850', 1.05) + face([(cx + 20, -430), (cx + 20 + ox, -430 + oy), (cx + ox / 2, -476)], '#e0b850', 0.66)
    s += ''.join(f'<path d="M{cx - 8} {y} l16 0" stroke="#b8b4aa" stroke-width="2"/>' for y in range(-400, -80, 40))
    return s, Wp, 500

def statue25():
    Wp = 4 * T; cx = Wp / 2; s = ground_shadow(0, Wp, 60, 40) + box(20, 0, Wp - 40, 90, 60, '#e8e4da') + box(10, -90, Wp - 20, 14, 70, '#f4f2ec')
    g = uid('st')
    s += f'<linearGradient id="{g}" x1="0" x2="1"><stop offset="0" stop-color="#fbfaf6"/><stop offset=".6" stop-color="#e8e4da"/><stop offset="1" stop-color="#b8b4aa"/></linearGradient>'
    s += f'<path d="M{cx - 32} -104 L{cx - 24} -236 L{cx + 24} -236 L{cx + 32} -104 Z" fill="url(#{g})" stroke="#a8a49c"/><circle cx="{cx}" cy="-258" r="23" fill="url(#{g})" stroke="#a8a49c"/>'
    s += f'<path d="M{cx - 22} -226 C{cx - 120} -310 {cx - 136} -190 {cx - 112} -140 C{cx - 82} -172 {cx - 52} -192 {cx - 22} -196 Z M{cx + 22} -226 C{cx + 120} -310 {cx + 136} -190 {cx + 112} -140 C{cx + 82} -172 {cx + 52} -192 {cx + 22} -196 Z" fill="url(#{g})" stroke="#a8a49c"/>'
    s += ''.join(f'<path d="M{cx + sgn * (34 + k * 16)} {-232 + k * 8} q{sgn * 10} 20 {sgn * 4} 50" stroke="#c8c4ba" stroke-width="1.5" fill="none"/>' for sgn in (-1, 1) for k in range(4))
    return s, Wp, 330

# ---------------------------------------------------------------- Team Rocket's keep
def rocket_keep25():
    Wp = 10 * T; d = 3 * T; stone, pdef = tex('stone', '#5a5660', 360)
    s = pdef + ground_shadow(0, Wp, d, 80)
    def merlons(x0, w, y, dd):
        return ''.join(box(x0 + k * 34, y, 22, 30, dd * 0.25, stone) for k in range(int(w / 34)))
    s += box(110, 0, Wp - 220, 300, d, stone) + merlons(114, Wp - 230, -300, d)
    for x in (0, Wp - 150):
        s += box(x, 0, 150, 430, d + 20, stone) + merlons(x + 2, 150, -430, d + 20)
        s += f'<path d="M{x + 58} -330 L{x + 58} -290 L{x + 92} -290 L{x + 92} -330 A17 17 0 0 0 {x + 58} -330 Z" fill="#1a1416"/><rect x="{x + 66}" y="-310" width="18" height="18" fill="#ffb347" opacity=".75"/>'
    cx = Wp / 2
    s += f'<path d="M{cx - 64} 0 L{cx - 64} -150 A64 64 0 0 1 {cx + 64} -150 L{cx + 64} 0 Z" fill="#2a1e1a" stroke="#3a3436" stroke-width="10"/>' + ''.join(f'<path d="M{cx - 52 + k * 21} -206 L{cx - 52 + k * 21} 0" stroke="#4a4446" stroke-width="5"/>' for k in range(6))
    for x in (176, Wp - 222):
        s += f'<rect x="{x}" y="-282" width="46" height="112" fill="#b8202a" stroke="#6a0e14"/><path d="M{x} -170 L{x + 23} -154 L{x + 46} -170 Z" fill="#b8202a"/><rect x="{x - 4}" y="-288" width="54" height="8" fill="#c8a040"/><text x="{x + 23}" y="-214" text-anchor="middle" font-family="Arial Black" font-size="34" fill="#f4f0e8">R</text>'
    for x in (cx - 100, cx + 100):
        s += f'<rect x="{x - 3}" y="-150" width="6" height="18" fill="#2a2a2e"/><ellipse cx="{x}" cy="-162" rx="7" ry="11" fill="#ffb347"/><ellipse cx="{x}" cy="-160" rx="40" ry="34" fill="#ffb347" opacity=".14"/>'
    s += plume(Wp - 60 + (d + 20) * KX * 0.5, -470, n=10, drift=0.7, size=0.6, col='#8a8a90', dark=True, seed=3)
    return s, Wp, 480 + d * KY + 160

SHEET_D25 = [('Adobe House', lambda: adobe25(4, seed=301), 'desert_sand'), ('Adobe House (Long)', lambda: adobe25(6, seed=302), 'desert_sand'), ('Oasis Inn', lambda: adobe25(8, 2, 'INN', 303), 'desert_sand'),
             ('Pyramid', lambda: pyramid25(12, 9), 'desert_sand'), ('Great Pyramid', lambda: pyramid25(18, 13, 311), 'desert_sand'), ('Desert Temple', desert_temple25, 'desert_sand'),
             ('Sunspire', sunspire25, 'desert_sand'), ('Ruin', ruin25, 'dry_grass'), ('Desert Ruin', lambda: ruin25(6, '#d0a878', 331), 'desert_sand'),
             ('Step Pyramid', lambda: stepped25(12, 5), 'desert_sand'), ('Ziggurat', lambda: stepped25(14, 4, '#c8a878', 341, True), 'desert_sand'), ('Rock Arch', rockarch25, 'desert_sand'),
             ('Sky Palace', sky_palace25, 'marble'), ('Parthenon', parthenon25, 'marble'), ('Rotunda', rotunda25, 'marble'), ('Small Rotunda', lambda: rotunda25(8), 'marble'),
             ('Pavilion', pavilion25, 'meadow'), ('Sky Arch', sky_arch25, 'marble'), ('Obelisk', obelisk25, 'marble'), ('Guardian Statue', statue25, 'marble'),
             ("Team Rocket's Keep", rocket_keep25, 'basalt_flagstones')]
SHEET_C25 = [('Cooling Tower', cooling_tower, 'asphalt_road'), ('Generator Hall', generator_hall, 'asphalt_road'), ('Turbine Hall', lambda: generator_hall(11, 'TURBINE HALL'), 'asphalt_road'),
             ('Warehouse', warehouse25, 'asphalt_road')]

if __name__ == '__main__':
    out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    for key, lst in (('d25', SHEET_D25), ('c25', SHEET_C25)):
        items = []
        for name, f, fl in lst:
            s, Wp, Hp = f(); items.append([name, s, Wp + 220, Hp, fl])
        (out / f'buildings_{key}.json').write_text(json.dumps({'items': items}), encoding='utf-8')
        print('ok', key, len(items))
