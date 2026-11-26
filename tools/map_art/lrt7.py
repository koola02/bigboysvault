"""Release 44 game pictures from the approved designs (the owner, 27 Nov 2026: cover option 1, the train, and the stations
inside and outside approved). Writes an HTML page of SVGs (each with an id) that tools/map_art/lrt_render.mjs turns into
transparent pictures, and the station room's solid squares (lrt_room.json):
  x_lrt_train2     the approved two-car train from the side (for the line outside)
  x_lrt_top        the train from above, doors shut;  x_lrt_top_open  doors open (for the platform inside)
  x_lrt_st_west / _central / _bay   the station buildings, drawn to the line's real height in the game: their base on
                   the pillars' line (the pavement), the line's deck entering the upper floor
  r_lrt2_west / _central / _bay     the inside (24 x 12 squares): the approved layout, empty track, no people (the game
                   adds its people and the train)
Scale: four picture pixels to one map pixel (a square is 64 here), as all the game's art.
Run: python tools/map_art/lrt7.py <out.html> <layout.json>
"""
import json, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from lrt5 import car, pantograph, train
from lrt6 import (DEFS, spr, floor, ticket_gate, ticket_machine, screen, wall_clock, platform_edge,
                  planter_snake, planter_olive, planter_fig, planter_trough, STYLE, INDEX)

T = 64
# the line in the game (static/wild.js): its deck top 60 map pixels up from the avenue, one track 12 deep and a 6 face;
# the south pillars stand on the pavement two squares below the avenue's middle: the station's base is there
DECK_TOP = (78 + 1) * 16 - (76 * 16 + 6 - 60)          # 102 map pixels above the station's base
DECK_BOT = DECK_TOP - 12 - 6                            # 84
CREST = DECK_TOP + 42                                   # the cover's top: just over the train

def svg(id_, w, h, body):
    return f'<svg id="{id_}" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="{w}" height="{h}" viewBox="0 0 {w} {h}">{DEFS}{body}</svg>'

def train_side():
    # two cars of 420 (as approved), the roof's top at 40: the body's foot at 40 + 20 - 4 + 128 = 184
    return svg('x_lrt_train2', 880, 196, train(10, 40, carw=420, h=128))

def train_top(open_):
    w, L = 236, 640
    o = [f'<rect x="6" y="6" width="{w-12}" height="{L-12}" rx="26" fill="rgba(0,0,0,.25)"/>',
         f'<rect x="0" y="0" width="{w-8}" height="{L-10}" rx="26" fill="url(#roof)" stroke="#7f8689" stroke-width="3"/>',
         f'<rect x="14" y="0" width="{w-36}" height="{L-10}" fill="#c9cdcf"/><rect x="14" y="0" width="9" height="{L-10}" fill="rgba(255,255,255,.45)"/>']
    for yy in (44, L * 0.56):
        o.append(f'<rect x="30" y="{yy}" width="{w-68}" height="96" rx="6" fill="url(#roofUnit)" stroke="#8a9093"/><rect x="40" y="{yy+12}" width="{w-88}" height="34" rx="4" fill="rgba(0,0,0,.12)"/>')
    o.append(f'<rect x="8" y="{L*0.47}" width="{w-24}" height="18" fill="#2c3134"/>')
    o.append(f'<path d="M{w/2-4},{L*0.36} l-24,-18 l24,-18 l24,18 z M{w/2-4},{L*0.86} l-24,-18 l24,-18 l24,18 z" stroke="#3c4246" stroke-width="3" fill="none"/>')
    o.append(f'<rect x="10" y="8" width="{w-28}" height="5" fill="#5f6f5e"/><rect x="10" y="{L-26}" width="{w-28}" height="5" fill="#5f6f5e"/>')
    for d in DOORS:   # its doors on the platform side (the left), shut or open
        yy = d * T - 28
        if open_:
            o.append(f'<rect x="-4" y="{yy}" width="14" height="66" fill="#2e3336"/><rect x="-4" y="{yy+4}" width="6" height="58" fill="rgba(255,236,190,.8)"/>')
        else:
            o.append(f'<rect x="-2" y="{yy}" width="8" height="66" fill="#9aa0a1"/><line x1="-2" y1="{yy+33}" x2="6" y2="{yy+33}" stroke="#2a2f31" stroke-width="2"/>')
    return svg('x_lrt_top_open' if open_ else 'x_lrt_top', w, L, ''.join(o))

DOORS = (2, 4, 6, 8)   # where its doors are along it (squares from its front), the platform's marks there

def station(which):
    st = STYLE[which]
    W = 11 * T                                   # eleven squares wide
    tower = 80 if st['tower'] else 0
    H = (CREST + 40) * 4 + tower                 # up past the cover
    base = H
    y = lambda mp: base - mp * 4                 # a height in map pixels above the base, in picture pixels
    o = []
    top = y(CREST + 34)
    o.append(f'<rect x="0" y="{top}" width="{W}" height="{base-top}" fill="{st["clad"]}"/>')
    o.append(f'<rect x="0" y="{top}" width="{W}" height="40" fill="#b9b5ad"/><rect x="0" y="{top+40}" width="{W}" height="8" fill="rgba(0,0,0,.15)"/>')
    for ux, uw in ((60, 120), (W - 220, 150)):
        o.append(f'<rect x="{ux}" y="{top+6}" width="{uw}" height="26" rx="3" fill="url(#roofUnit)" stroke="#8a9093"/>')
    up0, up1 = y(CREST + 8), y(DECK_BOT - 6)      # the upper floor: the platform level, a band of reflective glass
    o.append(f'<rect x="0" y="{up0}" width="{W}" height="{up1-up0}" fill="{st["clad2"]}"/>')
    for k in range(40, W - 40 - 76 + 1, 92):
        o.append(f'<rect x="{k}" y="{up0+18}" width="76" height="{up1-up0-36}" fill="{st["glass"]}"/><path d="M{k+8},{up1-18} L{k+40},{up0+18}" stroke="rgba(255,255,255,.18)" stroke-width="14"/>')
    # the portals where the line comes in (a terminal's far end closed): the deck's own height
    p0, p1 = y(CREST + 2), y(DECK_BOT)
    for px, side in ((0, 'l'), (W - 34, 'r')):
        if (st['side'] == 'left' and side == 'l') or (st['side'] == 'right' and side == 'r'):
            o.append(f'<rect x="{px}" y="{up0}" width="34" height="{up1-up0}" fill="{st["clad"]}"/>')
        else:
            o.append(f'<rect x="{px}" y="{p0}" width="34" height="{p1-p0}" fill="{st["trim"]}"/><rect x="{px+6}" y="{p0+8}" width="22" height="{p1-p0-8}" fill="#2a2f33" opacity=".85"/>')
    o.append(f'<rect x="0" y="{up1}" width="{W}" height="14" fill="{st["trim"]}"/>')
    g0 = up1 + 14
    for k in range(0, W, 92):
        o.append(f'<rect x="{k}" y="{g0}" width="2" height="{base-g0}" fill="rgba(0,0,0,.08)"/>')
    cx = W / 2
    o.append(f'<rect x="{cx-210}" y="{g0+16}" width="420" height="48" rx="5" fill="#3c4148"/><circle cx="{cx-174}" cy="{g0+40}" r="16" fill="#e6e1d6"/><text x="{cx-174}" y="{g0+45}" text-anchor="middle" font-family="Arial" font-size="12" font-weight="700" fill="#3c4148">LRT</text>')
    o.append(f'<text x="{cx+20}" y="{g0+49}" text-anchor="middle" font-family="Arial" font-size="23" font-weight="700" fill="#f2efe8" letter-spacing="3">{st["name"]} STATION</text>')
    dh = min(150, base - g0 - 84)
    for dx, lab in ((cx - 150, 'IN'), (cx + 22, 'OUT')):   # the doors: the in door over the square the game enters by
        o.append(f'<rect x="{dx}" y="{base-dh}" width="128" height="{dh}" fill="url(#reflect)"/><rect x="{dx}" y="{base-dh}" width="128" height="{dh}" fill="none" stroke="{st["trim"]}" stroke-width="6"/><line x1="{dx+64}" y1="{base-dh}" x2="{dx+64}" y2="{base}" stroke="#6f757c" stroke-width="4"/>')
        o.append(f'<rect x="{dx+41}" y="{base-dh-14}" width="46" height="14" rx="3" fill="#3c4148"/><text x="{dx+64}" y="{base-dh-3}" text-anchor="middle" font-family="Arial" font-size="11" font-weight="700" fill="#fff">{lab}</text>')
    o.append(planter_olive(70, base - 2)); o.append(planter_snake(130, base - 2)); o.append(planter_olive(W - 130, base - 2)); o.append(planter_snake(W - 70, base - 2))
    if st['tower']:
        o.append(f'<rect x="{cx-50}" y="{top-tower}" width="100" height="{tower+10}" fill="{st["clad2"]}"/><circle cx="{cx}" cy="{top-tower/2+4}" r="30" fill="#f4f1ea" stroke="#3c4148" stroke-width="5"/><path d="M{cx},{top-tower/2+4} v-20 M{cx},{top-tower/2+4} h14" stroke="#3c4148" stroke-width="4"/>')
    return svg(f'x_lrt_st_{which}', W, H, ''.join(o))

# ------------------------------------------------------------------ the inside, 24 x 12 squares, its solid squares
def room(which):
    cols, rows = 24, 12
    W, H = cols * T, rows * T
    wall = 2 * T
    split, tx = 11, 20                       # the gate column; the track's first column
    solid = [[0] * cols for _ in range(rows)]
    def block(c0, r0, c1=None, r1=None):
        for r in range(r0, (r1 if r1 is not None else r0) + 1):
            for c in range(c0, (c1 if c1 is not None else c0) + 1):
                if 0 <= r < rows and 0 <= c < cols: solid[r][c] = 1
    foot = lambda c, r: ((c + 0.5) * T, (r + 1) * T - 6)
    o = [f'<rect width="{W}" height="{H}" fill="#2c2824"/>']
    o.append(floor('f_ceramic_tiles', 0, wall, split * T, H - wall, rep=128, pid='rt_' + which))
    o.append(f'<rect x="{0.5*T}" y="{wall+0.4*T}" width="{4.9*T}" height="{H-wall-0.8*T}" rx="8" fill="url(#carpetW)"/><rect x="{0.5*T+8}" y="{wall+0.4*T+8}" width="{4.9*T-16}" height="{H-wall-0.8*T-16}" rx="5" fill="none" stroke="rgba(110,92,72,.35)" stroke-width="3"/>')
    o.append(floor('f_concrete_pavers', (split + 1) * T, wall, (tx - split - 1) * T, H - wall, rep=128, pid='rp_' + which))
    o.append(floor('f_ceramic_tiles', split * T, wall, T, H - wall, rep=128, pid='rg_' + which))
    from lrt6 import track
    o.append(track(tx * T, wall - 24, W - tx * T, H - wall + 24, False))
    o.append(platform_edge(tx * T, wall, H - wall))
    for d in DOORS:   # the boarding marks where the doors stop (the train's front at the top of the platform)
        yy = (d + 1) * T - 28
        o.append(f'<path d="M{tx*T-110},{yy} h70 M{tx*T-110},{yy+66} h70" stroke="#e3c34a" stroke-width="4"/>')
    block(tx, 0, cols - 1, rows - 1)
    things = []
    for r in (4, 6, 8):                       # the hall's benches in rows (two each)
        for c in (1, 3):
            x, y = (c + 1) * T, (r + 1) * T - 8
            things.append((y, spr('p_park_bench', x, y))); block(c, r, c + 1, r)
    for f, c, r in ((planter_snake, 0, 2), (planter_olive, 5, 3), (planter_fig, 5, 9), (planter_snake, 10, 11), (planter_olive, 10, 2)):
        x, y = foot(c, r); things.append((y, f(x, y))); block(c, r)
    things.append(((12) * T - 8, planter_trough(2.6 * T, 12 * T - 8, 150))); block(3, 11, 4, 11)
    for c, r in ((0, 10), (2, 10)):           # the snack corner: vending machines, the counter between
        x, y = foot(c, r); things.append((y, spr('p_vending_machine', x, y))); block(c, r)
    x, y = foot(1, 11); things.append((y, spr('p_mart_counter', x + 32, y))); block(1, 11, 2, 11)
    x, y = foot(7, 10); things.append((y, spr('p_mart_counter', x, y))); block(6, 10, 7, 10)   # information
    things.append((y - 1, f'<rect x="{6.55*T}" y="{9.4*T}" width="{0.9*T}" height="18" rx="3" fill="#3c4148"/><text x="{7.0*T}" y="{9.4*T+13}" text-anchor="middle" font-family="Arial" font-size="10" font-weight="700" fill="#fff">INFORMATION</text>'))
    for c in (6, 7, 8):                       # ticket machines against the wall
        x, y = foot(c, 2); things.append((y, ticket_machine(x, y))); block(c, 2)
    x, y = foot(6, 6); things.append((y, spr('p_litter_bin', x, y))); block(6, 6)
    x, y = foot(0, 11); things.append((y, spr('p_floor_lamp', x, y))); block(0, 11)
    for r in (3, 5, 7, 9, 11):                # the gates: solid scanners, open lanes between
        x, y = foot(split, r); things.append((y, ticket_gate(x, y))); block(split, r)
    for r in (4, 8):                          # the platform: benches, vending, bins, planters
        x, y = (14) * T, (r + 1) * T - 8; things.append((y, spr('p_park_bench', x, y))); block(13, r, 14, r)
        x, y = (16) * T, (r + 1) * T - 4; things.append((y, spr('p_park_bench', x, y))); block(15, r, 16, r)
    x, y = foot(12, 2); things.append((y, spr('p_vending_machine', x, y))); block(12, 2)
    for r in (6, 11):
        x, y = foot(12, r); things.append((y, spr('p_litter_bin', x, y))); block(12, r)
    for f, r in ((planter_fig, 2), (planter_snake, 6), (planter_olive, 11)):
        x, y = foot(18, r); things.append((y, f(x, y))); block(18, r)
    for _, s_ in sorted(things, key=lambda t: t[0]):
        o.append(s_)
    # the top wall: frosted glass on a stone base; the way in and out (open), screens and clocks
    o.append(f'<rect x="0" y="0" width="{W}" height="{wall}" fill="url(#frost)"/><rect x="0" y="{wall-28}" width="{W}" height="28" fill="url(#travertine)"/><rect x="0" y="{wall-28}" width="{W}" height="3" fill="rgba(255,255,255,.4)"/>')
    for k2 in range(0, W, 80):
        o.append(f'<rect x="{k2}" y="0" width="3" height="{wall-28}" fill="rgba(120,126,132,.6)"/>')
    for c0, lab, col in ((1, 'ENTRANCE', '#6ad08a'), (3, 'EXIT', '#e3c34a')):
        dx = c0 * T
        o.append(f'<rect x="{dx}" y="18" width="{2*T}" height="{wall-18}" fill="#2c2824"/><rect x="{dx}" y="18" width="{2*T}" height="{wall-18}" fill="none" stroke="url(#steel)" stroke-width="5"/>')
        o.append(f'<rect x="{dx+8}" y="1" width="{2*T-16}" height="17" rx="3" fill="#3c4148"/><text x="{dx+T}" y="14" text-anchor="middle" font-family="Arial" font-size="11" font-weight="700" fill="#fff">{lab}</text><rect x="{dx+10}" y="{wall-6}" width="{2*T-20}" height="5" fill="{col}"/>')
    st = STYLE[which]['name'].title()
    o.append(screen(5.6 * T, 18, title=f'{st.upper()} - DEPARTURES', lines=(('Bayfront' if which != 'bay' else 'West Gate', 'Due'), ('Central' if which != 'central' else 'West Gate', 'Next'))))
    o.append(screen(13.0 * T, 18, title='PLATFORM 1', lines=(('Next train', 'Due'), ('Stand behind the line', ''))))
    o.append(wall_clock(9.6 * T, 52)); o.append(wall_clock(17.6 * T, 52))
    for r in (0, 1):
        for c in range(cols):
            if not (r == 1 and c in (1, 2, 3, 4)): solid[r][c] = 1
    return svg(f'r_lrt2_{which}', W, H, ''.join(o)), [''.join('#' if v else '.' for v in row) for row in solid]

if __name__ == '__main__':
    out, lay = sys.argv[1], sys.argv[2]
    parts = [train_side(), train_top(False), train_top(True)] + [station(w) for w in ('west', 'central', 'bay')]
    layout = None
    for w in ('west', 'central', 'bay'):
        s_, layout = room(w); parts.append(s_)
    open(out, 'w', encoding='utf-8').write('<!doctype html><html><body style="margin:0;background:transparent">' + ''.join(parts) + '</body></html>')
    json.dump({'rows': layout, 'doors': DOORS, 'deck_top': DECK_TOP, 'crest': CREST}, open(lay, 'w'), indent=1)
    print('ok', DECK_TOP, DECK_BOT, CREST)
