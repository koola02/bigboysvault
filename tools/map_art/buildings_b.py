# Set 10, sheet b (the owner, 25 Nov 2026: "Approved the style of buildings - 2-4 set can do the same style"):
# Region 2 (Emberfall's stone and clay houses, the inn, the bathhouse, the forge and the gem shop), Region 4
# (Snowcrest's chalets and shops, the cable car station) and Region 5 (the marsh houses, low and on stilts). Same rules
# as sheet a (buildings.py); footprints as on the map.
import json, sys, pathlib, random
from buildings import build, sign, awning, window, door, lamp, plant, sh, uid, T, ST

def steam(x, y, n=3):
    return ''.join(f'<ellipse cx="{x + k * 9}" cy="{y - k * 18}" rx="{12 + k * 4}" ry="{8 + k * 3}" fill="#f4f6f8" opacity="{0.6 - k * 0.15:.2f}"/>' for k in range(n))

# ---- Region 2: Emberfall and Cinderpeak
def eh_stone(): return build(4, 1, 'stone', '#6a625e', 'hip', 'slate', '#2a2830', seed=101, door_col='#3a2a22', frame='#b8aca0', chim=0.75, extra=lamp(214, -132).replace('#ffe6a0', '#ffb060'))
def eh_clay(): return build(4, 1, 'stucco', '#c8946a', 'gable', 'tile', '#a8502a', seed=102, door_col='#5a3420', frame='#e8d0b0', shutters='#7a4a2a')
def eh_lodge(): return build(4, 1, 'logs', '#6a4a34', 'gable', 'slate', '#4a4a4e', seed=103, door_col='#3a2a1e', frame='#c8b090', chim=0.2)
def eh_farm(): return build(5, 1, 'stucco', '#d8b48a', 'hip', 'tile', '#9a4a26', seed=104, door_at=0.35, door_col='#5a3a22', frame='#f0dcc0', shutters='#6a8a5a', extra=plant(285) + plant(30))
def eh_inn(): return build(4, 2, 'stone', '#6a625e', 'hip', 'slate', '#2a2830', seed=105, door_col='#4a2a1e', frame='#b8aca0', boxes=True, extra=sign(128, -ST - 4, 'INN', '#5a2a1e', '#ffd8a8', 30))
def eh_bath():
    s, Wp, Hp = build(4, 1, 'siding', '#8a6a4a', 'gable', 'slate', '#3e3e44', seed=106, door_col='#2a4a6a', frame='#d8c8a8')
    return s + sign(128, -190, 'BATH', '#2a5a7a', '#e8f6ff', 30) + steam(40, -230) + steam(200, -240), Wp, Hp + 60
def forge():
    glow = ''.join(f'<rect x="{x}" y="-100" width="70" height="76" fill="#ff8a2a" opacity=".22"/>' for x in (28, 222))
    s, Wp, Hp = build(5, 1, 'stone', '#5a5254', 'gable', 'slate', '#2a2426', seed=107, chim=0.8,
                      shop={'sign': 'FORGE', 'bg': '#3a2a22', 'fg': '#ffb070', 'band': '#2a2224', 'display': ''}, extra=glow)
    return s, Wp, Hp
def gems(): return build(5, 1, 'stone', '#4a4256', 'hip', 'slate', '#3a2a5a', seed=108, shop={'sign': 'GEMS', 'bg': '#4a2a6a', 'fg': '#e2ccff', 'band': '#2a2236', 'display': ''})

# ---- Region 4: Snowcrest
def chalet(n):
    cfg = [('logs', '#7a5234', 'gable', 'shingle', '#7a2a2a', '#a83a3a'), ('siding', '#5a3a26', 'front', 'shingle', '#3a4a5a', '#e0b77a'),
           ('logs', '#8a6040', 'hip', 'slate', '#3a3e48', '#2a6a4a'), ('siding', '#e8dcc8', 'front', 'shingle', '#5a2a3a', '#7a2a2a')][n - 1]
    return build(4 if n % 2 else 5, 2 if n == 3 else 1, cfg[0], cfg[1], cfg[2], cfg[3], cfg[4], seed=120 + n, snow=True, shutters=cfg[5], boxes=n == 3,
                 door_col='#5a3420', frame='#f0e6d6', chim=0.75 if n != 2 else None, extra=plant(30, 0.8) if n == 4 else '')
def snowshop(wt, text, bg, fg, roofc, wall='logs', tint='#7a5234', awn=None, seed=130):
    return build(wt, 1, wall, tint, 'gable', 'shingle', roofc, seed=seed, snow=True, shop={'sign': text, 'bg': bg, 'fg': fg, 'awning': awn, 'band': '#3a2a22'})
def cable_station():
    s, Wp, Hp = build(7, 1, 'panel', '#c8ccd2', 'gable', 'metal', '#5a6270', depth_t=4, seed=140, snow=True, shop={'sign': 'CABLE CAR', 'bg': '#1f5a7a', 'fg': '#e0f4ff', 'band': '#2a2e38'})
    wheel = ''.join(f'<circle cx="{x}" cy="-300" r="26" fill="none" stroke="#3a404c" stroke-width="5"/><circle cx="{x}" cy="-300" r="5" fill="#3a404c"/>' for x in (120, 330))
    cable = '<path d="M-60 -330 L520 -330 M-60 -272 L520 -272" stroke="#2a2e34" stroke-width="2.5"/>'
    return s + cable + wheel, Wp, Hp + 40

# ---- Region 5: the marsh
def marsh_house(n, tall=False):
    tints = ['#6a5a44', '#5a5040', '#7a6a50', '#4e4a3a']; roofs = ['#3a4a3a', '#46553e', '#3a5a3a', '#4f6a4a']
    moss = '<path d="M0 -14 L40 -14 L36 -4 L10 -2 Z M210 -14 L256 -14 L250 -6 L224 -4 Z" fill="#4f6a3a" opacity=".8"/>'
    return build(4, 1, 'siding', tints[(n - 1) % 4], 'gable' if n % 2 else 'front', 'shingle', roofs[(n - 1) % 4], seed=150 + n + (10 if tall else 0),
                 door_col='#8a6a4a' if not tall else '#c0a070', frame='#a89878', shutters='#4a5a3a' if n % 2 == 0 else None, stilts=70 if tall else 26,
                 extra=moss)

SHEET_B = [('Stone House', eh_stone, 'volcanic_ash'), ('Clay House', eh_clay, 'volcanic_ash'), ('Lodge', eh_lodge, 'volcanic_ash'), ('Farmhouse', eh_farm, 'volcanic_ash'),
           ('Mountain Inn', eh_inn, 'basalt_flagstones'), ('Bathhouse', eh_bath, 'basalt_flagstones'), ('Forge', forge, 'basalt_flagstones'), ('Gem Shop', gems, 'basalt_flagstones'),
           ('Chalet (Red)', lambda: chalet(1), 'snow'), ('Chalet (Gable)', lambda: chalet(2), 'snow'), ('Chalet (Lodge)', lambda: chalet(3), 'snow'), ('Chalet (Cream)', lambda: chalet(4), 'snow'),
           ('Ski Rental', lambda: snowshop(5, 'SKI RENTAL', '#1f5a7a', '#e0f4ff', '#2f4a6a', seed=131), 'snow'),
           ('Knit Shop', lambda: snowshop(5, 'KNITS', '#7a2a3a', '#ffe0e8', '#5a2a3a', 'siding', '#e8dcc8', ('#a83a3a', '#f4f2ec'), 132), 'snow'),
           ('Outdoor Gear', lambda: snowshop(5, 'GEAR', '#3a4a2a', '#f2e0a8', '#3a4a3a', seed=133), 'snow'),
           ('Bakery', lambda: snowshop(4, 'BAKERY', '#8a5a2a', '#fff0d0', '#6a3a2a', 'siding', '#f2e2c8', ('#e8b04a', '#ffffff'), 134), 'snow'),
           ('Hot Cocoa', lambda: snowshop(3, 'COCOA', '#6b3a1f', '#ffe0c0', '#6b3a1f', seed=135), 'snow'),
           ('Café', lambda: snowshop(5, 'CAFE', '#3a2a22', '#ffe0c0', '#3a2a22', 'siding', '#d8c0a0', ('#5a4032', '#e8dcc0'), 136), 'snow'),
           ('Cable Car Station', cable_station, 'snow'),
           ('Marsh House 1', lambda: marsh_house(1), 'marsh'), ('Marsh House 2', lambda: marsh_house(2), 'marsh'), ('Marsh House 3', lambda: marsh_house(3), 'marsh'), ('Marsh House 4', lambda: marsh_house(4), 'marsh'),
           ('Stilt House 1', lambda: marsh_house(1, True), 'marsh'), ('Stilt House 2', lambda: marsh_house(2, True), 'marsh'), ('Stilt House 3', lambda: marsh_house(3, True), 'marsh'), ('Stilt House 4', lambda: marsh_house(4, True), 'marsh')]

if __name__ == '__main__':
    out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    items = []
    for name, f, fl in SHEET_B:
        s, Wp, Hp = f(); items.append([name, s, Wp, Hp, fl])
    (out / 'buildings_b.json').write_text(json.dumps({'items': items}), encoding='utf-8')
    print('ok sheet 10b', len(items))
