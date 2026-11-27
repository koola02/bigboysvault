"""Release 46 design (for the owner's approval): C1 as an urban hillside forest after Hong Kong's hillside trails and
mountain parks (the owner, 27 Nov 2026: "Raise the block into a steep, terraced hillside packed with dense subtropical
greenery, banyan trees, our approved trees, ferns, and tiered cascading water features ... winding paved hillside paths,
steep stone staircases, and elevated footbridges with metal or stone railings ... small scenic pavilions and panoramic
viewing decks at the upper ridge ... a sturdy stone retaining wall, pedestrian sidewalks, benches, and streetlamps at the
base ... Add NPC tourists").
The whole block (34 x 42 squares) at half the art's scale (a square is 32 here). Approved trees, benches, lamps and people
are used as they are; the terraces, walls, stairs, stream, bridges, pavilion, deck, banyans and ferns are drawn new.
Run: python tools/map_art/hill_c1.py <out.html>   then   node tools/map_art/shot_svgs.mjs <out.html> <out dir>
"""
import math, pathlib, random, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from lrt6 import uri, ART, INDEX, PEOPLE

S = 32                      # a square
COLS, ROWS = 34, 56   # (C1 and, below it, the top of D1 it now runs into: the street between them gone)
W, H = COLS * S, ROWS * S
rnd = random.Random(46)

def spr(key, x, y, s=0.5):
    w, h, ax, ay = INDEX[key][:4]
    return f'<image href="{uri(ART / ("s_" + key + ".webp"))}" x="{x-ax*s}" y="{y-ay*s}" width="{w*s}" height="{h*s}"/>'

def guy(look, x, y, row=0, frame=0, s=0.5):
    u = uri(PEOPLE / f'{look}.png', (frame * 64, row * 80, frame * 64 + 64, row * 80 + 80))
    return f'<ellipse cx="{x}" cy="{y-1}" rx="{9*s*2}" ry="{3*s*2}" fill="rgba(0,0,0,.22)"/><image href="{u}" x="{x-32*s}" y="{y-78*s}" width="{64*s}" height="{80*s}"/>'

DEFS = '''<defs>
<linearGradient id="wallF" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9c9284"/><stop offset="1" stop-color="#6c6457"/></linearGradient>
<linearGradient id="water" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fd4e6"/><stop offset="1" stop-color="#3c8fb0"/></linearGradient>
<linearGradient id="roofR" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3f6a54"/><stop offset="1" stop-color="#244534"/></linearGradient>
<pattern id="pave" width="16" height="16" patternUnits="userSpaceOnUse"><rect width="16" height="16" fill="#cfc8bc"/><path d="M0 0H16M0 8H16M8 0V8M0 8V16" stroke="#b5ad9f" stroke-width="1"/></pattern>
<pattern id="stone" width="20" height="12" patternUnits="userSpaceOnUse"><rect width="20" height="12" fill="#a59b8c"/><path d="M0 12H20M10 0V6M0 6H20M0 6V12" stroke="rgba(0,0,0,.18)" stroke-width="1.2" fill="none"/></pattern>
<pattern id="lawn" width="24" height="24" patternUnits="userSpaceOnUse"><rect width="24" height="24" fill="#4f7f3a"/><path d="M3 5l1-3M12 14l1-3M19 7l1-3M7 20l1-3" stroke="#66984a" stroke-width="1.2"/></pattern>
<pattern id="lawn2" width="24" height="24" patternUnits="userSpaceOnUse"><rect width="24" height="24" fill="#5a8c40"/><path d="M3 5l1-3M12 14l1-3M19 7l1-3M7 20l1-3" stroke="#74a656" stroke-width="1.2"/></pattern>
<pattern id="lawn3" width="24" height="24" patternUnits="userSpaceOnUse"><rect width="24" height="24" fill="#65984a"/><path d="M3 5l1-3M12 14l1-3M19 7l1-3M7 20l1-3" stroke="#82b462" stroke-width="1.2"/></pattern>
</defs>'''

def banyan(x, y, s=1.0):
    o = [f'<ellipse cx="{x}" cy="{y}" rx="{46*s}" ry="{12*s}" fill="rgba(0,0,0,.22)"/>']
    for k in range(9):   # aerial roots
        rx = x + (k - 4) * 9 * s
        o.append(f'<path d="M{rx},{y-60*s} q{(k%3-1)*4*s},{30*s} 0,{60*s}" stroke="#6b5440" stroke-width="{2.2*s}" fill="none"/>')
    o.append(f'<path d="M{x-8*s},{y} q-4,-40 0,-70 l16,0 q4,30 0,70 z" fill="#6b5440"/>')
    for cx, cy, r in ((0, -86, 40), (-30, -76, 30), (30, -78, 32), (-14, -104, 28), (16, -102, 28)):
        o.append(f'<circle cx="{x+cx*s}" cy="{y+cy*s}" r="{r*s}" fill="#3f7a35"/>')
    for cx, cy, r in ((-8, -98, 16), (20, -92, 12), (-26, -84, 12)):
        o.append(f'<circle cx="{x+cx*s}" cy="{y+cy*s}" r="{r*s}" fill="#5c9a46"/>')
    return ''.join(o)

def fern(x, y, s=1.0):
    o = []
    for a in range(-70, 71, 20):
        r = math.radians(a - 90)
        o.append(f'<path d="M{x},{y} q{math.cos(r)*8*s},{math.sin(r)*8*s - 4*s} {math.cos(r)*16*s},{math.sin(r)*14*s}" stroke="#3e8a3a" stroke-width="{2.4*s}" fill="none"/>')
    return ''.join(o)

def terrace(points, fill, face_h):
    """A terrace: its top (the polygon) and its stone wall face along its lower edge."""
    pts = ' '.join(f'{x},{y}' for x, y in points)
    # the face: each lower edge segment dropped by face_h
    lower = points[len(points) // 2:] + [points[0]]
    o = []
    for (ax, ay), (bx, by) in zip(lower, lower[1:]):
        o.append(f'<path d="M{ax},{ay+face_h} L{bx},{by+face_h} L{bx},{by+face_h+14} L{ax},{ay+face_h+14} Z" fill="rgba(0,0,0,.28)"/>')   # its shadow below
        o.append(f'<path d="M{ax},{ay} L{bx},{by} L{bx},{by+face_h} L{ax},{ay+face_h} Z" fill="url(#wallF)"/>')
        o.append(f'<path d="M{ax},{ay} L{bx},{by} L{bx},{by+face_h} L{ax},{ay+face_h} Z" fill="url(#stone)" opacity=".55"/>')
        o.append(f'<path d="M{ax},{ay+face_h} L{bx},{by+face_h}" stroke="rgba(0,0,0,.45)" stroke-width="3"/>')
    return ''.join(o) + f'<polygon points="{pts}" fill="{fill}"/>' + f'<polyline points="{pts}" stroke="#d6cfc2" stroke-width="3" fill="none"/>'

def stairs(x0, y0, x1, y1, w=26):
    n = max(3, int(math.hypot(x1 - x0, y1 - y0) / 7)); o = []
    for k in range(n):
        t = k / n; x = x0 + (x1 - x0) * t; y = y0 + (y1 - y0) * t
        o.append(f'<rect x="{x-w/2}" y="{y-3}" width="{w}" height="6" fill="{"#d9d2c6" if k%2 else "#c2baad"}"/><rect x="{x-w/2}" y="{y+2}" width="{w}" height="1.5" fill="rgba(0,0,0,.3)"/>')
    for side in (-1, 1):   # the handrails
        o.append(f'<line x1="{x0+side*w/2}" y1="{y0}" x2="{x1+side*w/2}" y2="{y1}" stroke="#4b525a" stroke-width="2"/>')
    return ''.join(o)

def path(points, w=20):
    d = 'M' + ' L'.join(f'{x},{y}' for x, y in points)
    return f'<path d="{d}" stroke="#b5ad9f" stroke-width="{w+4}" fill="none" stroke-linejoin="round" stroke-linecap="round"/><path d="{d}" stroke="url(#pave)" stroke-width="{w}" fill="none" stroke-linejoin="round" stroke-linecap="round"/>'

def footbridge(x, y, l, vert=False):
    if vert:
        return (f'<rect x="{x-12}" y="{y}" width="24" height="{l}" fill="#9a8a72"/><rect x="{x-12}" y="{y}" width="3" height="{l}" fill="#4b525a"/><rect x="{x+9}" y="{y}" width="3" height="{l}" fill="#4b525a"/>'
                f'<rect x="{x-12}" y="{y+l}" width="24" height="6" fill="rgba(0,0,0,.3)"/>')
    return (f'<rect x="{x}" y="{y-12}" width="{l}" height="24" fill="#b0a48e"/><rect x="{x}" y="{y-12}" width="{l}" height="3" fill="#4b525a"/><rect x="{x}" y="{y+9}" width="{l}" height="3" fill="#4b525a"/>'
            f'<rect x="{x}" y="{y+12}" width="{l}" height="8" fill="#7a6e5c"/><rect x="{x}" y="{y+20}" width="{l}" height="5" fill="rgba(0,0,0,.25)"/>')

def pavilion(x, y):
    o = [f'<ellipse cx="{x}" cy="{y+4}" rx="54" ry="12" fill="rgba(0,0,0,.25)"/>', f'<rect x="{x-44}" y="{y-6}" width="88" height="12" fill="#cfc6b6"/>']
    for px in (x - 36, x - 12, x + 12, x + 36): o.append(f'<rect x="{px-3}" y="{y-52}" width="6" height="48" fill="#8a2a20"/>')
    o.append(f'<path d="M{x-62},{y-50} Q{x-40},{y-58} {x},{y-86} Q{x+40},{y-58} {x+62},{y-50} Q{x+40},{y-54} {x},{y-62} Q{x-40},{y-54} {x-62},{y-50} Z" fill="url(#roofR)"/>')
    o.append(f'<path d="M{x-62},{y-50} q-6,-8 -2,-14 M{x+62},{y-50} q6,-8 2,-14" stroke="#244534" stroke-width="4" fill="none"/><circle cx="{x}" cy="{y-90}" r="5" fill="#c8983a"/>')
    return ''.join(o)

def deck(x, y, w, h):
    o = [f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="#a88a64"/>']
    for k in range(int(x) + 6, int(x + w), 8): o.append(f'<rect x="{k}" y="{y}" width="1.2" height="{h}" fill="rgba(0,0,0,.18)"/>')
    o.append(f'<rect x="{x}" y="{y}" width="{w}" height="3" fill="#4b525a"/><rect x="{x}" y="{y}" width="3" height="{h}" fill="#4b525a"/><rect x="{x+w-3}" y="{y}" width="3" height="{h}" fill="#4b525a"/>')
    for k in range(int(x), int(x + w), 12): o.append(f'<rect x="{k}" y="{y-8}" width="2" height="10" fill="#4b525a"/>')
    o.append(f'<rect x="{x}" y="{y+h}" width="{w}" height="10" fill="#6c5a44"/><rect x="{x}" y="{y+h+10}" width="{w}" height="5" fill="rgba(0,0,0,.25)"/>')
    return ''.join(o)

def build():
    o = [f'<svg id="c1_hillside" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="{W}" height="{H+60}" viewBox="0 0 {W} {H+60}">', DEFS]
    o.append(f'<rect width="{W}" height="{H+60}" fill="#4a4d52"/>')
    # the streets round it (west edge of the map, the street above, the avenue on the right, the street below)
    o.append(f'<rect x="0" y="0" width="{W}" height="{2*S}" fill="url(#pave)"/><rect x="{W-2*S}" y="0" width="{2*S}" height="{H}" fill="url(#pave)"/>')
    # the base: a sturdy stone retaining wall all round, a sidewalk outside it with benches and lamps
    bx0, by0, bx1, by1 = 0.4 * S, 2.6 * S, W - 2.6 * S, 42 * S - 2.6 * S
    o.append(f'<rect x="{bx0}" y="{by0}" width="{bx1-bx0}" height="{by1-by0}" fill="url(#lawn)"/>')
    o.append(f'<rect x="{bx0}" y="{by1}" width="{bx1-bx0}" height="{0.7*S}" fill="url(#stone)"/><rect x="{bx0}" y="{by1+0.7*S}" width="{bx1-bx0}" height="4" fill="rgba(0,0,0,.35)"/>')
    o.append(f'<rect x="{bx1}" y="{by0}" width="{0.35*S}" height="{by1-by0+0.7*S}" fill="url(#stone)"/>')

    for k in range(5):
        o.append(spr('p_street_lamp', W - 1.4 * S, 6 * S + k * 7 * S)); o.append(spr('p_park_bench', W - 1.2 * S, 9 * S + k * 7 * S))
    # the terraces, stepping up to a ridge near the top left
    rings = [(0.80, 'url(#lawn)', 34), (0.62, 'url(#lawn2)', 38), (0.44, 'url(#lawn3)', 40), (0.26, 'url(#lawn2)', 42)]
    o.append(f'<clipPath id="blk"><rect x="{bx0}" y="{by0}" width="{bx1-bx0}" height="{by1-by0}"/></clipPath><g clip-path="url(#blk)">')
    cx, cy = 13 * S, 12 * S
    for k, (f, fill, face) in enumerate(rings):
        rx, ry = (bx1 - bx0) * f * 0.62, (by1 - by0) * f * 0.52
        pts = []
        for a in range(0, 360, 15):
            r = math.radians(a); wob = 1 + 0.08 * math.sin(3 * r + k) + 0.05 * math.cos(5 * r)
            pts.append((cx + math.cos(r) * rx * wob, cy + math.sin(r) * ry * wob + (1 - f) * 40))
        pts.sort(key=lambda p: math.atan2(p[1] - cy, p[0] - cx))
        o.append(terrace(pts, fill, face))
    o.append('</g>')
    # the stream: from a spring at the ridge, falling over each terrace wall, to a pool at the bottom right
    stream = [(10 * S, 9 * S), (12 * S, 13 * S), (11 * S, 17 * S), (14 * S, 21 * S), (16 * S, 26 * S), (19 * S, 30 * S), (22 * S, 34 * S), (25 * S, 37 * S)]
    d = 'M' + ' L'.join(f'{x},{y}' for x, y in stream)
    o.append(f'<path d="{d}" stroke="#5c4a36" stroke-width="22" fill="none" stroke-linejoin="round"/><path d="{d}" stroke="url(#water)" stroke-width="15" fill="none" stroke-linejoin="round"/>')
    for (x, y) in stream[1:-1]:   # the little falls
        o.append(f'<rect x="{x-9}" y="{y-2}" width="18" height="10" fill="rgba(235,248,255,.85)"/><path d="M{x-8},{y+9} q8,6 16,0" stroke="#fff" stroke-width="2" fill="none"/>')
    o.append(f'<ellipse cx="{25.5*S}" cy="{37.4*S}" rx="{2.6*S}" ry="{1.3*S}" fill="url(#water)" stroke="#8a7e6c" stroke-width="5"/>')
    # winding paved paths, stone staircases between the terraces
    o.append(path([(2 * S, 38 * S), (6 * S, 35 * S), (9 * S, 31 * S), (7 * S, 27 * S), (10 * S, 23 * S)]))
    o.append(path([(29 * S, 33 * S), (24 * S, 30 * S), (21 * S, 25 * S), (23 * S, 20 * S), (19 * S, 15 * S)]))
    o.append(path([(10 * S, 23 * S), (15 * S, 19 * S), (19 * S, 15 * S)]))
    o.append(stairs(10 * S, 23 * S, 9 * S, 17 * S)); o.append(stairs(19 * S, 15 * S, 16 * S, 9.5 * S)); o.append(stairs(6 * S, 35 * S, 3 * S, 40 * S)); o.append(stairs(29 * S, 33 * S, 30.8 * S, 38 * S))
    o.append(footbridge(12.5 * S, 17.6 * S, 4.2 * S)); o.append(footbridge(17.2 * S, 27.5 * S, 4 * S)); o.append(footbridge(21.5 * S, 33.6 * S, 3.6 * S))
    # the ridge: a pavilion and a panoramic deck looking over the city
    o.append(deck(4 * S, 4.5 * S, 7 * S, 2.4 * S)); o.append(pavilion(16 * S, 8.5 * S))
    # dense greenery: banyans, approved trees, ferns, set on the terraces
    trees = ['t_broadleaf_0', 't_broadleaf_1', 't_oak_2', 't_cypress_0', 't_broadleaf_3', 't_oak_1', 't_birch_1', 't_coconut_palm_1', 't_sakura_0', 't_broadleaf_2', 't_oak_3', 't_cypress_2']
    for y in range(int(3 * S), int(48 * S), int(0.9 * S)):   # the left side: palms and sakura, three deep, crowns overlapping
        for k, x in enumerate((0.6 * S, 1.7 * S, 2.8 * S)):
            key = ['t_coconut_palm_0', 't_sakura_1', 't_date_palm_2', 't_sakura_3', 't_coconut_palm_2', 't_sakura_0'][(int(y / S) + k) % 6]
            o.append(spr(key, x + rnd.uniform(-6, 6), y + rnd.uniform(-6, 6) + k * 4, 0.5 + rnd.random() * 0.12))
    spots = []
    for _ in range(170):
        x, y = rnd.uniform(bx0 + S, bx1 - S), rnd.uniform(by0 + 2 * S, by1 - S)
        if any(math.hypot(x - sx, y - sy) < 1.4 * S for sx, sy in stream): continue
        if 3.5 * S < x < 11.5 * S and 3.5 * S < y < 7.5 * S: continue
        if 11 * S < x < 21 * S and 5 * S < y < 12.5 * S: continue
        spots.append((x, y))
    for x, y in sorted(spots, key=lambda p: p[1]):
        k = rnd.random()
        o.append(spr(rnd.choice(trees), x, y, 0.42 + rnd.random() * 0.16))
    # the forest running on into the top of D1 (the street between them gone), opening onto D1's sand
    d1 = 42 * S
    o.append(f'<rect x="0" y="{d1-2.6*S}" width="{W-2*S}" height="{8.6*S}" fill="url(#lawn)"/><path d="M0,{d1+6*S} Q{W*0.3},{d1+8*S} {W*0.55},{d1+6*S} T{W-2*S},{d1+7*S} L{W-2*S},{H} L0,{H} Z" fill="#e6cf9a"/>')
    for k in range(70):
        x, y = rnd.uniform(3.5 * S, W - 2.5 * S), rnd.uniform(d1 - 2 * S, d1 + 6 * S)
        o.append(spr(rnd.choice(trees + ['t_coconut_palm_0', 't_date_palm_1']), x, y, 0.42 + rnd.random() * 0.14))
    o.append(f'<text x="{W/2}" y="{d1+11*S}" text-anchor="middle" font-family="Arial" font-size="18" font-weight="700" fill="#8a6a3a">D1: the desert park continues here</text>')
    # tourists
    for look, x, y, row in (('hiker', 9 * S, 31 * S, 1), ('scientist', 6 * S, 6.4 * S, 1), ('trainerf', 8 * S, 6.6 * S, 0), ('shopper2', 15 * S, 10.6 * S, 0), ('villager1', 18 * S, 10.8 * S, 2),
                            ('jogger', 23 * S, 29.6 * S, 2), ('marina', 21 * S, 25 * S, 1), ('elder', 4 * S, 41 * S, 0), ('skater', 13.8 * S, 17.4 * S, 3), ('trainerm', 22.5 * S, 39 * S, 0)):
        o.append(guy(look, x, y, row))
    o.append(f'<rect x="0" y="{H}" width="{W}" height="60" fill="rgba(30,30,32,.92)"/><text x="16" y="{H+26}" font-family="Arial" font-size="18" font-weight="700" fill="#fff">C1 design, revised: our approved trees only, palms and sakura dense on the left, the forest running on into D1</text><text x="16" y="{H+48}" font-family="Arial" font-size="14" fill="#ddd">Stone retaining wall and sidewalk at its base; paths and stone stairs climbing the terraces; a stream falling terrace to terrace; footbridges; a pavilion and a viewing deck on the ridge; banyans, ferns and our trees; tourists</text>')
    o.append('</svg>')
    return ''.join(o)

if __name__ == '__main__':
    open(sys.argv[1], 'w', encoding='utf-8').write('<!doctype html><html><body style="margin:0">' + build() + '</body></html>')
    print('ok')
