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
from lrt6 import uri, ART, INDEX, PEOPLE, planter_olive, planter_snake, PLANT_DEFS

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

DEFS = '''<defs>''' + PLANT_DEFS + '''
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
    """A solid hilltop pavilion: a granite plinth with steps and its shaded side, four lacquered columns, a carved beam,
    and a deep two-tier tiled roof with upturned eaves, its underside in shadow; (x, y) the plinth's front middle."""
    o = [f'<ellipse cx="{x+8}" cy="{y+10}" rx="78" ry="16" fill="rgba(0,0,0,.3)"/>']
    o.append(f'<path d="M{x-58},{y-14} L{x+58},{y-14} L{x+70},{y-22} L{x-46},{y-22} Z" fill="#d6cfc2"/>')
    o.append(f'<rect x="{x-58}" y="{y-14}" width="116" height="18" fill="#b2a998"/><rect x="{x-58}" y="{y-14}" width="116" height="3" fill="#e4ddd0"/>')
    o.append(f'<path d="M{x+58},{y-14} L{x+70},{y-22} L{x+70},{y-4} L{x+58},{y+4} Z" fill="#8a8172"/>')
    for k in range(3):
        o.append(f'<rect x="{x-24+k*4}" y="{y+4+k*5}" width="{48-k*8}" height="5" fill="{["#c9c1b2", "#bcb3a3", "#aea595"][k]}"/><rect x="{x-24+k*4}" y="{y+8+k*5}" width="{48-k*8}" height="1.2" fill="rgba(0,0,0,.3)"/>')
    for px in (x - 34, x + 54):   # the back columns, in shade
        o.append(f'<rect x="{px-3}" y="{y-70}" width="6" height="48" fill="#5a1610"/>')
    for px in (x - 44, x - 15, x + 15, x + 44):
        o.append(f'<rect x="{px-5}" y="{y-20}" width="10" height="5" fill="#9a9284"/>')
        o.append(f'<rect x="{px-3.5}" y="{y-66}" width="7" height="46" fill="#9a2a20"/><rect x="{px-3.5}" y="{y-66}" width="2" height="46" fill="#c8483a"/><rect x="{px+1.5}" y="{y-66}" width="2" height="46" fill="#6a1a14"/>')
    o.append(f'<rect x="{x-56}" y="{y-74}" width="112" height="10" fill="#7a2018"/><rect x="{x-56}" y="{y-71}" width="112" height="3" fill="#c8983a"/>')
    o.append(f'<path d="M{x-80},{y-74} Q{x-60},{y-70} {x-52},{y-80} L{x+52},{y-80} Q{x+60},{y-70} {x+80},{y-74} L{x+68},{y-68} L{x-68},{y-68} Z" fill="#1c2a22"/>')
    o.append(f'<path d="M{x-84},{y-78} Q{x-62},{y-74} {x-50},{y-96} L{x+50},{y-96} Q{x+62},{y-74} {x+84},{y-78} Q{x+60},{y-84} {x+50},{y-88} L{x-50},{y-88} Q{x-60},{y-84} {x-84},{y-78} Z" fill="url(#roofR)"/>')
    for k in range(-6, 7):
        o.append(f'<line x1="{x+k*7.6}" y1="{y-95}" x2="{x+k*9.4}" y2="{y-79}" stroke="rgba(0,0,0,.22)" stroke-width="1.4"/>')
    o.append(f'<rect x="{x-26}" y="{y-110}" width="52" height="16" fill="#7a2018"/><rect x="{x-26}" y="{y-110}" width="52" height="3" fill="#c8983a"/>')
    o.append(f'<path d="M{x-52},{y-108} Q{x-38},{y-106} {x-26},{y-126} L{x+26},{y-126} Q{x+38},{y-106} {x+52},{y-108} Q{x+36},{y-114} {x+24},{y-118} L{x-24},{y-118} Q{x-36},{y-114} {x-52},{y-108} Z" fill="url(#roofR)"/>')
    o.append(f'<path d="M{x-26},{y-126} Q{x},{y-142} {x+26},{y-126} Z" fill="#2f5644"/><rect x="{x-1.5}" y="{y-152}" width="3" height="14" fill="#c8983a"/><circle cx="{x}" cy="{y-153}" r="4" fill="#e8c068"/>')
    for ex, ey in ((-84, 78), (84, 78), (-52, 108), (52, 108)):
        o.append(f'<circle cx="{x+ex}" cy="{y-ey}" r="2.5" fill="#c8983a"/>')
    return ''.join(o)

def deck(x, y, w, h):
    """The ridge's viewing deck: a raised timber platform on a stone base with steel posts, its edge face showing its
    thickness, planks in perspective, a glass balustrade with steel posts and handrail on its open sides, two coin
    telescopes facing the city, a bench, a planter and a sign."""
    o = []
    o.append(f'<rect x="{x+6}" y="{y+h+6}" width="{w}" height="22" fill="rgba(0,0,0,.28)"/>')                       # its shadow on the slope
    o.append(f'<rect x="{x+4}" y="{y+h+8}" width="{w-8}" height="14" fill="url(#stone)"/><rect x="{x+4}" y="{y+h+8}" width="{w-8}" height="2" fill="#cfc6b6"/>')   # the stone base
    for px in range(int(x) + 14, int(x + w) - 8, 46):                                                                 # steel posts under its edge
        o.append(f'<rect x="{px}" y="{y+h+2}" width="5" height="12" fill="#5c646c"/><rect x="{px}" y="{y+h+2}" width="1.5" height="12" fill="#9aa2aa"/>')
    o.append(f'<rect x="{x}" y="{y+h-2}" width="{w}" height="9" fill="#6a4e34"/><rect x="{x}" y="{y+h-2}" width="{w}" height="2" fill="#8a6a48"/>')   # the deck's edge face
    o.append(f'<rect x="{x+w}" y="{y}" width="6" height="{h+7}" fill="#4e3826"/>')                                     # its shaded side
    gtop = f'<linearGradient id="dk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b48e62"/><stop offset="1" stop-color="#94724c"/></linearGradient>'
    o.append(f'<defs>{gtop}</defs><rect x="{x}" y="{y}" width="{w}" height="{h-2}" fill="url(#dk)"/>')
    for k in range(int(y) + 5, int(y + h - 2), 6):                                                                    # the planks, their joints and grain
        o.append(f'<rect x="{x}" y="{k}" width="{w}" height="1" fill="rgba(60,40,20,.35)"/>')
        o.append(f'<rect x="{x + ((k * 37) % int(w - 30))}" y="{k-3}" width="22" height="0.8" fill="rgba(255,240,210,.18)"/>')
    for k in range(int(x) + 40, int(x + w), 60): o.append(f'<rect x="{k}" y="{y}" width="1" height="{h-2}" fill="rgba(60,40,20,.25)"/>')
    # the balustrade: glass panels between steel posts, a handrail, on the open (north and west) sides
    o.append(f'<rect x="{x}" y="{y-12}" width="{w}" height="12" fill="rgba(200,228,240,.35)"/><rect x="{x}" y="{y-12}" width="{w}" height="1.2" fill="rgba(255,255,255,.7)"/>')
    o.append(f'<rect x="{x-2}" y="{y-14}" width="{w+4}" height="3" fill="#8a9298"/><rect x="{x-2}" y="{y-14}" width="{w+4}" height="1" fill="#d6dce0"/>')
    for k in range(int(x), int(x + w) + 1, 22): o.append(f'<rect x="{k-1}" y="{y-14}" width="2.4" height="15" fill="#5c646c"/>')
    o.append(f'<rect x="{x-2}" y="{y-14}" width="3" height="{h+2}" fill="#5c646c"/><rect x="{x}" y="{y-12}" width="2" height="{h}" fill="rgba(200,228,240,.3)"/>')
    for tx in (x + 28, x + w - 40):   # coin telescopes: a steel pedestal, the binocular head on its yoke, shaded, lit on top
        ty = y + 14
        o.append(f'<ellipse cx="{tx}" cy="{ty+1}" rx="7" ry="2.2" fill="rgba(0,0,0,.3)"/>')
        o.append(f'<rect x="{tx-5}" y="{ty-2}" width="10" height="3" rx="1" fill="#4a5056"/>')
        o.append(f'<rect x="{tx-2.2}" y="{ty-15}" width="4.4" height="13" fill="#6c747c"/><rect x="{tx-2.2}" y="{ty-15}" width="1.4" height="13" fill="#aab2ba"/><rect x="{tx+1}" y="{ty-15}" width="1.2" height="13" fill="#40464c"/>')
        o.append(f'<rect x="{tx-4}" y="{ty-17}" width="8" height="3" fill="#3c4246"/>')
        o.append(f'<rect x="{tx-7.5}" y="{ty-25}" width="15" height="8" rx="2.5" fill="#2e6f8e"/><rect x="{tx-7.5}" y="{ty-25}" width="15" height="2.4" rx="1.2" fill="#5aa0c2"/><rect x="{tx-7.5}" y="{ty-19}" width="15" height="2" fill="#1f4a5e"/>')
        o.append(f'<circle cx="{tx-3.5}" cy="{ty-27}" r="2.6" fill="#1c2a30"/><circle cx="{tx+3.5}" cy="{ty-27}" r="2.6" fill="#1c2a30"/><circle cx="{tx-4.2}" cy="{ty-27.6}" r="0.9" fill="#8fd0ee"/><circle cx="{tx+2.8}" cy="{ty-27.6}" r="0.9" fill="#8fd0ee"/>')
        o.append(f'<rect x="{tx-1.5}" y="{ty-11}" width="3" height="2" fill="#e8c068"/>')
    o.append(spr('p_park_bench', x + w * 0.5, y + h - 8, 0.45))
    o.append(planter_olive(x + w - 18, y + h - 6, 0.42)); o.append(planter_snake(x + w - 40, y + h - 6, 0.38))
    o.append(spr('p_r1_notice_board', x + 22, y + h - 6, 0.36))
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
    ring_pts = []
    for k, (f, fill, face) in enumerate(rings):
        rx, ry = (bx1 - bx0) * f * 0.62, (by1 - by0) * f * 0.52
        pts = []
        for a in range(0, 360, 15):
            r = math.radians(a); wob = 1 + 0.08 * math.sin(3 * r + k) + 0.05 * math.cos(5 * r)
            pts.append((cx + math.cos(r) * rx * wob, cy + math.sin(r) * ry * wob + (1 - f) * 40))
        pts.sort(key=lambda p: math.atan2(p[1] - cy, p[0] - cx))
        o.append(terrace(pts, fill, face)); ring_pts.append(pts)
    o.append('</g>')
    # the stream: from a spring at the ridge, falling over each terrace wall, to a pool at the bottom right
    stream = [(10 * S, 9 * S), (12 * S, 13 * S), (11 * S, 17 * S), (14 * S, 21 * S), (16 * S, 26 * S), (19 * S, 30 * S), (22 * S, 34 * S), (25 * S, 37 * S)]
    d = 'M' + ' L'.join(f'{x},{y}' for x, y in stream)
    o.append(f'<path d="{d}" stroke="rgba(0,0,0,.25)" stroke-width="40" fill="none" stroke-linejoin="round" transform="translate(4,6)"/>')
    o.append(f'<path d="{d}" stroke="#8a8070" stroke-width="34" fill="none" stroke-linejoin="round"/>')
    o.append(f'<path d="{d}" stroke="#b5ab98" stroke-width="34" fill="none" stroke-linejoin="round" stroke-dasharray="6 5" opacity=".55"/>')
    o.append(f'<path d="{d}" stroke="#2f261c" stroke-width="24" fill="none" stroke-linejoin="round"/>')
    o.append(f'<path d="{d}" stroke="#1f5a78" stroke-width="18" fill="none" stroke-linejoin="round" transform="translate(0,2)"/>')
    o.append(f'<path d="{d}" stroke="#5aa8c8" stroke-width="11" fill="none" stroke-linejoin="round"/>')
    o.append(f'<path d="{d}" stroke="#a8e0f0" stroke-width="3" fill="none" stroke-linejoin="round" stroke-dasharray="10 14" transform="translate(-3,-1)"/>')
    for (x, y) in stream[1:-1]:   # falls dropping down each terrace wall, foam at the foot
        o.append(f'<rect x="{x-11}" y="{y-4}" width="22" height="30" fill="#2f261c"/><rect x="{x-9}" y="{y-4}" width="18" height="28" fill="#6fbcd8"/>')
        for k in range(5):
            o.append(f'<rect x="{x-8+k*4}" y="{y-3}" width="1.6" height="26" fill="rgba(255,255,255,.75)"/>')
        o.append(f'<ellipse cx="{x}" cy="{y+25}" rx="15" ry="5" fill="rgba(255,255,255,.9)"/><ellipse cx="{x-6}" cy="{y+28}" rx="6" ry="2.5" fill="rgba(255,255,255,.7)"/>')
    o.append(f'<ellipse cx="{25.5*S+4}" cy="{37.4*S+6}" rx="{2.6*S+6}" ry="{1.3*S+5}" fill="rgba(0,0,0,.25)"/><ellipse cx="{25.5*S}" cy="{37.4*S}" rx="{2.6*S+6}" ry="{1.3*S+5}" fill="#8a8070"/>')
    o.append(f'<ellipse cx="{25.5*S}" cy="{37.4*S+3}" rx="{2.6*S}" ry="{1.3*S}" fill="#1f5a78"/><ellipse cx="{25.5*S-6}" cy="{37.4*S}" rx="{2.2*S}" ry="{1.0*S}" fill="#5aa8c8"/><ellipse cx="{25.5*S-14}" cy="{37.4*S-6}" rx="{1.0*S}" ry="{0.3*S}" fill="rgba(255,255,255,.35)"/>')
    # winding paved paths, stone staircases between the terraces
    paths = [[(2 * S, 38 * S), (6 * S, 35 * S), (9 * S, 31 * S), (7 * S, 27 * S), (10 * S, 23 * S)], [(29 * S, 33 * S), (24 * S, 30 * S), (21 * S, 25 * S), (23 * S, 20 * S), (19 * S, 15 * S)], [(10 * S, 23 * S), (15 * S, 19 * S), (19 * S, 15 * S)]]
    for pp in paths:
        o.append(path(pp))
    o.append(stairs(10 * S, 23 * S, 9 * S, 17 * S)); o.append(stairs(19 * S, 15 * S, 16 * S, 9.5 * S)); o.append(stairs(6 * S, 35 * S, 3 * S, 40 * S)); o.append(stairs(29 * S, 33 * S, 30.8 * S, 38 * S))
    o.append(footbridge(12.5 * S, 17.6 * S, 4.2 * S)); o.append(footbridge(17.2 * S, 27.5 * S, 4 * S)); o.append(footbridge(21.5 * S, 33.6 * S, 3.6 * S))
    # the ridge: a pavilion and a panoramic deck looking over the city
    o.append(deck(4 * S, 4.5 * S, 7 * S, 2.4 * S)); o.append(pavilion(16 * S, 8.5 * S))
    # the planting: rows along each terrace edge, an avenue along each path, groves; open lawn round the pavilion, the deck
    # and the stream; forest kinds at the top giving way to palms lower down, and only palms where it meets D1
    forest = ['t_broadleaf_0', 't_broadleaf_1', 't_oak_2', 't_cypress_0', 't_broadleaf_3', 't_oak_1', 't_birch_1', 't_broadleaf_2', 't_oak_3', 't_cypress_2', 't_sakura_0']
    palms = ['t_coconut_palm_0', 't_coconut_palm_1', 't_coconut_palm_2', 't_date_palm_0', 't_date_palm_1', 't_date_palm_2']
    top_y, bot_y = by0, 47 * S
    def kind(x, y):
        t = (y - top_y) / (bot_y - top_y); pr = 0
        return rnd.choice(palms) if rnd.random() < pr else rnd.choice(forest)
    def near_seg(x, y, pts, r):
        for (ax, ay), (bx2, by2) in zip(pts, pts[1:]):
            dx, dy = bx2 - ax, by2 - ay; L2 = dx * dx + dy * dy or 1; t = max(0, min(1, ((x - ax) * dx + (y - ay) * dy) / L2))
            if math.hypot(x - ax - t * dx, y - ay - t * dy) < r: return True
        return False
    planted = []
    def clear(x, y):
        if not (bx0 + 3.6 * S < x < bx1 - 0.6 * S and by0 + 0.6 * S < y < by1 - 0.3 * S): return False
        if near_seg(x, y, stream, 1.5 * S): return False
        if any(near_seg(x, y, pp, 0.9 * S) for pp in paths): return False
        if 3.5 * S < x < 11.5 * S and 3.5 * S < y < 7.6 * S: return False
        if 10.5 * S < x < 21.5 * S and 3.5 * S < y < 12.8 * S: return False
        if math.hypot(x - 25.5 * S, y - 37.4 * S) < 3.4 * S: return False
        return all(math.hypot(x - qx, y - qy) > 0.95 * S for qx, qy, _ in planted)
    for pts in ring_pts:
        loop = pts + [pts[0]]
        for (ax, ay), (bx2, by2) in zip(loop, loop[1:]):
            n = max(1, int(math.hypot(bx2 - ax, by2 - ay) / (1.25 * S)))
            for k in range(n):
                t = (k + 0.5) / n; x, y = ax + (bx2 - ax) * t, ay + (by2 - ay) * t - 0.6 * S
                if clear(x, y): planted.append((x, y, kind(x, y)))
    for pp in paths:
        for (ax, ay), (bx2, by2) in zip(pp, pp[1:]):
            L = math.hypot(bx2 - ax, by2 - ay); nx, ny = -(by2 - ay) / L, (bx2 - ax) / L
            k = 0
            while (k + 0.5) * 2.2 * S < L:
                t = (k + 0.5) * 2.2 * S / L
                for sd in (1, -1):
                    x, y = ax + (bx2 - ax) * t + nx * 1.25 * S * sd, ay + (by2 - ay) * t + ny * 1.25 * S * sd
                    if clear(x, y): planted.append((x, y, kind(x, y)))
                k += 1
    for gx, gy in ((27 * S, 5 * S), (24 * S, 11 * S), (28 * S, 22 * S), (6 * S, 14 * S), (6 * S, 22 * S), (14 * S, 33 * S), (29 * S, 28 * S)):
        for k in range(9):
            a2 = k * 2.4; r2 = 0.9 * S * math.sqrt(k + 0.5)
            x, y = gx + math.cos(a2) * r2, gy + math.sin(a2) * r2 * 0.8
            if clear(x, y): planted.append((x, y, kind(x, y)))
    for y in range(int(0.2 * S), int(46 * S), int(0.9 * S)):   # the left side: palms and sakura, the full length, top to the sand
        for k, x in enumerate((0.6 * S, 1.7 * S, 2.8 * S)):
            key = ['t_coconut_palm_0', 't_sakura_1', 't_date_palm_2', 't_sakura_3', 't_coconut_palm_2', 't_sakura_0'][(int(y / S) + k) % 6]
            planted.append((x + rnd.uniform(-5, 5), y + k * 4, key))
    d1 = 42 * S
    # (the owner: "The transition of c1 and d1 should be smooth"): the lawn thins to dry grass, then to sand, over five
    # squares, its edge wandering; tufts of grass stray onto the sand; one fringe of palms along the edge
    o.append(f'<defs><linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4f7f3a"/><stop offset=".35" stop-color="#7f9a4c"/><stop offset=".6" stop-color="#b9b06a"/><stop offset=".85" stop-color="#dcc88e"/><stop offset="1" stop-color="#e6cf9a"/></linearGradient></defs>')
    o.append(f'<rect x="0" y="{d1-2.6*S}" width="{W-2*S}" height="{3*S}" fill="url(#lawn)"/>')
    o.append(f'<rect x="0" y="{d1+0.3*S}" width="{W-2*S}" height="{5.5*S}" fill="url(#fade)"/><rect x="0" y="{d1+5.8*S}" width="{W-2*S}" height="{H-d1-5.8*S}" fill="#e6cf9a"/>')
    for k in range(70):   # the wandering edge: patches of grass reaching into the sand, sand reaching into the grass
        x, y = rnd.uniform(0, W - 2 * S), d1 + rnd.uniform(1.2, 6.5) * S; t = (y - d1) / (6.5 * S)
        col = '#7f9a4c' if rnd.random() > t else '#e2cc94'
        o.append(f'<ellipse cx="{x}" cy="{y}" rx="{rnd.uniform(0.6, 1.8)*S}" ry="{rnd.uniform(0.3, 0.7)*S}" fill="{col}" opacity=".7"/>')
    for k in range(90):   # tufts of grass straying out onto the sand
        x, y = rnd.uniform(0.3 * S, W - 2.4 * S), d1 + rnd.uniform(2.5, 9) * S
        o.append(''.join(f'<path d="M{x+i*3},{y} q{(i-1)*2},-6 {(i-1)*4},-9" stroke="#7a8f44" stroke-width="1.6" fill="none"/>' for i in range(3)))
    # (the owner: "Behind the palm trees should be regular trees for the transition as well"): a band of ordinary trees,
    # two deep, between the forest and the palm fringe
    for row, yy in enumerate((d1 - 1.4 * S, d1 + 0.2 * S)):
        x = 3.6 * S + row * 0.8 * S
        while x < W - 2.8 * S:
            if math.hypot(x - 25.5 * S, yy - 37.4 * S) > 3.6 * S: planted.append((x + rnd.uniform(-5, 5), yy + rnd.uniform(-5, 5), rnd.choice(forest)))
            x += 1.35 * S + rnd.uniform(0, 0.3 * S)
    x = 1.0 * S
    while x < W - 2.6 * S:   # one fringe of palms along the edge where the grass meets the sand
        planted.append((x + rnd.uniform(-6, 6), d1 + 2.2 * S + rnd.uniform(-8, 8), rnd.choice(palms))); x += 1.7 * S + rnd.uniform(0, 0.5 * S)
    for x, y, key in sorted(planted, key=lambda q: q[1]):
        o.append(spr(key, x, y, (0.5 if 'palm' in key else 0.46) + rnd.random() * 0.1))
    o.append(f'<text x="{W/2}" y="{d1+11*S}" text-anchor="middle" font-family="Arial" font-size="18" font-weight="700" fill="#8a6a3a">D1: the desert park continues here</text>')
    # tourists
    for look, x, y, row in (('hiker', 9 * S, 31 * S, 1), ('scientist', 6 * S, 6.4 * S, 1), ('trainerf', 8 * S, 6.6 * S, 0), ('shopper2', 15 * S, 10.6 * S, 0), ('villager1', 18 * S, 10.8 * S, 2),
                            ('jogger', 23 * S, 29.6 * S, 2), ('marina', 21 * S, 25 * S, 1), ('elder', 4 * S, 41 * S, 0), ('skater', 13.8 * S, 17.4 * S, 3), ('trainerm', 22.5 * S, 39 * S, 0)):
        o.append(guy(look, x, y, row))
    o.append(f'<rect x="0" y="{H}" width="{W}" height="60" fill="rgba(30,30,32,.92)"/><text x="16" y="{H+26}" font-family="Arial" font-size="18" font-weight="700" fill="#fff">C1 design, round 4: forest inside, palms only on the edges, a smooth grass-to-sand fade into D1</text><text x="16" y="{H+48}" font-family="Arial" font-size="14" fill="#ddd">Stone retaining wall and sidewalk at its base; paths and stone stairs climbing the terraces; a stream falling terrace to terrace; footbridges; a solid pavilion and a viewing deck on the ridge; our trees in rows, avenues and groves, turning to palms toward D1; tourists</text>')
    o.append('</svg>')
    return ''.join(o)

if __name__ == '__main__':
    open(sys.argv[1], 'w', encoding='utf-8').write('<!doctype html><html><body style="margin:0">' + build() + '</body></html>')
    print('ok')
