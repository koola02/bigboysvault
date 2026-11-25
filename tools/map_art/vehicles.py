# Set 12, sheet b (the owner, 26 Nov 2026: "the city's street furniture and cars - add trucks and other variation"):
# Voltaris City's vehicles in the 2.5D look of the city, each in the three views the roads need (side, front, back;
# the other side is the side flipped): cars, a taxi, a police car, a van, a pickup, an SUV, a sports car, a box truck,
# a flatbed truck, a city bus and a garbage truck. True size at 64 px a map square.
import json, sys, pathlib, math
from buildings import sh, uid
from buildings25 import KX, KY, P, face, box

GLASS = '#5a7a98'
def wheel(x, y, r=17):
    s = f'<circle cx="{x}" cy="{y}" r="{r + 4}" fill="#0e0e10" opacity=".7"/><circle cx="{x}" cy="{y}" r="{r}" fill="#1a1a1e"/><circle cx="{x}" cy="{y}" r="{r - 3}" fill="none" stroke="#2e2e34" stroke-width="2" stroke-dasharray="3 3"/>'
    s += f'<circle cx="{x}" cy="{y}" r="{r * 0.58:.1f}" fill="#b8bec6" stroke="#6a7078"/>' + ''.join(f'<path d="M{x} {y} L{x + r * 0.55 * math.cos(a):.1f} {y + r * 0.55 * math.sin(a):.1f}" stroke="#7a8088" stroke-width="2.2"/>' for a in [k * math.pi * 2 / 5 for k in range(5)])
    return s + f'<circle cx="{x}" cy="{y}" r="{r * 0.18:.1f}" fill="#4a4e56"/><path d="M{x - r * 0.4:.1f} {y - r * 0.35:.1f} A{r * 0.55:.1f} {r * 0.55:.1f} 0 0 1 {x + r * 0.2:.1f} {y - r * 0.52:.1f}" stroke="#fff" stroke-opacity=".5" stroke-width="1.5" fill="none"/>'

SPEC = {   # length, width, body height, cabin start, cabin length, cabin height, cargo (box height or 0), colour, extra
    'sedan': (240, 96, 40, 0.28, 0.46, 32, 0, '#c0392b', ''), 'hatchback': (205, 92, 42, 0.22, 0.58, 34, 0, '#2f6fd1', ''),
    'suv': (250, 104, 52, 0.2, 0.66, 40, 0, '#2a2e34', ''), 'sports': (240, 100, 32, 0.34, 0.36, 24, 0, '#f2c12e', ''),
    'taxi': (240, 96, 40, 0.28, 0.46, 32, 0, '#f2c12e', 'taxi'), 'police': (240, 96, 40, 0.28, 0.46, 32, 0, '#f4f6f8', 'police'),
    'van': (270, 104, 50, 0.04, 0.9, 64, 0, '#f4f6f8', ''), 'pickup': (280, 104, 48, 0.3, 0.3, 40, 0, '#2f9e5a', 'bed'),
    'boxtruck': (380, 120, 54, 0.02, 0.22, 52, 120, '#e8ecf0', 'box'), 'flatbed': (400, 120, 54, 0.02, 0.22, 52, 0, '#2a5ab8', 'flat'),
    'bus': (620, 132, 60, 0.0, 1.0, 96, 0, '#e8b02a', 'bus'), 'garbage': (420, 126, 56, 0.02, 0.22, 56, 110, '#3a8a4a', 'garbage'),
    'jeepney': (330, 104, 50, 0.2, 0.8, 58, 0, '#d8d8dc', 'jeepney'),
}

# ---- the jeepney (the owner, 26 Nov 2026: "Add a jeepney (like the one in the philippines)"): a long chrome-trimmed body,
# a jeep's hood in front with a row of horses and many mirrors, open windows down the sides, a colourful painted
# stripe and its route on the roof sign, the way in at the back with a step and a grab rail.
JEEP_ROUTE = 'CENTRAL - BAYFRONT'
def jeepney_side():
    Lv, Wv, bh, c0, cl, ch, cargo, col, ex = SPEC['jeepney']; x0 = -Lv / 2; y0 = -12
    hood = Lv * c0; px0, px1 = x0, x0 + Lv - hood                       # the passenger body, then the hood at the front (right)
    s = f'<ellipse cx="{Wv * KX * 0.5:.0f}" cy="2" rx="{Lv / 2 + 12}" ry="18" fill="#000" opacity=".25"/>'
    s += box(px0, y0, Lv - hood, bh, Wv, col, top=sh(col, 1.1), side=sh(col, 0.8))                          # lower body
    s += box(px1, y0, hood, bh - 8, Wv, '#e8e8ec', top='#f6f6f8', side='#b8b8c0')                         # the hood
    s += f'<path d="M{px1 + 8} {y0 - bh + 4} L{x0 + Lv - 10} {y0 - bh + 4}" stroke="#a8a8b0" stroke-width="2"/>'
    # the passenger cabin: posts, open windows, the roof with its overhang
    top = y0 - bh - ch
    s += f'<rect x="{px0 + 4}" y="{top}" width="{Lv - hood - 4}" height="{ch}" fill="#2a2e38"/>'
    for k in range(8):
        wx = px0 + 14 + k * 30
        s += f'<rect x="{wx}" y="{top + 10}" width="22" height="{ch - 18}" rx="3" fill="{GLASS}" opacity=".55"/><rect x="{wx + 23}" y="{top}" width="6" height="{ch}" fill="#e8e8ec"/>'
    s += f'<path d="M{px1 - 4} {y0 - bh} L{px1 + 26} {top + 4} L{px1 - 4} {top + 4} Z" fill="{GLASS}" stroke="#2a2e34" stroke-width="1.5"/>'   # windscreen
    s += box(px0 - 6, top + 2, Lv - hood + 40, 12, Wv + 10, '#c8281e', top='#e04030', side='#8a1810')          # the roof
    s += f'<rect x="{px0 + 40}" y="{top - 22}" width="170" height="18" rx="3" fill="#1e3a7a" stroke="#f2c12e" stroke-width="2"/><text x="{px0 + 125}" y="{top - 9}" text-anchor="middle" font-family="Arial Black" font-size="11" fill="#fff">{JEEP_ROUTE}</text>'
    # the paint: a stripe of colours and a name along the body, chrome trim
    for k, c in enumerate(('#d8282a', '#f2c12e', '#2a5ab8', '#2a9e4a')): s += f'<rect x="{px0}" y="{y0 - bh + 8 + k * 6}" width="{Lv - hood}" height="5" fill="{c}"/>'
    s += f'<text x="{px0 + 120}" y="{y0 - 16}" text-anchor="middle" font-family="Brush Script MT, cursive" font-size="20" fill="#2a2e34">Lucky Star</text>'
    s += f'<rect x="{px0}" y="{y0 - 10}" width="{Lv}" height="5" fill="#f4f6f8" stroke="#8a8e96" stroke-width=".8"/>'
    s += f'<path d="M{px0 - 2} {y0 - 6} L{px0 - 2} {y0 - bh - ch + 6}" stroke="#c8ccd2" stroke-width="4"/>'                                # the grab rail at the back
    s += f'<rect x="{px0 - 14}" y="{y0 - 8}" width="20" height="6" fill="#8a8e96"/>'                                                   # the step
    # the front: horses on the hood, the bumper, a big headlight, mirrors
    for k in range(3): hx = x0 + Lv - hood + 14 + k * 16; s += f'<path d="M{hx} {y0 - bh + 6} l2 -14 l6 -4 l2 4 l-3 2 l3 12 Z" fill="#e8e8ec" stroke="#8a8e96" stroke-width=".8"/>'
    s += f'<rect x="{x0 + Lv - 6}" y="{y0 - bh + 2}" width="12" height="{bh - 8}" fill="#c8ccd2"/><circle cx="{x0 + Lv}" cy="{y0 - bh + 14}" r="8" fill="#fff8d0" stroke="#5a5e66"/>'
    s += f'<rect x="{x0 + Lv - 4}" y="{y0 - 18}" width="18" height="10" rx="3" fill="#c8ccd2"/>'
    s += ''.join(f'<path d="M{px1 + 20 + k * 10} {y0 - bh - 2} l6 -14" stroke="#2a2e34" stroke-width="2"/><rect x="{px1 + 22 + k * 10}" y="{y0 - bh - 24}" width="8" height="7" rx="2" fill="#c8ccd2" stroke="#2a2e34"/>' for k in range(2))
    s += f'<path d="M{x0 + 1} {y0 - bh + 4} L{x0 + 10} {y0 - bh + 4} L{x0 + 10} {y0 - bh + 18} L{x0 + 1} {y0 - bh + 18} Z" fill="#e0302a" stroke="#6a1410"/>'
    for wx in (x0 + 60, x0 + Lv - 60): s += f'<path d="M{wx - 26} {y0} A26 26 0 0 1 {wx + 26} {y0} Z" fill="#141416"/>' + wheel(wx, -6, 18)
    return s

def jeepney_end(front=True):
    Lv, Wv, bh, c0, cl, ch, cargo, col, ex = SPEC['jeepney']; x0 = -Wv / 2; y0 = Lv * VY / 2
    Y = lambda z, h: y0 - h - z * VY
    s = f'<ellipse cx="0" cy="{Y(Lv / 2, 0) + 6:.0f}" rx="{Wv / 2 + 14}" ry="{Lv * VY / 2 + 12:.0f}" fill="#000" opacity=".22"/>'
    for zw in (Lv * 0.18, Lv * 0.8): s += ''.join(f'<rect x="{x:.0f}" y="{Y(zw, 0) - 14:.0f}" width="10" height="30" rx="3" fill="#1a1a1e"/>' for x in (x0 - 6, x0 + Wv - 4))
    hood = Lv * c0; zr0, zr1 = (hood, Lv) if front else (0, Lv - hood)
    s += f'<rect x="{x0}" y="{Y(Lv, bh):.0f}" width="{Wv}" height="{Lv * VY:.0f}" fill="{sh(col, 1.08)}" stroke="#00000044"/>'
    s += f'<rect x="{x0 - 5}" y="{Y(zr1, bh + ch + 12):.0f}" width="{Wv + 10}" height="{(zr1 - zr0) * VY:.0f}" rx="4" fill="#d8302a" stroke="#8a1810"/>'   # the roof (red, the owner 26 Nov 2026)
    s += ''.join(f'<rect x="{x0 + 10}" y="{Y(zr1, bh + ch + 12) + 10 + k * 22:.0f}" width="{Wv - 20}" height="3" fill="#8a1810" opacity=".6"/>' for k in range(6))
    s += f'<rect x="{x0}" y="{Y(zr0, bh + ch):.0f}" width="{Wv}" height="{ch}" fill="#2a2e38"/>'
    if front:
        s += f'<rect x="{x0 + 8}" y="{Y(zr0, bh + ch) + 6:.0f}" width="{Wv - 16}" height="{ch - 14}" rx="3" fill="{GLASS}" stroke="#2a2e34" stroke-width="1.5"/>'
        s += f'<rect x="{x0 + 6}" y="{Y(zr0, bh + ch) - 18:.0f}" width="{Wv - 12}" height="16" rx="3" fill="#1e3a7a" stroke="#f2c12e" stroke-width="2"/><text x="0" y="{Y(zr0, bh + ch) - 6:.0f}" text-anchor="middle" font-family="Arial Black" font-size="8" fill="#fff">BAYFRONT</text>'
        s += f'<rect x="{x0 + 10}" y="{Y(0, bh) - 2:.0f}" width="{Wv - 20}" height="{hood * VY:.0f}" fill="#e8e8ec" stroke="#a8a8b0"/>'   # the hood from above
        s += ''.join(f'<path d="M{hx} {Y(hood * 0.5, bh) - 2:.0f} l2 -14 l6 -4 l2 4 l-3 2 l3 12 Z" fill="#f4f6f8" stroke="#8a8e96" stroke-width=".8"/>' for hx in (-22, -4, 14))
        s += f'<rect x="{x0 + 18}" y="{y0 - bh + 4}" width="{Wv - 36}" height="{bh - 18}" rx="3" fill="#c8ccd2" stroke="#8a8e96"/>' + ''.join(f'<path d="M{x0 + 22} {y0 - bh + 9 + k * 5} L{x0 + Wv - 22} {y0 - bh + 9 + k * 5}" stroke="#8a8e96" stroke-width="1.2"/>' for k in range(5))
        s += ''.join(f'<circle cx="{x}" cy="{y0 - bh + 12}" r="8" fill="#fff8d0" stroke="#5a5e66"/>' for x in (x0 + 6, x0 + Wv - 6))
        s += ''.join(f'<rect x="{x}" y="{Y(zr0, bh) - 14:.0f}" width="9" height="8" rx="2" fill="#c8ccd2" stroke="#2a2e34"/>' for x in (x0 - 12, x0 - 4, x0 + Wv - 5, x0 + Wv + 3))
    else:
        s += f'<rect x="{x0 + 24}" y="{Y(0, bh + ch) + 4:.0f}" width="{Wv - 48}" height="{bh + ch - 10}" fill="#14161a"/>'               # the open way in
        s += ''.join(f'<rect x="{x0 + 26}" y="{Y(0, 0) - 8 - k * 9:.0f}" width="{Wv - 52}" height="4" fill="#8a8e96"/>' for k in range(2))
        s += ''.join(f'<path d="M{x} {y0 - 8} L{x} {Y(0, bh + ch) + 6:.0f}" stroke="#c8ccd2" stroke-width="4"/>' for x in (x0 + 22, x0 + Wv - 22))
        for k, c in enumerate(('#d8282a', '#f2c12e', '#2a5ab8')): s += ''.join(f'<rect x="{x}" y="{y0 - bh + 6 + k * 6}" width="18" height="5" fill="{c}"/>' for x in (x0 + 2, x0 + Wv - 20))
        s += ''.join(f'<rect x="{x}" y="{y0 - bh + 26}" width="12" height="10" rx="2" fill="#e0302a" stroke="#6a1410"/>' for x in (x0 + 4, x0 + Wv - 16))
    s += f'<rect x="{x0 - 3}" y="{y0 - 10}" width="{Wv + 6}" height="9" rx="3" fill="#c8ccd2" stroke="#8a8e96"/>'
    return s


def side(kind):
    if kind == 'jeepney': return jeepney_side()
    Lv, Wv, bh, c0, cl, ch, cargo, col, ex = SPEC[kind]; x0 = -Lv / 2; y0 = -12
    s = f'<ellipse cx="{Wv * KX * 0.5:.0f}" cy="2" rx="{Lv / 2 + 10}" ry="18" fill="#000" opacity=".25"/>'
    s += box(x0, y0, Lv, bh, Wv, col, top=sh(col, 1.1), side=sh(col, 0.8))
    # (the owner, 26 Nov 2026: "There are cars driving backwards"): the front is the headlight end, on the right; c0 is
    # the hood's share from the front, so the cab sits there and a truck's load or a pickup's bed behind it
    rear = Lv * (1 - c0 - cl)                     # from the back of the vehicle to the back of the cab
    if cargo:   # the truck's box behind its cab
        s += box(x0, y0 - bh, rear - 8, cargo, Wv, sh(col, 0.95) if ex == 'box' else col, top=sh(col, 1.1))
        if ex == 'box': s += f'<text x="{x0 + (rear - 8) / 2:.0f}" y="{y0 - bh - cargo / 2 + 8:.0f}" text-anchor="middle" font-family="Arial Black" font-size="22" fill="#2a5ab8">DELIVERY</text>'
        if ex == 'garbage': s += ''.join(f'<path d="M{x0 + 20 + k * 30:.0f} {y0 - bh - 6} L{x0 + 20 + k * 30:.0f} {y0 - bh - cargo + 6}" stroke="{sh(col, 0.7)}" stroke-width="3"/>' for k in range(9))
    if ex == 'flat': s += box(x0 + Lv * 0.02, y0 - bh, Lv * 0.72, 10, Wv, '#6a4a2a') + box(x0 + Lv * 0.08, y0 - bh - 10, Lv * 0.24, 44, Wv * 0.7, '#a87a4a') + box(x0 + Lv * 0.4, y0 - bh - 10, Lv * 0.24, 36, Wv * 0.7, '#8a8e96')
    if ex == 'bed': s += box(x0 + Lv * 0.02, y0 - bh, Lv * 0.36, 14, Wv, sh(col, 0.85))
    cx0 = x0 + rear; cw = Lv * cl
    if ex == 'bus':
        s += box(x0, y0 - bh, Lv, ch, Wv, col, top='#f4f6f8') + ''.join(f'<rect x="{x0 + 16 + k * 64}" y="{y0 - bh - ch + 14}" width="52" height="46" rx="4" fill="{GLASS}" stroke="#2a2e34" stroke-width="2"/>' for k in range(9))
        s += f'<rect x="{x0 + Lv - 60}" y="{y0 - bh - ch + 10}" width="40" height="{bh + ch - 14}" fill="{GLASS}" stroke="#2a2e34"/><text x="{x0 + 120}" y="{y0 - 18}" font-family="Arial Black" font-size="18" fill="#2a2e34">VOLTARIS 12</text>'
    else:
        s += f'<path d="{P([(cx0, y0 - bh), (cx0 + cw, y0 - bh), (cx0 + cw - min(26, cw * .15), y0 - bh - ch), (cx0 + min(30, cw * .2), y0 - bh - ch)])}" fill="{col}" stroke="#00000055"/>'
        s += face([(cx0 + min(30, cw * .2), y0 - bh - ch), (cx0 + cw - min(26, cw * .15), y0 - bh - ch), (cx0 + cw - min(26, cw * .15) + Wv * KX * .9, y0 - bh - ch - Wv * KY * .9), (cx0 + min(30, cw * .2) + Wv * KX * .9, y0 - bh - ch - Wv * KY * .9)], sh(col, 1.15), 1.0)
        s += f'<path d="{P([(cx0 + 8, y0 - bh - 3), (cx0 + cw - 8, y0 - bh - 3), (cx0 + cw - min(26, cw * .15) - 3, y0 - bh - ch + 5), (cx0 + min(30, cw * .2) + 3, y0 - bh - ch + 5)])}" fill="{GLASS}" stroke="#2a2e34" stroke-width="1.5"/>'
        if cw > 60: s += f'<path d="M{cx0 + cw * 0.5:.0f} {y0 - bh - 3} L{cx0 + cw * 0.5:.0f} {y0 - bh - ch + 5}" stroke="{col}" stroke-width="5"/>'
        s += f'<path d="M{cx0 + cw * 0.25:.0f} {y0 - bh - ch + 8} L{cx0 + cw * 0.4:.0f} {y0 - bh - 6}" stroke="#fff" stroke-opacity=".3" stroke-width="6"/>'
    if ex == 'taxi': s += box(-26 + Wv * KX * .45, y0 - bh - ch - Wv * KY * .45, 52, 14, 20, '#2a2e34') + f'<text x="{Wv * KX * .45 + 2:.0f}" y="{y0 - bh - ch - Wv * KY * .45 - 3:.0f}" text-anchor="middle" font-family="Arial Black" font-size="10" fill="#f2c12e">TAXI</text>' + ''.join(f'<rect x="{x0 + 20 + k * 20}" y="{y0 - 20}" width="10" height="10" fill="#2a2e34"/>' for k in range(10))
    if ex == 'police': s += box(-30 + Wv * KX * .45, y0 - bh - ch - Wv * KY * .45, 60, 10, 18, '#2a2e34') + f'<rect x="{-28 + Wv * KX * .45:.0f}" y="{y0 - bh - ch - Wv * KY * .45 - 9:.0f}" width="26" height="7" fill="#ff4d4d"/><rect x="{Wv * KX * .45:.0f}" y="{y0 - bh - ch - Wv * KY * .45 - 9:.0f}" width="26" height="7" fill="#3f7fff"/>' + f'<rect x="{x0 + 40}" y="{y0 - bh + 8}" width="{Lv - 80}" height="16" fill="#1e3a7a"/><text x="0" y="{y0 - bh + 21}" text-anchor="middle" font-family="Arial Black" font-size="13" fill="#fff">POLICE</text>'
    gb = uid('vb')
    s += f'<linearGradient id="{gb}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity=".28"/><stop offset=".45" stop-color="#ffffff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></linearGradient><rect x="{x0}" y="{y0 - bh}" width="{Lv}" height="{bh}" fill="url(#{gb})"/>'
    s += f'<path d="M{x0 + 4} {y0 - bh * 0.55:.0f} L{x0 + Lv - 4} {y0 - bh * 0.55:.0f}" stroke="{sh(col, 1.35)}" stroke-width="1.6" opacity=".8"/>'          # the trim line catching the light
    wxs = [x0 + 50, x0 + Lv - 50] if Lv < 300 else [x0 + 70, x0 + Lv * 0.55, x0 + Lv - 60]; wr = 17 if Lv < 300 else 22
    s += ''.join(f'<path d="M{wx - wr - 6} {y0} A{wr + 6} {wr + 6} 0 0 1 {wx + wr + 6} {y0} Z" fill="#141416"/>' for wx in wxs)                           # wheel arches
    if ex != 'bus':
        for dx in ([cx0 + cw * 0.5] if cw < 140 else [cx0 + cw * 0.36, cx0 + cw * 0.68]) if ex not in ('box', 'flat', 'garbage') else [cx0 + cw * 0.15]:   # door seams and handles
            s += f'<path d="M{dx:.0f} {y0 - 4} L{dx:.0f} {y0 - bh - ch + 8}" stroke="{sh(col, 0.6)}" stroke-width="1.4"/><rect x="{dx - 18:.0f}" y="{y0 - bh + 4}" width="12" height="3.5" rx="1.5" fill="{sh(col, 0.55)}"/>'
        mx = cx0 + cw - min(26, cw * .15) + 2
        s += f'<path d="M{mx:.0f} {y0 - bh - 2} L{mx + 12:.0f} {y0 - bh - 10}" stroke="#2a2e34" stroke-width="3"/><rect x="{mx + 8:.0f}" y="{y0 - bh - 18}" width="10" height="9" rx="2" fill="{col}" stroke="#2a2e34"/>'   # side mirror
    s += f'<rect x="{x0 - 4}" y="{y0 - 16}" width="16" height="10" rx="3" fill="#3a3e44"/><rect x="{x0 + Lv - 12}" y="{y0 - 16}" width="16" height="10" rx="3" fill="#3a3e44"/>'     # bumpers
    s += f'<path d="M{x0 + Lv - 2} {y0 - bh + 4} L{x0 + Lv - 16} {y0 - bh + 4} L{x0 + Lv - 16} {y0 - bh + 16} L{x0 + Lv - 2} {y0 - bh + 20} Z" fill="#fff8d0" stroke="#5a5e66"/><ellipse cx="{x0 + Lv + 26}" cy="{y0 - bh + 12}" rx="30" ry="9" fill="#fff8d0" opacity=".12"/>'
    s += f'<path d="M{x0 + 1} {y0 - bh + 4} L{x0 + 12} {y0 - bh + 4} L{x0 + 12} {y0 - bh + 18} L{x0 + 1} {y0 - bh + 18} Z" fill="#e0302a" stroke="#6a1410"/>'
    if kind == 'suv': s += f'<path d="M{cx0 + 20} {y0 - bh - ch - 4} L{cx0 + cw - 30} {y0 - bh - ch - 4}" stroke="#1a1a1e" stroke-width="4"/>' + ''.join(f'<rect x="{cx0 + 24 + k * 40}" y="{y0 - bh - ch - 8}" width="4" height="6" fill="#1a1a1e"/>' for k in range(4))
    if ex in ('box', 'flat', 'garbage'): s += f'<rect x="{x0 + Lv * 0.62:.0f}" y="{y0 - 18}" width="44" height="14" rx="4" fill="#8a8e96" stroke="#4a4e56"/>' + ''.join(f'<rect x="{wx + wr - 2:.0f}" y="{y0 - 6}" width="5" height="16" fill="#1a1a1e"/>' for wx in wxs[:1])   # fuel tank, mudflap
    if ex == 'garbage': s += ''.join(f'<path d="M{x0 + k * 16} {y0 - 2} L{x0 + k * 16 + 8} {y0 - 14}" stroke="#f2c12e" stroke-width="5"/>' for k in range(3))
    if ex == 'bus':
        s += f'<rect x="{x0 + Lv - 130}" y="{y0 - bh - ch + 12}" width="50" height="{bh + ch - 16}" fill="{GLASS}" stroke="#2a2e34" stroke-width="2"/><path d="M{x0 + Lv - 105} {y0 - bh - ch + 12} L{x0 + Lv - 105} {y0 - 4}" stroke="#2a2e34" stroke-width="2"/>'
        s += f'<rect x="{x0 + Lv - 70}" y="{y0 - bh - ch - 4}" width="60" height="14" fill="#1a1a1e"/><text x="{x0 + Lv - 40}" y="{y0 - bh - ch + 7}" text-anchor="middle" font-family="Arial Black" font-size="10" fill="#ffb347">12 CITY</text>'
    for wx in wxs: s += wheel(wx, -6, wr)
    return s

VY = 0.6   # how much of a vehicle's length shows going up the screen (seen from above and in front)
def end(kind, front=True):
    """The vehicle seen from its front (coming down the screen) or its back (going up), its length running straight up
    the screen: the near face, then the hood or the boot, the windscreen or rear window, the roof, and the far end.
    The middle of its length is at 0 (where the lane's car is)."""
    if kind == 'jeepney': return jeepney_end(front)
    Lv, Wv, bh, c0, cl, ch, cargo, col, ex = SPEC[kind]; x0 = -Wv / 2; y0 = Lv * VY / 2
    Y = lambda z, h: y0 - h - z * VY            # z: along the length from the near end, h: height
    def block(xa, w, zn, zf, h0, h1, fill, top, near=None):
        out = f'<rect x="{xa:.1f}" y="{Y(zf, h1):.1f}" width="{w:.1f}" height="{(zf - zn) * VY:.1f}" fill="{top}" stroke="#00000044" stroke-width="1"/>'
        return out + f'<rect x="{xa:.1f}" y="{Y(zn, h1):.1f}" width="{w:.1f}" height="{h1 - h0:.1f}" fill="{near or fill}" stroke="#00000055" stroke-width="1"/>'
    # where things are along the length, measured from the near end
    hood, cab = Lv * c0, Lv * cl
    zc0, zc1 = (hood, hood + cab) if front else (Lv - hood - cab, Lv - hood)
    s = f'<ellipse cx="0" cy="{Y(Lv / 2, 0) + 6:.0f}" rx="{Wv / 2 + 14}" ry="{Lv * VY / 2 + 12:.0f}" fill="#000" opacity=".22"/>'
    for zw in (Lv * 0.18, Lv * 0.8):            # the wheels, just showing at the sides
        s += ''.join(f'<rect x="{x:.0f}" y="{Y(zw, 0) - 14:.0f}" width="10" height="30" rx="3" fill="#1a1a1e"/>' for x in (x0 - 6, x0 + Wv - 4))
    s += block(x0, Wv, 0, Lv, 0, bh, col, sh(col, 1.1))                       # the body
    g = uid('vt'); s += f'<linearGradient id="{g}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".18"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".16"/></linearGradient><rect x="{x0}" y="{Y(Lv, bh):.0f}" width="{Wv}" height="{Lv * VY:.0f}" fill="url(#{g})"/>'
    # a truck's load: drawn before the cab when it is further away (front view), after it when nearer (back view)
    load = ''
    if cargo:
        zl0, zl1 = (hood + cab + 8, Lv) if front else (0, Lv - hood - cab - 8)
        load = block(x0, Wv, zl0, zl1, bh, bh + cargo, sh(col, 0.95), sh(col, 1.12))
        if not front: load += f'<rect x="{x0 + 8}" y="{Y(0, bh + cargo) + 8:.0f}" width="{Wv - 16}" height="{cargo - 16}" fill="none" stroke="{sh(col, 0.7)}" stroke-width="3"/>'
    if ex == 'flat': load = block(x0 + Wv * 0.15, Wv * 0.7, *((hood + cab + 20, Lv * 0.6) if front else (Lv * 0.06, Lv * 0.46)), bh, bh + 40, '#a87a4a', '#c8965a') + block(x0 + Wv * 0.15, Wv * 0.7, *((Lv * 0.64, Lv * 0.96) if front else (Lv * 0.5, Lv * 0.7)), bh, bh + 34, '#8a8e96', '#a8acb4')
    if ex == 'bed': load = block(x0 + 6, Wv - 12, *((hood + cab + 6, Lv - 6) if front else (6, Lv - hood - cab - 6)), bh, bh + 12, sh(col, 0.85), sh(col, 0.6))
    if front: s += load
    # the cab: its roof, and its windscreen (front) or rear window (back) facing us
    cabh = ch if ex != 'bus' else ch
    sl = 8 if ex in ('bus', 'box', 'flat', 'garbage') or kind == 'van' else min(cab * 0.3, cabh * 1.1)   # the windscreen leans back
    xl, xr, inset = x0 + 5, x0 + Wv - 5, 7
    s += f'<rect x="{xl + inset:.1f}" y="{Y(zc1, bh + cabh):.1f}" width="{xr - xl - 2 * inset:.1f}" height="{(zc1 - zc0 - sl) * VY:.1f}" rx="5" fill="{sh(col, 1.18)}" stroke="#00000044"/>'   # the roof
    s += f'<path d="M{xl} {Y(zc0, bh):.1f} L{xr} {Y(zc0, bh):.1f} L{xr - inset} {Y(zc0 + sl, bh + cabh):.1f} L{xl + inset} {Y(zc0 + sl, bh + cabh):.1f} Z" fill="{GLASS}" stroke="#2a2e34" stroke-width="1.5"/>'
    s += ''.join(f'<path d="M{x:.1f} {Y(zc0, bh):.1f} L{x + (inset if x < 0 else -inset):.1f} {Y(zc0 + sl, bh + cabh):.1f} L{x + (inset if x < 0 else -inset):.1f} {Y(zc1, bh + cabh):.1f} L{x:.1f} {Y(zc1, bh):.1f} Z" fill="{sh(col, 0.85)}" stroke="#00000033"/>' for x in (xl, xr))   # the pillars
    s += f'<path d="M{xl + 10} {Y(zc0 + sl * 0.8, bh + cabh * 0.8):.0f} L{xl + 22} {Y(zc0, bh) - 4:.0f}" stroke="#fff" stroke-opacity=".3" stroke-width="5"/>'
    if ex == 'bus': s += ''.join(f'<rect x="{x:.0f}" y="{Y(zc0 + k * 64 + 20, bh + cabh):.0f}" width="6" height="{40 * VY:.0f}" fill="{GLASS}"/>' for k in range(8) for x in (x0 + 5, x0 + Wv - 11))
    if not front: s += load
    if ex == 'taxi': s += block(-22, 44, (zc0 + zc1) / 2 - 10, (zc0 + zc1) / 2 + 10, bh + cabh, bh + cabh + 12, '#2a2e34', '#3a3e44')
    if ex == 'police': s += f'<rect x="{x0 + 14}" y="{Y((zc0 + zc1) / 2, bh + cabh) - 8:.0f}" width="{(Wv - 28) / 2:.0f}" height="10" fill="#ff4d4d"/><rect x="{x0 + Wv / 2}" y="{Y((zc0 + zc1) / 2, bh + cabh) - 8:.0f}" width="{(Wv - 28) / 2:.0f}" height="10" fill="#3f7fff"/>'
    s += ''.join(f'<rect x="{x:.0f}" y="{Y(zc0, bh) - 12:.0f}" width="9" height="8" rx="2" fill="{col}" stroke="#2a2e34"/>' for x in (x0 - 7, x0 + Wv - 2))   # mirrors
    # the near face: grille and headlights, or tail lights; bumper and number plate
    s += f'<rect x="{x0 - 3}" y="{y0 - 10}" width="{Wv + 6}" height="9" rx="3" fill="#3a3e44"/><rect x="{x0 + Wv / 2 - 13}" y="{y0 - 22}" width="26" height="9" fill="#f4f4f0" stroke="#2a2e34" stroke-width="1"/>'
    if front:
        s += f'<rect x="{x0 + Wv * 0.28:.0f}" y="{y0 - bh + 10}" width="{Wv * 0.44:.0f}" height="12" rx="2" fill="#2a2e34"/>' + ''.join(f'<path d="M{x0 + Wv * 0.3:.0f} {y0 - bh + 13 + k * 4} L{x0 + Wv * 0.7:.0f} {y0 - bh + 13 + k * 4}" stroke="#6a7078" stroke-width="1.2"/>' for k in range(2))
        s += ''.join(f'<rect x="{x}" y="{y0 - bh + 6}" width="17" height="10" rx="3" fill="#fff8d0" stroke="#5a5e66"/><circle cx="{x + 8.5}" cy="{y0 - bh + 11}" r="3" fill="#fff"/>' for x in (x0 + 3, x0 + Wv - 20))
    else:
        s += ''.join(f'<rect x="{x}" y="{y0 - bh + 7}" width="14" height="11" rx="2" fill="#e0302a" stroke="#6a1410"/>' for x in (x0 + 4, x0 + Wv - 18))
    return s

def side_left(kind):
    """The side view facing left: the right-facing picture mirrored, its writing turned back so it still reads."""
    import re
    s = side(kind)
    s = re.sub(r'<text ([^>]*?)x="([-\d.]+)"', lambda m: f'<text transform="translate({2 * float(m.group(2)):.1f} 0) scale(-1 1)" {m.group(1)}x="{m.group(2)}"', s)
    return f'<g transform="scale(-1 1)">{s}</g>'

def views(kind):
    Lv, Wv = SPEC[kind][0], SPEC[kind][1]
    sp = SPEC[kind]; s1 = min(0.85, 200 / Lv); tall = sp[2] + max(sp[5], sp[6]) + Lv * VY; s2 = min(0.85, 100 / Wv, 230 / tall)
    return (f'<g transform="translate(-105 -4) scale({s1:.2f})">{side(kind)}</g>'
            f'<g transform="translate(60 {-4 - Lv * VY / 2 * s2:.0f}) scale({s2:.2f})">{end(kind, True)}</g>'
            f'<g transform="translate(170 {-4 - Lv * VY / 2 * s2:.0f}) scale({s2:.2f})">{end(kind, False)}</g>')

ITEMS = [(k.capitalize() if k not in ('boxtruck', 'suv') else {'boxtruck': 'Box Truck', 'suv': 'SUV'}[k], k) for k in SPEC]
ITEMS = [(('Delivery Truck' if k == 'boxtruck' else 'Flatbed Truck' if k == 'flatbed' else 'Garbage Truck' if k == 'garbage' else 'City Bus' if k == 'bus' else 'SUV' if k == 'suv' else 'Police Car' if k == 'police' else 'Jeepney' if k == 'jeepney' else 'Sports Car' if k == 'sports' else k.capitalize()), k) for k in SPEC]

if __name__ == '__main__':
    from props import DEFS
    out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    props = [[n, views(k)] for n, k in ITEMS]
    (out / 'vehicles.json').write_text(json.dumps({'defs': DEFS, 'props': props, 'floors': {n: 'asphalt_road' for n, _ in ITEMS}, 'wide': [n for n, _ in ITEMS]}), encoding='utf-8')
    print('ok vehicles', len(props))
