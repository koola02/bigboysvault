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
}

def side(kind):
    Lv, Wv, bh, c0, cl, ch, cargo, col, ex = SPEC[kind]; x0 = -Lv / 2; y0 = -12
    s = f'<ellipse cx="{Wv * KX * 0.5:.0f}" cy="2" rx="{Lv / 2 + 10}" ry="18" fill="#000" opacity=".25"/>'
    s += box(x0, y0, Lv, bh, Wv, col, top=sh(col, 1.1), side=sh(col, 0.8))
    if cargo:   # the truck's box behind its cab
        s += box(x0 + Lv * (c0 + cl) + 8, y0 - bh, Lv * (1 - c0 - cl) - 8, cargo, Wv, sh(col, 0.95) if ex == 'box' else col, top=sh(col, 1.1))
        if ex == 'box': s += f'<text x="{x0 + Lv * 0.62:.0f}" y="{y0 - bh - cargo / 2 + 8:.0f}" text-anchor="middle" font-family="Arial Black" font-size="22" fill="#2a5ab8">DELIVERY</text>'
        if ex == 'garbage': s += ''.join(f'<path d="M{x0 + Lv * (c0 + cl) + 20 + k * 30:.0f} {y0 - bh - 6} L{x0 + Lv * (c0 + cl) + 20 + k * 30:.0f} {y0 - bh - cargo + 6}" stroke="{sh(col, 0.7)}" stroke-width="3"/>' for k in range(9))
    if ex == 'flat': s += box(x0 + Lv * 0.26, y0 - bh, Lv * 0.72, 10, Wv, '#6a4a2a') + box(x0 + Lv * 0.34, y0 - bh - 10, Lv * 0.24, 44, Wv * 0.7, '#a87a4a') + box(x0 + Lv * 0.66, y0 - bh - 10, Lv * 0.24, 36, Wv * 0.7, '#8a8e96')
    if ex == 'bed': s += box(x0 + Lv * 0.62, y0 - bh, Lv * 0.36, 14, Wv, sh(col, 0.85))
    cx0 = x0 + Lv * c0; cw = Lv * cl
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
        for dx in ([cx0 + cw * 0.5] if cw < 140 else [cx0 + cw * 0.36, cx0 + cw * 0.68]) if ex not in ('box', 'flat', 'garbage') else [cx0 + cw]:   # door seams and handles
            s += f'<path d="M{dx:.0f} {y0 - 4} L{dx:.0f} {y0 - bh - ch + 8}" stroke="{sh(col, 0.6)}" stroke-width="1.4"/><rect x="{dx - 18:.0f}" y="{y0 - bh + 4}" width="12" height="3.5" rx="1.5" fill="{sh(col, 0.55)}"/>'
        mx = cx0 + cw - min(26, cw * .15) + 2
        s += f'<path d="M{mx:.0f} {y0 - bh - 2} L{mx + 12:.0f} {y0 - bh - 10}" stroke="#2a2e34" stroke-width="3"/><rect x="{mx + 8:.0f}" y="{y0 - bh - 18}" width="10" height="9" rx="2" fill="{col}" stroke="#2a2e34"/>'   # side mirror
    s += f'<rect x="{x0 - 4}" y="{y0 - 16}" width="16" height="10" rx="3" fill="#3a3e44"/><rect x="{x0 + Lv - 12}" y="{y0 - 16}" width="16" height="10" rx="3" fill="#3a3e44"/>'     # bumpers
    s += f'<path d="M{x0 + Lv - 2} {y0 - bh + 4} L{x0 + Lv - 16} {y0 - bh + 4} L{x0 + Lv - 16} {y0 - bh + 16} L{x0 + Lv - 2} {y0 - bh + 20} Z" fill="#fff8d0" stroke="#5a5e66"/><ellipse cx="{x0 + Lv + 26}" cy="{y0 - bh + 12}" rx="30" ry="9" fill="#fff8d0" opacity=".12"/>'
    s += f'<path d="M{x0 + 1} {y0 - bh + 4} L{x0 + 12} {y0 - bh + 4} L{x0 + 12} {y0 - bh + 18} L{x0 + 1} {y0 - bh + 18} Z" fill="#e0302a" stroke="#6a1410"/>'
    if kind == 'suv': s += f'<path d="M{cx0 + 20} {y0 - bh - ch - 4} L{cx0 + cw - 30} {y0 - bh - ch - 4}" stroke="#1a1a1e" stroke-width="4"/>' + ''.join(f'<rect x="{cx0 + 24 + k * 40}" y="{y0 - bh - ch - 8}" width="4" height="6" fill="#1a1a1e"/>' for k in range(4))
    if ex in ('box', 'flat', 'garbage'): s += f'<rect x="{x0 + Lv * 0.3:.0f}" y="{y0 - 18}" width="44" height="14" rx="4" fill="#8a8e96" stroke="#4a4e56"/>' + ''.join(f'<rect x="{wx + wr - 2:.0f}" y="{y0 - 6}" width="5" height="16" fill="#1a1a1e"/>' for wx in wxs[:1])   # fuel tank, mudflap
    if ex == 'garbage': s += ''.join(f'<path d="M{x0 + k * 16} {y0 - 2} L{x0 + k * 16 + 8} {y0 - 14}" stroke="#f2c12e" stroke-width="5"/>' for k in range(3))
    if ex == 'bus':
        s += f'<rect x="{x0 + Lv - 130}" y="{y0 - bh - ch + 12}" width="50" height="{bh + ch - 16}" fill="{GLASS}" stroke="#2a2e34" stroke-width="2"/><path d="M{x0 + Lv - 105} {y0 - bh - ch + 12} L{x0 + Lv - 105} {y0 - 4}" stroke="#2a2e34" stroke-width="2"/>'
        s += f'<rect x="{x0 + Lv - 70}" y="{y0 - bh - ch - 4}" width="60" height="14" fill="#1a1a1e"/><text x="{x0 + Lv - 40}" y="{y0 - bh - ch + 7}" text-anchor="middle" font-family="Arial Black" font-size="10" fill="#ffb347">12 CITY</text>'
    for wx in wxs: s += wheel(wx, -6, wr)
    return s

def end(kind, front=True):
    """The vehicle seen from its front (coming down the screen) or its back (going up)."""
    Lv, Wv, bh, c0, cl, ch, cargo, col, ex = SPEC[kind]; x0 = -Wv / 2; y0 = -12
    s = f'<ellipse cx="{Lv * KX * 0.5:.0f}" cy="{-Lv * KY * 0.25:.0f}" rx="{Wv / 2 + 20}" ry="{Lv * 0.3:.0f}" fill="#000" opacity=".22"/>'
    s += box(x0, y0, Wv, bh, Lv, col, top=sh(col, 1.1), side=sh(col, 0.8))
    # the cabin (and the truck's box) set back along the length
    a = (1 - c0 - cl) if front else c0
    dz = Lv * (a if front else c0); ox, oy = dz * KX, -dz * KY
    if cargo:
        bz = Lv * (c0 + cl) + 8 if front else 0
        bl = Lv * (1 - c0 - cl) - 8
        if not front: s += box(x0, y0 - bh, Wv, cargo, bl, sh(col, 0.95), top=sh(col, 1.1)) + f'<rect x="{x0 + 8}" y="{y0 - bh - cargo + 8}" width="{Wv - 16}" height="{cargo - 16}" fill="none" stroke="{sh(col, 0.7)}" stroke-width="3"/>'
    cz = Lv * (1 - c0 - cl) if front else Lv * c0
    if cargo and front:
        zf = Lv * (c0 + cl) + 8
        s += box(x0 + zf * KX, y0 - bh - zf * KY, Wv, cargo, Lv * (1 - c0 - cl) - 8, sh(col, 0.95), top=sh(col, 1.1))
    if not (cargo and not front):
        cox, coy = (Lv * c0 if not front else Lv * (1 - c0 - cl) * 0) * KX, 0
        # cab: from depth c0 (front) to c0+cl
        zf = Lv * c0 if front else Lv * (1 - c0 - cl)
        s += box(x0 + 4 + zf * KX, y0 - bh - zf * KY, Wv - 8, ch, Lv * cl, col, top=sh(col, 1.15), side=sh(col, 0.8))
        s += f'<rect x="{x0 + 10 + zf * KX:.0f}" y="{y0 - bh - zf * KY - ch + 5:.0f}" width="{Wv - 20}" height="{ch - 9}" rx="3" fill="{GLASS}" stroke="#2a2e34" stroke-width="1.5"/><path d="M{x0 + 16 + zf * KX:.0f} {y0 - bh - zf * KY - 6:.0f} L{x0 + 34 + zf * KX:.0f} {y0 - bh - zf * KY - ch + 6:.0f}" stroke="#fff" stroke-opacity=".3" stroke-width="5"/>'
    gb = uid('vf')
    s += f'<linearGradient id="{gb}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".25"/><stop offset="1" stop-color="#000" stop-opacity=".2"/></linearGradient><rect x="{x0}" y="{y0 - bh}" width="{Wv}" height="{bh}" fill="url(#{gb})"/>'
    s += f'<rect x="{x0 - 3}" y="{y0 - 10}" width="{Wv + 6}" height="9" rx="3" fill="#3a3e44"/>'                                                             # bumper
    s += f'<rect x="{x0 + Wv / 2 - 13}" y="{y0 - 22}" width="26" height="9" fill="#f4f4f0" stroke="#2a2e34" stroke-width="1"/>'                               # number plate
    zf = Lv * c0 if front else Lv * (1 - c0 - cl)
    if not (cargo and not front): s += ''.join(f'<rect x="{x:.0f}" y="{y0 - bh - zf * KY - 14:.0f}" width="9" height="8" rx="2" fill="{col}" stroke="#2a2e34"/>' for x in (x0 - 6 + zf * KX, x0 + Wv - 3 + zf * KX))   # mirrors
    if front:
        s += f'<rect x="{x0 + Wv * 0.28:.0f}" y="{y0 - bh + 12}" width="{Wv * 0.44:.0f}" height="14" rx="2" fill="#2a2e34"/>' + ''.join(f'<path d="M{x0 + Wv * 0.3:.0f} {y0 - bh + 15 + k * 4} L{x0 + Wv * 0.7:.0f} {y0 - bh + 15 + k * 4}" stroke="#6a7078" stroke-width="1.2"/>' for k in range(3))
        s += ''.join(f'<rect x="{x}" y="{y0 - bh + 7}" width="17" height="10" rx="3" fill="#fff8d0" stroke="#5a5e66"/><circle cx="{x + 8.5}" cy="{y0 - bh + 12}" r="3" fill="#ffffff"/>' for x in (x0 + 3, x0 + Wv - 20))
        if not cargo: s += f'<path d="M{x0 + 16 + zf * KX:.0f} {y0 - bh - zf * KY - 6:.0f} L{x0 + Wv / 2 - 4 + zf * KX:.0f} {y0 - bh - zf * KY - 14:.0f} M{x0 + Wv / 2 + 4 + zf * KX:.0f} {y0 - bh - zf * KY - 6:.0f} L{x0 + Wv - 16 + zf * KX:.0f} {y0 - bh - zf * KY - 14:.0f}" stroke="#1a1a1e" stroke-width="2"/>'   # wipers
    else:
        s += ''.join(f'<rect x="{x}" y="{y0 - bh + 8}" width="14" height="12" rx="2" fill="#e0302a"/>' for x in (x0 + 4, x0 + Wv - 18)) + f'<rect x="{x0 + Wv / 2 - 16}" y="{y0 - bh + 22}" width="32" height="10" fill="#f4f4f0" stroke="#2a2e34"/>'
    if ex == 'police': s += f'<rect x="{x0 + 14 + Lv * 0.4 * KX:.0f}" y="{y0 - bh - ch - Lv * 0.4 * KY - 8:.0f}" width="{(Wv - 28) / 2:.0f}" height="8" fill="#ff4d4d"/><rect x="{x0 + Wv / 2 + Lv * 0.4 * KX:.0f}" y="{y0 - bh - ch - Lv * 0.4 * KY - 8:.0f}" width="{(Wv - 28) / 2:.0f}" height="8" fill="#3f7fff"/>'
    if ex == 'taxi': s += f'<rect x="{x0 + Wv / 2 - 20 + Lv * 0.45 * KX:.0f}" y="{y0 - bh - ch - Lv * 0.45 * KY - 12:.0f}" width="40" height="12" fill="#2a2e34"/>'
    for wx in (x0 + 2, x0 + Wv - 14): s += f'<rect x="{wx}" y="{y0 - 4}" width="12" height="18" rx="3" fill="#1a1a1e"/>'
    return s

def views(kind):
    Lv, Wv = SPEC[kind][0], SPEC[kind][1]
    s1 = min(0.85, 200 / Lv); s2 = min(0.85, 112 / (Wv + Lv * KX))
    return (f'<g transform="translate(-105 -4) scale({s1:.2f})">{side(kind)}</g>'
            f'<g transform="translate({40 - (Wv + Lv * KX) * s2 / 2 + Wv * s2 / 2:.0f} -4) scale({s2:.2f})">{end(kind, True)}</g>'
            f'<g transform="translate({170 - (Wv + Lv * KX) * s2 / 2 + Wv * s2 / 2:.0f} -4) scale({s2:.2f})">{end(kind, False)}</g>')

ITEMS = [(k.capitalize() if k not in ('boxtruck', 'suv') else {'boxtruck': 'Box Truck', 'suv': 'SUV'}[k], k) for k in SPEC]
ITEMS = [(('Delivery Truck' if k == 'boxtruck' else 'Flatbed Truck' if k == 'flatbed' else 'Garbage Truck' if k == 'garbage' else 'City Bus' if k == 'bus' else 'SUV' if k == 'suv' else 'Police Car' if k == 'police' else 'Sports Car' if k == 'sports' else k.capitalize()), k) for k in SPEC]

if __name__ == '__main__':
    from props import DEFS
    out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    props = [[n, views(k)] for n, k in ITEMS]
    (out / 'vehicles.json').write_text(json.dumps({'defs': DEFS, 'props': props, 'floors': {n: 'asphalt_road' for n, _ in ITEMS}, 'wide': [n for n, _ in ITEMS]}), encoding='utf-8')
    print('ok vehicles', len(props))
