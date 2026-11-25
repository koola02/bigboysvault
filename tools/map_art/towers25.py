# Set 10, sheet c's high-rises in 2.5D (the owner, 25 Nov 2026: "For the tall high rise city building maybe add the side
# part of them darker shade so it appears more 3D or 2.5D"). Each tower: its front with windows or a glass wall, its
# right side going back in shade with its own windows, the roof seen from above with what stands on it, a shop or lobby
# on the ground floor. Rule for the game: a building blocks only its footprint; what rises above it can be walked behind.
import json, sys, pathlib, random, math
from buildings import sh, uid, window, door, sign, awning, T, ST
from buildings25 import KX, KY, P, face, box, cyl, plume, ground_shadow

def slanted_grid(x, y0, H, ox, oy, floors, cols, col, lw=2):
    """Window lines on a side face: one sloping line per floor, upright lines across it."""
    s = ''.join(f'<path d="M{x} {y0 - k * ST:.0f} L{x + ox:.0f} {y0 - k * ST + oy:.0f}" stroke="{col}" stroke-width="{lw + (1 if k % 1 == 0 else 0)}"/>' for k in range(1, floors))
    s += ''.join(f'<path d="M{x + ox * t:.1f} {y0 + oy * t:.1f} L{x + ox * t:.1f} {y0 - H + oy * t:.1f}" stroke="{col}" stroke-width="{lw}"/>' for t in [j / cols for j in range(1, cols)])
    return s

def side_windows(x, H, ox, oy, floors, n, frame, glass):
    s = ''
    for k in range(1, floors):
        for j in range(n):
            t0, t1 = (j + 0.25) / n, (j + 0.75) / n
            yb = -k * ST - 40; yt = yb - 70
            pts = [(x + ox * t0, yb + oy * t0), (x + ox * t1, yb + oy * t1), (x + ox * t1, yt + oy * t1), (x + ox * t0, yt + oy * t0)]
            s += face(pts, frame, 0.7) + face([(px + (2 if i in (0, 3) else -2), py + (-3 if i < 2 else 3)) for i, (px, py) in enumerate(pts)], glass, 0.55, stroke='none')
    return s

def tower25(wt, floors, kind, tint, ground=None, bg='#2a4a8a', dt=4, crown=None, seed=1, balconies=False):
    import buildings as _BW; wt = _BW.WT or wt
    Wp = wt * T; H = floors * ST + 14; d = dt * T; ox, oy = d * KX, -d * KY
    r = random.Random(seed)
    s = ground_shadow(0, Wp, d, 120 + floors * 14)
    glass = kind == 'glass'
    gtint = tint if glass else '#7aa8c8'
    # the side, in shade
    s += face([(Wp, 0), (Wp + ox, oy), (Wp + ox, -H + oy), (Wp, -H)], sh(tint, 0.95), 0.58)
    if glass:
        g = uid('sg'); s += f'<linearGradient id="{g}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{sh(tint, 0.7)}"/><stop offset="1" stop-color="{sh(tint, 0.4)}"/></linearGradient>'
        s += face([(Wp + 6, -ST), (Wp + ox - 4, -ST + oy + 4), (Wp + ox - 4, -H + oy + 10), (Wp + 6, -H + 10)], f'url(#{g})', 1.0, stroke='none')
        s += slanted_grid(Wp + 6, -ST, H - ST - 10, ox - 10, oy + 4, floors - 1, 4, '#1e2a36')
    else:
        s += side_windows(Wp, H, ox, oy, floors, max(2, dt - 1), '#dde2e8', gtint)
    # the roof, lit, with a parapet and what stands on it
    s += face([(-6, -H), (Wp + 6, -H), (Wp + 6 + ox, -H + oy), (-6 + ox, -H + oy)], '#9aa0a8', 1.12)
    s += face([(-6, -H), (Wp + 6, -H), (Wp + 6, -H - 12), (-6, -H - 12)], '#c8ccd2', 1.0)
    s += box(Wp * 0.15 + ox * 0.4, -H - 4 + oy * 0.4, 60, 36, 50, '#c8ccd2') + box(Wp * 0.55 + ox * 0.5, -H - 4 + oy * 0.5, 50, 30, 40, '#b8bcc2')
    s += cyl(Wp * 0.8 + ox * 0.55, -H + oy * 0.55, 26, 60, '#8a7a6a')
    # the front
    if glass:
        g = uid('fg')
        s += (f'<linearGradient id="{g}" x1="0" y1="0" x2=".55" y2="1"><stop offset="0" stop-color="{sh(tint, 1.4)}"/><stop offset=".5" stop-color="{tint}"/><stop offset="1" stop-color="{sh(tint, 0.65)}"/></linearGradient>'
              f'<rect x="0" y="{-H}" width="{Wp}" height="{H}" fill="#2a3440"/><rect x="8" y="{-H + 8}" width="{Wp - 16}" height="{H - ST - 6}" fill="url(#{g})"/>')
        s += ''.join(f'<path d="M{x} {-H + 8} L{x} {-ST + 2}" stroke="#1e2a36" stroke-width="3"/>' for x in range(8, int(Wp) - 6, 48))
        s += ''.join(f'<path d="M8 {-k * ST:.0f} L{Wp - 8} {-k * ST:.0f}" stroke="#1e2a36" stroke-width="4"/><path d="M8 {-k * ST - ST / 2:.0f} L{Wp - 8} {-k * ST - ST / 2:.0f}" stroke="#1e2a36" stroke-width="1.6"/>' for k in range(1, floors))
        s += ''.join(f'<path d="M{20 + k * 110} {-ST} L{120 + k * 110} {-H + 8}" stroke="#fff" stroke-opacity=".1" stroke-width="30"/>' for k in range(int(Wp / 110)))
    else:
        s += f'<rect x="0" y="{-H}" width="{Wp}" height="{H}" fill="{tint}"/><rect x="0" y="{-H}" width="{Wp}" height="{H}" fill="url(#{uid("n")})" opacity="0"/>'
        s += ''.join(f'<rect x="0" y="{-k * ST - 8}" width="{Wp}" height="6" fill="{sh(tint, 1.18)}"/>' for k in range(1, floors))
        n = max(2, int((Wp - 40) / 96))
        for k in range(1, floors):
            for j in range(n):
                x = 30 + j * (Wp - 60 - 54) / max(1, n - 1)
                s += window(x, -k * ST - 112, 54, 74, '#eef0f4', rng=r)
                if balconies: s += f'<rect x="{x - 14}" y="{-k * ST - 34}" width="82" height="7" fill="#d8dce2" stroke="#8a9098"/><rect x="{x - 14}" y="{-k * ST - 64}" width="82" height="30" fill="#bfe0f4" opacity=".35" stroke="#e8f4fc"/>'
        s += f'<rect x="0" y="{-H}" width="8" height="{H}" fill="#fff" opacity=".18"/>'
    # the ground floor: a shop or a lobby
    s += f'<rect x="0" y="{-ST + 6}" width="{Wp}" height="{ST - 6}" fill="#2a2e38"/><rect x="0" y="{-ST + 6}" width="{Wp}" height="14" fill="{bg}"/>'
    s += window(20, -110, Wp / 2 - 70, 86, '#3a3e48', cross=False) + window(Wp / 2 + 50, -110, Wp / 2 - 70, 86, '#3a3e48', cross=False) + door(Wp / 2 - 40, 80, 104, glass=True)
    if ground: s += sign(Wp / 2, -ST - 12, ground, bg, '#ffffff', 32)
    Hp = H + d * KY + 90
    if crown:
        cx = Wp / 2 + ox * 0.5; cy = -H + oy * 0.5
        s += box(cx - 120, cy, 240, 60, 60, '#1e2630') + f'<text x="{cx}" y="{cy - 20}" text-anchor="middle" font-family="Arial Black" font-size="30" fill="#8ae8ff">{crown}</text>'
        s += f'<path d="M{cx + 30} {cy - 60} L{cx + 30} {cy - 230}" stroke="#8a9098" stroke-width="6"/><circle cx="{cx + 30}" cy="{cy - 236}" r="8" fill="#ff4a4a"/><circle cx="{cx + 30}" cy="{cy - 236}" r="22" fill="#ff4a4a" opacity=".2"/>'
        Hp += 260
    return s, Wp, Hp

TOWERS = [('Condo (Café)', lambda: tower25(6, 4, 'plain', '#c98b5a', 'CAFE', '#3a2a22', 5, seed=1, balconies=True), 'concrete_pavers'),
          ('Condo (Bakery)', lambda: tower25(6, 4, 'plain', '#9a7ab0', 'BAKERY', '#8a5a2a', 5, seed=2, balconies=True), 'concrete_pavers'),
          ('Condo (Flowers)', lambda: tower25(6, 4, 'plain', '#8aa0c0', 'FLOWERS', '#2a7a4a', 5, seed=3, balconies=True), 'concrete_pavers'),
          ('Hotel', lambda: tower25(7, 4, 'plain', '#d8c8b0', 'HOTEL', '#8a2a2a', 5, seed=4), 'concrete_pavers'),
          ('Office (Glass)', lambda: tower25(5, 4, 'glass', '#5a8ab8', 'OFFICES', '#1e3a5a', 5, seed=5), 'concrete_pavers'),
          ('Office Tower', lambda: tower25(6, 5, 'glass', '#3a6a9a', 'OFFICES', '#1e3a5a', 5, seed=6), 'concrete_pavers'),
          ('Office Tower (Green)', lambda: tower25(5, 5, 'glass', '#3a8a7a', 'OFFICES', '#1e4a3a', 5, seed=7), 'concrete_pavers'),
          ('Skyscraper', lambda: tower25(6, 5, 'glass', '#2a4a6a', 'LOBBY', '#1e2630', 5, seed=8), 'concrete_pavers'),
          ('Voltaris Tower', lambda: tower25(12, 6, 'glass', '#3a7ab8', 'VOLTARIS TOWER', '#1e3a5a', 5, crown='VOLTARIS', seed=9), 'concrete_pavers'),
          ('Apartment Block', lambda: tower25(8, 3, 'plain', '#b8a080', None, '#5a4a3a', 4, seed=10, balconies=True), 'concrete_pavers'),
          ('Resort', lambda: tower25(6, 3, 'plain', '#a0d0e0', 'RESORT', '#2a8a9a', 4, seed=11, balconies=True), 'beach_sand'),
          ('Voltaris Training Center', lambda: tower25(6, 3, 'glass', '#c8502a', 'TRAINING', '#c8402a', 5, seed=12), 'concrete_pavers')]

if __name__ == '__main__':
    out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    items = []
    for name, f, fl in TOWERS:
        s, Wp, Hp = f(); items.append([name, s, Wp + 220, Hp, fl])
    (out / 'buildings_towers25.json').write_text(json.dumps({'items': items}), encoding='utf-8')
    print('ok towers', len(items))
