# Set 12, sheet c (the owner, 26 Nov 2026: "Yes and yes": redo Pinewood's Japanese houses, its shrine and its big screen
# too, so nothing is left in the old design): eight Japanese homes kept Japanese (plaster and dark timber, shoji and
# lattice windows, a noren at the door, grey tiled, thatched or modern roofs, a veranda or a garden), the shrine with its
# torii, and the Pinewood Screen. Only a little roof shows (the owner's rule), footprints as on the map.
import json, sys, pathlib, random, math
from buildings import sign, sh, uid, wall_pattern, T, ST
from buildings25 import KX, KY, P, face, box, cyl, ground_shadow
from stalls import tiled_roof, noren, lantern

HOUSE = {   # roof, roof colour, wall, timber, noren, roof kind, windows, extra
    'home1': ('#3f4a63', '#f1ebdd', '#4a2e18', '#1f2f6a', 'hip', 'shoji', ''), 'home2': ('#2f3b38', '#efe6d2', '#3a2616', '#a8302a', 'gable', 'koshi', ''),
    'home3': ('#6a5236', '#d6b98a', '#5a3a22', '#2f6a3a', 'thatch', 'koshi', ''), 'home4': ('#3f4a63', '#f1ebdd', '#3a2616', '#5a2a6a', 'two', 'shoji', ''),
    'home5': ('#2a2e38', '#e9e3d5', '#2f2a26', '#3a3f4a', 'modern', 'slat', ''), 'home6': ('#2f3b38', '#f1ebdd', '#4a2e18', '#2f6a3a', 'hip', 'shoji', 'garden'),
    'home7': ('#55404c', '#efe6d2', '#3a2616', '#c2577e', 'gable', 'shoji', ''), 'home8': ('#4a3a32', '#e2c99c', '#4a2e18', '#a8302a', 'hip', 'koshi', 'engawa'),
}

def shoji(x, y, w, h, timber):
    s = f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="#f6f1e4" stroke="{timber}" stroke-width="3"/>'
    s += ''.join(f'<path d="M{x + k * w / 4:.0f} {y} L{x + k * w / 4:.0f} {y + h}" stroke="{timber}" stroke-width="1.4"/>' for k in range(1, 4))
    s += ''.join(f'<path d="M{x} {y + k * h / 3:.0f} L{x + w} {y + k * h / 3:.0f}" stroke="{timber}" stroke-width="1.4"/>' for k in range(1, 3))
    return s + f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="#ffe8b0" opacity=".12"/>'

def koshi(x, y, w, h, timber):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="#2a1a10"/>' + ''.join(f'<rect x="{x + 3 + k * 7:.0f}" y="{y}" width="4" height="{h}" fill="{timber}"/>' for k in range(int((w - 3) / 7)))

def slat(x, y, w, h, timber):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="#5a7a98"/>' + ''.join(f'<rect x="{x}" y="{y + k * 8}" width="{w}" height="4" fill="{timber}"/>' for k in range(int(h / 8)))

def pine_bonsai(x, y):
    return (f'<path d="M{x} {y} C{x - 4} {y - 20} {x + 10} {y - 30} {x + 2} {y - 46}" stroke="#4a3020" stroke-width="5" fill="none"/>'
            + ''.join(f'<ellipse cx="{x + dx}" cy="{y + dy}" rx="{rx}" ry="{rx * 0.45:.0f}" fill="#2f5a34" stroke="#1a3a20"/>' for dx, dy, rx in ((-12, -34, 18), (14, -46, 16), (2, -60, 14))))

def stone_lantern(x, y):
    return (box(x - 14, y, 28, 8, 14, '#9a968e') + box(x - 5, y - 8, 10, 30, 8, '#a8a49c') + box(x - 15, y - 38, 30, 22, 16, '#b0aca4')
            + f'<rect x="{x - 7}" y="{y - 34}" width="14" height="12" fill="#ffd27a" opacity=".9"/>' + face([(x - 20, y - 38), (x + 20, y - 38), (x + 4, y - 54)], '#8a867e', 1.0))

def house(kind, wt):
    import buildings as _BW; wt = _BW.WT or wt
    rc, wall, timber, nr, rk, win, ex = HOUSE[kind]; Wp = wt * T; cx = Wp / 2
    two = rk == 'two'; H = (2 * ST if two else ST + 30)
    pid, pdef = wall_pattern('stucco', wall, random.Random(hash(kind) % 99))
    s = pdef + f'<path d="M0 0 L{Wp} 0 L{Wp + 40} 24 L40 24 Z" fill="#000" opacity=".2"/>'
    s += f'<rect x="0" y="{-H}" width="{Wp}" height="{H}" fill="url(#{pid})"/><rect x="0" y="-16" width="{Wp}" height="16" fill="#6a5a4a"/>'
    s += ''.join(f'<rect x="{x}" y="{-H}" width="9" height="{H}" fill="{timber}"/>' for x in [0, Wp - 9] + [Wp * k / 4 - 4 for k in (1, 2, 3)])
    s += f'<rect x="0" y="{-H + 26}" width="{Wp}" height="7" fill="{timber}"/>'
    # windows each side of the door, the door with its noren
    wfun = {'shoji': shoji, 'koshi': koshi, 'slat': slat}[win]
    for x in (Wp * 0.1, Wp * 0.62):
        s += wfun(x, -ST + 26, Wp * 0.26, 70, timber)
    if two:
        s += tiled_roof(0, Wp, -ST + 2, 22, rc) + ''.join(wfun(x, -H + 40, Wp * 0.3, 64, timber) for x in (Wp * 0.1, Wp * 0.6))
    s += f'<rect x="{cx - 44}" y="-126" width="88" height="110" fill="#3a2a1e"/><rect x="{cx - 40}" y="-122" width="40" height="106" fill="#e8dcc4" stroke="{timber}" stroke-width="2"/><rect x="{cx}" y="-122" width="40" height="106" fill="#e8dcc4" stroke="{timber}" stroke-width="2"/>'
    s += noren(cx - 44, cx + 44, -126, nr, panels=3, h=40)
    s += f'<rect x="{cx - 56}" y="-6" width="112" height="10" fill="#9a968e"/>'
    if ex == 'engawa':   # a wooden veranda along the front
        s += box(-6, 0, Wp + 12, 16, 30, '#a8784a', top='#c8945a') + ''.join(f'<path d="M{x} -16 L{x + 6} -16" stroke="#7a5030" stroke-width="2"/>' for x in range(0, int(Wp), 24))
    # the roof, only a little of it
    if rk in ('hip', 'gable', 'two'):
        s += tiled_roof(0, Wp, -H, 30, rc)
        if rk == 'gable': s += face([(cx - 50, -H - 26), (cx + 50, -H - 26), (cx, -H - 62)], sh(wall, 0.95), 1.0) + f'<path d="M{cx - 58} {-H - 24} L{cx} {-H - 68} L{cx + 58} {-H - 24}" stroke="{sh(rc, 0.5)}" stroke-width="7" fill="none"/>'
    elif rk == 'thatch':
        g = uid('th')
        s += f'<linearGradient id="{g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{sh(rc, 1.25)}"/><stop offset="1" stop-color="{sh(rc, 0.75)}"/></linearGradient>'
        s += f'<path d="M-30 {-H + 6} Q{cx} {-H - 30} {Wp + 30} {-H + 6} L{Wp - 10} {-H - 56} Q{cx} {-H - 76} 10 {-H - 56} Z" fill="url(#{g})" stroke="{sh(rc, 0.5)}" stroke-width="2"/>'
        s += ''.join(f'<path d="M{x} {-H + 4} l3 -18" stroke="{sh(rc, 0.6)}" stroke-width="1.4"/>' for x in range(-24, int(Wp) + 26, 9))
        s += f'<path d="M10 {-H - 58} Q{cx} {-H - 80} {Wp - 10} {-H - 58}" stroke="{sh(rc, 0.45)}" stroke-width="10" fill="none"/>'
    else:   # modern: a thin dark flat roof with a deep overhang
        s += box(-16, -H, Wp + 32, 14, 30, rc, top=sh(rc, 1.2))
    if ex == 'garden': s += pine_bonsai(-30, 0) + stone_lantern(Wp + 34, 0)
    s += lantern(Wp - 26, -150, '#e03a2e')
    return s, Wp, H + 140

def shrine(wt=9):
    import buildings as _BW; wt = _BW.WT or wt
    Wp = wt * T; cx = Wp / 2; H = 190; red = '#c8302a'
    s = ground_shadow(0, Wp, 60, 50)
    s += ''.join(box(cx - 200 + k * 16, -k * 10 - 40, 400 - k * 32, 10, 60, '#a8a49c') for k in range(3))   # stone steps up to the hall
    base = -70
    s += box(cx - 190, base, 380, 20, 70, '#8a867e')
    s += box(cx - 170, base - 20, 340, H, 60, '#efe6d2', top='#3a3e48')
    s += ''.join(cyl(x, base - 20, 10, H, red, top=False) for x in (cx - 150, cx - 60, cx + 60, cx + 150))
    s += f'<rect x="{cx - 50}" y="{base - 160}" width="100" height="140" fill="#3a1a10"/><path d="M{cx - 120} {base - H - 4} Q{cx} {base - H + 30} {cx + 120} {base - H - 4}" stroke="#e8dcb0" stroke-width="12" fill="none"/>'   # the sacred rope
    s += ''.join(f'<path d="M{cx + dx} {base - H + 14} l-4 14 l8 0 Z" fill="#f4f4f4"/>' for dx in (-60, 0, 60))
    s += box(cx - 40, base - 20, 80, 30, 30, '#6a4424') + f'<path d="M{cx - 36} {base - 36} L{cx + 36} {base - 36}" stroke="#a87a44" stroke-width="2"/>'        # the offering box
    s += tiled_roof(cx - 190, cx + 190, base - H - 20, 50, '#2a3a38')
    s += f'<path d="M{cx - 30} {base - H - 70} L{cx} {base - H - 96} L{cx + 30} {base - H - 70}" stroke="#2a3a38" stroke-width="8" fill="none"/>'
    # the torii in front
    tx0, tx1, ty = cx - 160, cx + 160, 40
    s += ''.join(cyl(x, ty, 13, 230, red, top=False) + f'<rect x="{x - 16}" y="{ty - 10}" width="32" height="12" fill="#1a1a1e"/>' for x in (tx0 + 40, tx1 - 40))
    s += f'<path d="M{tx0 - 10} {ty - 236} Q{cx} {ty - 254} {tx1 + 10} {ty - 236} L{tx1 + 4} {ty - 222} Q{cx} {ty - 236} {tx0 - 4} {ty - 222} Z" fill="#1a1a1e"/>'
    s += f'<rect x="{tx0 + 10}" y="{ty - 220}" width="{tx1 - tx0 - 20}" height="18" fill="{red}" stroke="#6a1410"/><rect x="{cx - 18}" y="{ty - 222}" width="36" height="40" fill="{red}" stroke="#6a1410"/><rect x="{cx - 12}" y="{ty - 216}" width="24" height="28" fill="#1a1a1e"/>'
    s += f'<rect x="{tx0 + 20}" y="{ty - 186}" width="{tx1 - tx0 - 40}" height="14" fill="{red}" stroke="#6a1410"/>'
    s += stone_lantern(tx0 - 30, ty + 10) + stone_lantern(tx1 + 30, ty + 10)
    return s, Wp, 520

def screen(wt=5):
    import buildings as _BW; wt = _BW.WT or wt
    Wp = wt * T; cx = Wp / 2
    s = f'<path d="M20 0 L{Wp - 20} 0 L{Wp + 20} 24 L60 24 Z" fill="#000" opacity=".2"/>'
    s += ''.join(box(x, 0, 18, 150, 18, '#3a3e48') for x in (40, Wp - 58))
    s += box(0, -140, Wp, 190, 26, '#2a2e38')
    g = uid('sc')
    s += f'<linearGradient id="{g}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3a7ad8"/><stop offset=".55" stop-color="#5ac8e8"/><stop offset="1" stop-color="#f2c12e"/></linearGradient>'
    s += f'<rect x="12" y="-320" width="{Wp - 24}" height="166" fill="url(#{g})"/>'
    s += f'<circle cx="{cx - 70}" cy="-238" r="44" fill="#1a1a1e"/><path d="M{cx - 112} -238 A42 42 0 0 1 {cx - 28} -238 Z" fill="#e03a3e"/><path d="M{cx - 112} -238 A42 42 0 0 0 {cx - 28} -238 Z" fill="#f4f4f4"/><circle cx="{cx - 70}" cy="-238" r="12" fill="#f4f4f4" stroke="#1a1a1e" stroke-width="5"/>'
    s += f'<text x="{cx + 50}" y="-250" text-anchor="middle" font-family="Arial Black" font-size="26" fill="#ffffff">PINEWOOD</text><text x="{cx + 50}" y="-214" text-anchor="middle" font-family="Arial Black" font-size="20" fill="#1a2a4a">CUP TODAY</text>'
    s += ''.join(f'<path d="M12 {y} L{Wp - 12} {y}" stroke="#000" stroke-opacity=".08" stroke-width="1"/>' for y in range(-318, -156, 4))
    s += ''.join(f'<circle cx="{x}" cy="-330" r="5" fill="#fff8d0"/>' for x in range(30, int(Wp) - 20, 40))
    return s, Wp, 380

SHEET = [(f'Japanese House {k[-1]}', (lambda k=k, w=w: house(k, w)), 'cobblestone') for k, w in (('home1', 7), ('home2', 7), ('home3', 6), ('home4', 7), ('home5', 7), ('home6', 7), ('home7', 6), ('home8', 7))]
SHEET += [('Shrine', shrine, 'cobblestone'), ('Pinewood Screen', screen, 'cobblestone')]

if __name__ == '__main__':
    out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    items = []
    for name, f, fl in SHEET:
        s, Wp, Hp = f(); items.append([name, s, Wp + 200, Hp, fl])
    (out / 'japan.json').write_text(json.dumps({'items': items}), encoding='utf-8')
    print('ok japan', len(items))
