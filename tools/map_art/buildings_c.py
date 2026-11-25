# Set 10, sheet c: Voltaris City (Region 6), in the approved building style. Footprints as on the map. Towers are drawn
# six to eight storeys high (real ones in the city are ten to twelve): at full height a single tower would fill the
# screen; the owner decides if they should be taller.
import json, sys, pathlib, random, math
from buildings import build, sign, awning, window, door, lamp, plant, sh, uid, roof, T, ST

def glass_grid(x0, x1, y0, y1, tint='#5a8ab8', mull='#2a3a4a', col=48, row=ST / 2):
    g = uid('gl')
    s = (f'<linearGradient id="{g}" x1="0" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="{sh(tint, 1.35)}"/><stop offset=".5" stop-color="{tint}"/><stop offset="1" stop-color="{sh(tint, 0.6)}"/></linearGradient>'
         f'<rect x="{x0}" y="{y0}" width="{x1 - x0}" height="{y1 - y0}" fill="url(#{g})"/>')
    s += ''.join(f'<path d="M{x} {y0} L{x} {y1}" stroke="{mull}" stroke-width="3"/>' for x in range(int(x0), int(x1) + 1, col))
    s += ''.join(f'<path d="M{x0} {y:.0f} L{x1} {y:.0f}" stroke="{mull}" stroke-width="{4 if (y - y1) % ST == 0 else 2}"/>' for y in [y1 - k * row for k in range(int((y1 - y0) / row) + 1)])
    s += ''.join(f'<path d="M{x0 + k * 90} {y1} L{x0 + k * 90 + 160} {y0}" stroke="#ffffff" stroke-opacity=".12" stroke-width="28"/>' for k in range(int((x1 - x0) / 90)))
    return s

def tower(wt, floors, kind, tint, ground_sign=None, bg='#2a4a8a', crown=None, dt=4, seed=200):
    """A tall building: a shop or lobby on the ground floor, then its storeys, a flat roof with what stands on it."""
    if kind == 'glass':
        s, Wp, Hp = build(wt, floors, 'panel', '#3a4450', 'flat', 'stucco', '#8a9098', depth_t=dt, seed=seed, win_w=0,
                          shop={'sign': ground_sign or 'LOBBY', 'bg': bg, 'band': '#1e2630'} )
        Fh = floors * ST + 12
        s = s.replace('<rect x="0" y="-16"', glass_grid(10, wt * T - 10, -Fh + 8, -ST + 6, tint) + '<rect x="0" y="-16"', 1)
    else:
        s, Wp, Hp = build(wt, floors, 'panel', tint, 'flat', 'stucco', '#9aa0a8', depth_t=dt, seed=seed, frame='#e8eaee', win_w=54, win_h=74,
                          shop={'sign': ground_sign, 'bg': bg, 'band': '#2a2e38'} if ground_sign else None)
        if kind == 'condo':   # a balcony with a glass rail on every window of every upper floor
            Fh = floors * ST + 12
            for k in range(1, floors):
                y = -k * ST - 30
                s += f'<rect x="12" y="{y}" width="{Wp - 24}" height="8" fill="#d8dce2" stroke="#8a9098"/><rect x="12" y="{y - 34}" width="{Wp - 24}" height="34" fill="#bfe0f4" opacity=".35" stroke="#e8f4fc"/>'
    if crown:
        Fh = floors * ST + 12
        s += f'<rect x="{wt * T / 2 - 70}" y="{-Fh - 150}" width="140" height="44" rx="6" fill="#1e2630"/>' + f'<text x="{wt * T / 2}" y="{-Fh - 118}" text-anchor="middle" font-family="Arial Black" font-size="26" fill="#8ae8ff">{crown}</text>'
        s += f'<path d="M{wt * T / 2} {-Fh - 150} L{wt * T / 2} {-Fh - 250}" stroke="#8a9098" stroke-width="5"/><circle cx="{wt * T / 2}" cy="{-Fh - 254}" r="7" fill="#ff4a4a"/>'
        Hp += 130
    return s, Wp, Hp

def shop(wt, text, bg, wall='panel', tint='#f2f4f8', awn=None, fg='#fff', rk='flat', rt='#b8c0c8', seed=230, rm='stucco', ball=False):
    return build(wt, 1, wall, tint, rk, rm, rt, seed=seed, shop={'sign': text, 'bg': bg, 'fg': fg, 'awning': awn, 'band': '#2a2e38', 'ball': ball})

def modern_house(n):
    tints = ['#f4f4f2', '#e8e4dc', '#dfe4ea', '#f2ece2']
    s, Wp, Hp = build(4, 2, 'panel', tints[n - 1], 'flat', 'stucco', '#c8ccd2', seed=240 + n, frame='#3a3a44', door_col='#3a3a44', win_w=72, win_h=80)
    wood = f'<rect x="{20 if n % 2 else 150}" y="-{2 * ST + 8}" width="86" height="{2 * ST - 10}" fill="#a8744a" opacity=".85"/>' + ''.join(f'<path d="M{(20 if n % 2 else 150) + k * 8} -{2 * ST + 8} L{(20 if n % 2 else 150) + k * 8} -18" stroke="#7a5030" stroke-width="1.4"/>' for k in range(11))
    return s.replace('<rect x="0" y="-16"', wood + '<rect x="0" y="-16"', 1) + plant(236, 0.9), Wp, Hp

def warehouse(text):
    s, Wp, Hp = build(10, 2, 'metal', '#8a929a', 'gable', 'metal', '#5a6270', depth_t=5, seed=250, win_w=0)
    for x in (60, 260, 460):
        s += f'<rect x="{x}" y="-200" width="140" height="200" fill="#5a6068" stroke="#2a2e34" stroke-width="3"/>' + ''.join(f'<path d="M{x} {y} L{x + 140} {y}" stroke="#3a3e44" stroke-width="2"/>' for y in range(-195, 0, 10))
    return s + sign(320, -260, text, '#2a3a4a', '#ffd34d', 34), Wp, Hp

def subway():
    Wp = 5 * T
    s = '<path d="M0 0 L320 0 L360 26 L40 26 Z" fill="#000" opacity=".2"/>'
    s += '<rect x="40" y="-14" width="240" height="20" fill="#3a3e44"/>' + ''.join(f'<rect x="{60 + k * 2}" y="{-12 + k * 4}" width="{200 - k * 4}" height="5" fill="{"#8a8e96" if k % 2 else "#6a6e76"}"/>' for k in range(5))
    s += '<rect x="34" y="-150" width="10" height="150" fill="#2a2e34"/><rect x="276" y="-150" width="10" height="150" fill="#2a2e34"/>'
    s += '<path d="M20 -150 L300 -150 L290 -176 L30 -176 Z" fill="#bfe0f4" opacity=".7" stroke="#2a2e34" stroke-width="3"/>'
    s += '<rect x="36" y="-70" width="6" height="56" fill="#c8ccd2"/><rect x="278" y="-70" width="6" height="56" fill="#c8ccd2"/>'
    s += sign(160, -224, 'SUBWAY', '#1e5aa8', '#ffffff', 34)
    return s, Wp, 260

def cooling():
    Wp = 9 * T; cx = Wp / 2; g = uid('ct')
    s = f'<path d="M40 0 L{Wp + 20} 0 L{Wp + 80} 40 L100 40 Z" fill="#000" opacity=".2"/>'
    s += f'<linearGradient id="{g}" x1="0" x2="1"><stop offset="0" stop-color="#e8e8ea"/><stop offset=".45" stop-color="#cfd0d4"/><stop offset="1" stop-color="#8a8c92"/></linearGradient>'
    s += f'<path d="M{cx - 250} 0 C{cx - 170} -220 {cx - 150} -380 {cx - 170} -560 L{cx + 170} -560 C{cx + 150} -380 {cx + 170} -220 {cx + 250} 0 Z" fill="url(#{g})" stroke="#6a6c72" stroke-width="2"/>'
    s += f'<ellipse cx="{cx}" cy="-560" rx="170" ry="34" fill="#5a5c62"/><ellipse cx="{cx}" cy="-562" rx="160" ry="28" fill="#3a3c42"/>'
    s += ''.join(f'<path d="M{cx - 250 + k * 50} 0 L{cx - 250 + k * 50 + 10} -40" stroke="#8a8c92" stroke-width="6"/>' for k in range(11))
    s += ''.join(f'<ellipse cx="{cx + dx}" cy="{-640 - k * 60}" rx="{150 + k * 30}" ry="{60 + k * 10}" fill="#f4f6f8" opacity="{0.85 - k * 0.2:.2f}"/>' for k, dx in enumerate((0, 30, 70)))
    return s, Wp, 860

def turbine_hall(wt=14):
    s, Wp, Hp = build(wt, 2, 'panel', '#a8b0b8', 'flat', 'stucco', '#7a8088', depth_t=5, seed=260, win_w=0, shop={'sign': 'GENERATOR HALL', 'bg': '#2a3a4a', 'fg': '#ffd34d', 'band': '#2a2e38'})
    Fh = 2 * ST + 12
    s += ''.join(f'<rect x="{x}" y="{-Fh + 20}" width="110" height="100" fill="#5a6a7a" opacity=".85"/><path d="M{x} {-Fh + 70} L{x + 110} {-Fh + 70} M{x + 55} {-Fh + 20} L{x + 55} {-Fh + 120}" stroke="#2a3a4a" stroke-width="3"/>' for x in range(40, int(Wp) - 120, 160))
    for x in (Wp * 0.25, Wp * 0.7):
        s += f'<rect x="{x}" y="{-Fh - 330}" width="44" height="300" fill="#b8bcc2" stroke="#5a5e66"/>' + ''.join(f'<rect x="{x}" y="{-Fh - 330 + k * 60}" width="44" height="14" fill="#c8402a"/>' for k in range(0, 5, 2))
        s += f'<ellipse cx="{x + 22}" cy="{-Fh - 360}" rx="40" ry="22" fill="#e8eaee" opacity=".6"/>'
    return s, Wp, Hp + 330

def mall():
    s, Wp, Hp = build(12, 2, 'panel', '#e8eaee', 'flat', 'stucco', '#b8c0c8', depth_t=5, seed=270, win_w=0, shop={'sign': 'VOLTARIS MALL', 'bg': '#7a3ab8', 'band': '#2a2e38'})
    Fh = 2 * ST + 12
    s += glass_grid(40, Wp - 40, -Fh + 20, -ST - 20, '#6a9ac8')
    return s, Wp, Hp

SHEET_C = [
    ('Condo (Café)', lambda: tower(6, 6, 'condo', '#c98b5a', 'CAFE', '#3a2a22', seed=201), 'concrete_pavers'),
    ('Condo (Bakery)', lambda: tower(6, 6, 'condo', '#9a7ab0', 'BAKERY', '#8a5a2a', seed=202), 'concrete_pavers'),
    ('Condo (Flowers)', lambda: tower(6, 6, 'condo', '#8aa0c0', 'FLOWERS', '#2a7a4a', seed=203), 'concrete_pavers'),
    ('Hotel', lambda: tower(7, 7, 'plain', '#d8c8b0', 'HOTEL', '#8a2a2a', seed=204), 'concrete_pavers'),
    ('Office (Glass)', lambda: tower(5, 6, 'glass', '#5a8ab8', 'OFFICES', '#1e3a5a', seed=205), 'concrete_pavers'),
    ('Office Tower', lambda: tower(6, 7, 'glass', '#3a6a9a', 'OFFICES', '#1e3a5a', seed=206), 'concrete_pavers'),
    ('Office Tower (Green)', lambda: tower(5, 7, 'glass', '#3a8a7a', 'OFFICES', '#1e4a3a', seed=207), 'concrete_pavers'),
    ('Skyscraper', lambda: tower(6, 8, 'glass', '#2a4a6a', 'LOBBY', '#1e2630', seed=208), 'concrete_pavers'),
    ('Voltaris Tower', lambda: tower(12, 8, 'glass', '#3a7ab8', 'VOLTARIS TOWER', '#1e3a5a', crown='VOLTARIS', dt=5, seed=209), 'concrete_pavers'),
    ('Apartment Block', lambda: tower(8, 4, 'condo', '#b8a080', None, seed=210), 'concrete_pavers'),
    ('Resort', lambda: tower(6, 4, 'condo', '#a0d0e0', 'RESORT', '#2a8a9a', seed=211), 'beach_sand'),
    ('Corner Shop', lambda: shop(5, '24/7', '#2a8a4a', seed=231), 'concrete_pavers'),
    ('Burger Bar', lambda: shop(5, 'BURGERS', '#c83a2a', awn=('#f2c12e', '#c83a2a'), seed=232), 'concrete_pavers'),
    ('Café', lambda: shop(4, 'CAFE', '#3a2a22', 'siding', '#e0a040', ('#3a2a22', '#f2e2c8'), '#ffe0c0', 'gable', '#5a4032', 233, 'shingle'), 'concrete_pavers'),
    ('Shop', lambda: shop(4, 'SHOP', '#3a5ab8', seed=234), 'concrete_pavers'),
    ('Seafood Shack', lambda: shop(5, 'SEAFOOD', '#2f8fb0', 'siding', '#e8f0f4', ('#2f8fb0', '#ffffff'), '#fff', 'gable', '#2f6a8a', 235, 'metal'), 'beach_sand'),
    ('Surf Shop', lambda: shop(4, 'SURF', '#e05a4a', 'siding', '#f6e08a', ('#e05a4a', '#ffffff'), '#fff', 'gable', '#3a8a8a', 236, 'metal'), 'beach_sand'),
    ('Ice Cream', lambda: shop(4, 'ICE CREAM', '#e87aa8', 'siding', '#fce8f0', ('#e87aa8', '#ffffff'), '#fff', 'gable', '#a8d8e8', 237, 'shingle'), 'beach_sand'),
    ('Modern Pokémart', lambda: shop(6, 'MART', '#2a5ab8', 'panel', '#eef2f8', None, '#fff', 'flat', '#5a8ad0', 238, ball=True), 'concrete_pavers'),
    ('Voltaris Training Center', lambda: tower(6, 4, 'glass', '#c8502a', 'TRAINING', '#c8402a', seed=212), 'concrete_pavers'),
    ('Voltaris Mall', mall, 'concrete_pavers'),
    ('Warehouse', lambda: warehouse('IRONPORT 1'), 'asphalt_road'),
    ('Subway Station', subway, 'concrete_pavers'),
    ('Cooling Tower', cooling, 'asphalt_road'),
    ('Generator Hall', turbine_hall, 'asphalt_road'),
    ('Modern House 1', lambda: modern_house(1), 'lawn'), ('Modern House 2', lambda: modern_house(2), 'lawn'),
    ('Modern House 3', lambda: modern_house(3), 'lawn'), ('Modern House 4', lambda: modern_house(4), 'lawn'),
]

if __name__ == '__main__':
    out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    items = []
    for name, f, fl in SHEET_C:
        s, Wp, Hp = f(); items.append([name, s, Wp, Hp, fl])
    (out / 'buildings_c.json').write_text(json.dumps({'items': items}), encoding='utf-8')
    print('ok sheet 10c', len(items))
