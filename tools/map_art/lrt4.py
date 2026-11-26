"""Release 44 design sheets (the owner, 27 Nov 2026: "Major Revamp - Voltaris City Railway & Train Stations"; designs
first, built only once approved): the glass cover over the elevated line (two options), the new station building, and
the station's inside in two halves. Drawn at four times the game's size (a square is 64 pixels, a person 80 tall) in
the game's own top-down three-quarter view.
Run: python tools/map_art/lrt4.py <out.html>   then   node tools/map_art/shot_svgs.mjs <out.html> <out dir>
"""
import sys, math

S = 4
def person(x, y, shirt='#5a6a8a', legs='#2e3440', hair='#3a2a20', skin='#e8c3a0', face=True, scale=1.0, back=False):
    """A simple person standing with feet at (x, y), 80 pixels tall (the game's trainer at this scale)."""
    k = scale
    def r(a): return a * k
    g = [f'<g transform="translate({x},{y})">',
         f'<ellipse cx="0" cy="0" rx="{r(16)}" ry="{r(5)}" fill="rgba(0,0,0,.22)"/>',
         f'<rect x="{r(-9)}" y="{r(-34)}" width="{r(8)}" height="{r(33)}" rx="{r(3)}" fill="{legs}"/>',
         f'<rect x="{r(1)}" y="{r(-34)}" width="{r(8)}" height="{r(33)}" rx="{r(3)}" fill="{legs}"/>',
         f'<rect x="{r(-13)}" y="{r(-60)}" width="{r(26)}" height="{r(30)}" rx="{r(8)}" fill="{shirt}"/>',
         f'<rect x="{r(-17)}" y="{r(-58)}" width="{r(6)}" height="{r(22)}" rx="{r(3)}" fill="{shirt}"/>',
         f'<rect x="{r(11)}" y="{r(-58)}" width="{r(6)}" height="{r(22)}" rx="{r(3)}" fill="{shirt}"/>',
         f'<circle cx="0" cy="{r(-70)}" r="{r(11)}" fill="{skin}"/>',
         f'<path d="M{r(-11)},{r(-70)} a{r(11)},{r(11)} 0 0 1 {r(22)},0 l0,{r(-3) if not back else r(6)} q{r(-11)},{r(-9)} {r(-22)},0 z" fill="{hair}"/>' ]
    if back:
        g.append(f'<circle cx="0" cy="{r(-70)}" r="{r(11)}" fill="{hair}"/>')
    elif face:
        g.append(f'<circle cx="{r(-4)}" cy="{r(-69)}" r="{r(1.6)}" fill="#2a2020"/><circle cx="{r(4)}" cy="{r(-69)}" r="{r(1.6)}" fill="#2a2020"/>')
    g.append('</g>')
    return ''.join(g)

DEFS = '''<defs>
<linearGradient id="conTop" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c9c4bb"/><stop offset="1" stop-color="#b9b3a9"/></linearGradient>
<linearGradient id="conFace" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a8a298"/><stop offset=".7" stop-color="#8f897f"/><stop offset="1" stop-color="#7a746b"/></linearGradient>
<linearGradient id="pier" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#9c968c"/><stop offset=".35" stop-color="#cfc9bf"/><stop offset="1" stop-color="#8a847a"/></linearGradient>
<linearGradient id="trainSide" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f2f3f2"/><stop offset=".55" stop-color="#e3e5e4"/><stop offset="1" stop-color="#c9ccca"/></linearGradient>
<linearGradient id="trainRoof" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b8bcbd"/><stop offset="1" stop-color="#d6d9d9"/></linearGradient>
<linearGradient id="win" x1="0" y1="0" x2="0.3" y2="1"><stop offset="0" stop-color="#5f7686"/><stop offset=".5" stop-color="#2f4250"/><stop offset="1" stop-color="#22303a"/></linearGradient>
<linearGradient id="glassArch" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="rgba(235,245,252,.55)"/><stop offset=".25" stop-color="rgba(200,225,240,.22)"/><stop offset="1" stop-color="rgba(170,205,228,.14)"/></linearGradient>
<linearGradient id="glassSheen" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="rgba(255,255,255,0)"/><stop offset=".45" stop-color="rgba(255,255,255,.38)"/><stop offset=".55" stop-color="rgba(255,255,255,.05)"/><stop offset="1" stop-color="rgba(255,255,255,0)"/></linearGradient>
<linearGradient id="glassFlat" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="rgba(225,240,250,.42)"/><stop offset="1" stop-color="rgba(180,210,230,.16)"/></linearGradient>
<linearGradient id="steel" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7d838a"/><stop offset=".5" stop-color="#c2c7cc"/><stop offset="1" stop-color="#6f757c"/></linearGradient>
<linearGradient id="stone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9d1c3"/><stop offset="1" stop-color="#c7bead"/></linearGradient>
<linearGradient id="stoneDark" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9d958a"/><stop offset="1" stop-color="#8a8277"/></linearGradient>
<linearGradient id="roofTop" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9b6ae"/><stop offset="1" stop-color="#a7a39a"/></linearGradient>
<linearGradient id="carpet" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#cbbfae"/><stop offset="1" stop-color="#bfb29f"/></linearGradient>
<linearGradient id="concrete" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b3b0aa"/><stop offset="1" stop-color="#a5a29c"/></linearGradient>
<linearGradient id="screen" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c2630"/><stop offset="1" stop-color="#111820"/></linearGradient>
<pattern id="pave" width="64" height="32" patternUnits="userSpaceOnUse"><rect width="64" height="32" fill="#cfcac1"/><path d="M0 0H64M0 16H64M16 0V16M48 16V32" stroke="#bdb7ad" stroke-width="1.5"/></pattern>
<pattern id="conc" width="128" height="128" patternUnits="userSpaceOnUse"><rect width="128" height="128" fill="url(#concrete)"/><path d="M0 0H128M0 0V128" stroke="#9a978f" stroke-width="1.2"/><circle cx="30" cy="44" r="1.2" fill="#9c9992"/><circle cx="90" cy="20" r="1" fill="#9c9992"/><circle cx="70" cy="96" r="1.3" fill="#9c9992"/></pattern>
<pattern id="weave" width="12" height="12" patternUnits="userSpaceOnUse"><rect width="12" height="12" fill="url(#carpet)"/><path d="M0 6H12M6 0V12" stroke="rgba(255,255,255,.07)" stroke-width="2"/></pattern>
<pattern id="polish" width="128" height="128" patternUnits="userSpaceOnUse"><rect width="128" height="128" fill="#e2ddd4"/><path d="M0 0H128M0 0V128" stroke="#cfc9be" stroke-width="1.5"/><path d="M10 120L120 10" stroke="rgba(255,255,255,.25)" stroke-width="10"/></pattern>
<filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="6"/></filter>
</defs>'''

def train_side(x, y, w, h, doors_open=False, n_doors=3, name=''):
    """The train's side (facing the viewer) with its roof strip above; (x, y) is the roof's top left; the body is h tall."""
    roof = 22
    o = [f'<rect x="{x}" y="{y}" width="{w}" height="{roof}" rx="10" fill="url(#trainRoof)"/>',
         f'<rect x="{x+30}" y="{y+5}" width="{w-60}" height="8" rx="4" fill="#9ea3a5"/>',
         f'<rect x="{x}" y="{y+roof-4}" width="{w}" height="{h}" rx="14" fill="url(#trainSide)" stroke="#8d9396" stroke-width="2"/>',
         f'<rect x="{x}" y="{y+roof+h-44}" width="{w}" height="10" fill="#6f7a6e"/>',          # a muted green stripe
         f'<rect x="{x}" y="{y+roof+h-34}" width="{w}" height="4" fill="#b59a62"/>']           # a thin brass line
    # the windows, a band of glass, broken by the doors
    wy, wh = y + roof + 10, h * 0.42
    o.append(f'<rect x="{x+18}" y="{wy}" width="{w-36}" height="{wh}" rx="8" fill="url(#win)"/>')
    o.append(f'<path d="M{x+40},{wy+wh} L{x+110},{wy}" stroke="rgba(255,255,255,.18)" stroke-width="16"/>')
    o.append(f'<path d="M{x+w*0.55},{wy+wh} L{x+w*0.55+60},{wy}" stroke="rgba(255,255,255,.12)" stroke-width="10"/>')
    for i in range(n_doors):
        dx = x + w * (i + 0.5) / n_doors - 24
        if doors_open:
            o.append(f'<rect x="{dx-18}" y="{wy-2}" width="84" height="{h-14}" fill="#3a3f43"/><rect x="{dx-30}" y="{wy-2}" width="14" height="{h-14}" fill="#cfd3d3"/><rect x="{dx+64}" y="{wy-2}" width="14" height="{h-14}" fill="#cfd3d3"/>')
            o.append(f'<rect x="{dx-18}" y="{wy+h-30}" width="84" height="12" fill="rgba(255,236,190,.35)"/>')
        else:
            o.append(f'<rect x="{dx}" y="{wy-2}" width="48" height="{h-14}" rx="4" fill="#d9dcdb" stroke="#8d9396" stroke-width="2"/><line x1="{dx+24}" y1="{wy-2}" x2="{dx+24}" y2="{wy+h-16}" stroke="#8d9396" stroke-width="2"/><rect x="{dx+5}" y="{wy+4}" width="38" height="{wh*0.7}" rx="3" fill="url(#win)"/>')
    if name:
        o.append(f'<text x="{x+w-120}" y="{wy-4}" font-family="Arial" font-size="13" font-weight="700" fill="#5d6466">{name}</text>')
    return ''.join(o)

def guideway(x0, x1, top, depth=84, face=34, joints=192):
    """The elevated line: its top (plain concrete, the tracks set in it), then (drawn later) its face."""
    o = [f'<rect x="{x0}" y="{top}" width="{x1-x0}" height="{depth}" fill="url(#conTop)"/>',
         f'<rect x="{x0}" y="{top+depth/2-3}" width="{x1-x0}" height="6" fill="#a9a398"/>']   # the low wall between the tracks
    return ''.join(o)

def guideway_face(x0, x1, top, depth=84, face=34, joints=192):
    o = [f'<rect x="{x0}" y="{top+depth-6}" width="{x1-x0}" height="8" fill="#d6d1c8"/>',      # the near edge's lip (hides the wheels)
         f'<rect x="{x0}" y="{top+depth+2}" width="{x1-x0}" height="{face}" fill="url(#conFace)"/>',
         f'<rect x="{x0}" y="{top+depth+face+2}" width="{x1-x0}" height="4" fill="rgba(0,0,0,.25)"/>']
    for jx in range(int(x0) + joints // 2, int(x1), joints):
        o.append(f'<rect x="{jx}" y="{top+depth+2}" width="2" height="{face}" fill="rgba(0,0,0,.18)"/>')
    return ''.join(o)

def pier(x, top, ground):
    return (f'<ellipse cx="{x}" cy="{ground}" rx="46" ry="10" fill="rgba(0,0,0,.18)"/>'
            f'<rect x="{x-24}" y="{top}" width="48" height="{ground-top}" fill="url(#pier)"/>'
            f'<rect x="{x-40}" y="{top}" width="80" height="16" fill="#b6b0a6"/><rect x="{x-40}" y="{top+16}" width="80" height="5" fill="rgba(0,0,0,.18)"/>')

def street(w, h, road_y, road_h):
    return (f'<rect width="{w}" height="{h}" fill="url(#pave)"/>'
            f'<rect x="0" y="{road_y}" width="{w}" height="{road_h}" fill="#4a4d52"/>'
            f'<rect x="0" y="{road_y}" width="{w}" height="6" fill="#bdb7ad"/><rect x="0" y="{road_y+road_h-6}" width="{w}" height="6" fill="#bdb7ad"/>'
            + ''.join(f'<rect x="{x}" y="{road_y+road_h/2-3}" width="60" height="6" fill="#e6e2d8"/>' for x in range(30, w, 140)))

# ------------------------------------------------------------------ A: the glass cover, two options
def sheet_cover(option):
    W, H = 1600, 720
    top, depth = 300, 84
    o = [f'<svg id="lrt_cover_{option}" xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">', DEFS]
    o.append(street(W, H, 560, 130))
    o.append(f'<rect x="0" y="{top+depth+40}" width="{W}" height="70" fill="rgba(30,30,30,.10)" filter="url(#soft)"/>')   # its shadow on the street
    for px in (260, 1028):
        o.append(pier(px, top + depth + 30, 600))
    o.append(guideway(0, W, top, depth))
    # the far track's train (westbound), its lower body behind the middle wall
    o.append(f'<g>{train_side(980, top - 150, 560, 150)}</g>')
    o.append(f'<rect x="0" y="{top+depth/2-4}" width="{W}" height="10" fill="#b0aa9f"/>')
    # the near track's train (eastbound), standing; its wheels behind the near edge
    o.append(train_side(120, top - 108, 640, 150))
    o.append(guideway_face(0, W, top, depth))
    # the cover
    if option == 'a':
        base_far, base_near, crest = top - 6, top + depth - 4, top - 230
        bay = 96
        # the vault: glass between the two sills, ribs every bay
        o.append(f'<path d="M0,{base_near} C0,{crest+40} 0,{crest} 0,{crest} L{W},{crest} L{W},{base_near} Z" fill="none"/>')
        o.append(f'<rect x="0" y="{crest}" width="{W}" height="{base_near-crest}" fill="url(#glassArch)"/>')
        o.append(f'<rect x="0" y="{crest}" width="{W}" height="54" fill="url(#glassSheen)" opacity=".9"/>')
        for i in range(0, W + bay, bay):   # ribs: seen end-on as thin steel arcs (the near half of each)
            o.append(f'<path d="M{i},{base_near} C{i},{crest+70} {i+10},{crest} {i+24},{crest}" stroke="#8b9198" stroke-width="5" fill="none"/>'
                     f'<path d="M{i+1},{base_near} C{i+1},{crest+70} {i+11},{crest} {i+25},{crest}" stroke="rgba(255,255,255,.55)" stroke-width="1.5" fill="none"/>')
        for yy in (crest, crest + 60, crest + 140, base_near - 30):   # the long glazing bars
            o.append(f'<rect x="0" y="{yy}" width="{W}" height="4" fill="#9aa0a6"/><rect x="0" y="{yy}" width="{W}" height="1.2" fill="rgba(255,255,255,.7)"/>')
        for k in range(6):   # the sky's reflection, slanting
            sx = 140 + k * 260
            o.append(f'<path d="M{sx},{base_near-10} L{sx+90},{crest+8}" stroke="rgba(255,255,255,.16)" stroke-width="26"/>')
        o.append(f'<rect x="0" y="{base_near-10}" width="{W}" height="12" fill="url(#steel)"/>')   # the sill on the near edge
        o.append(f'<rect x="0" y="{crest-8}" width="{W}" height="10" fill="url(#steel)"/>')
        title = 'Option 1 - an arched glass vault'
        note = 'Curved, clear architectural glass on slim steel ribs every 1.5 squares; a steel sill on each edge. The train and the line stay solid and fully visible through it.'
    else:
        roof_y, post_h = top - 205, 0
        o.append(f'<rect x="0" y="{roof_y}" width="{W}" height="{top+depth-4-roof_y}" fill="url(#glassFlat)"/>')
        o.append(f'<rect x="0" y="{roof_y}" width="{W}" height="38" fill="rgba(235,245,252,.45)"/>')       # the roof seen from above
        o.append(f'<rect x="0" y="{roof_y+30}" width="{W}" height="40" fill="url(#glassSheen)"/>')
        for i in range(0, W + 1, 192):   # posts, beams
            o.append(f'<rect x="{i-5}" y="{roof_y}" width="10" height="{top+depth-4-roof_y}" fill="url(#steel)"/>')
            o.append(f'<rect x="{i-5}" y="{roof_y}" width="10" height="38" fill="#9aa0a6"/>')
        for yy in (roof_y, roof_y + 36, top + depth - 14):
            o.append(f'<rect x="0" y="{yy}" width="{W}" height="6" fill="#9aa0a6"/><rect x="0" y="{yy}" width="{W}" height="1.5" fill="rgba(255,255,255,.75)"/>')
        for k in range(7):
            sx = 60 + k * 240
            o.append(f'<path d="M{sx},{top+depth-16} L{sx+70},{roof_y+40}" stroke="rgba(255,255,255,.15)" stroke-width="22"/>')
        title = 'Option 2 - a flat glass roof on slim posts'
        note = 'Clear glass side panes and a flat glass roof on brushed-steel posts every 3 squares. Quieter and more modern; the train and the line stay solid and fully visible.'
    # people on the street for scale
    o.append(person(520, 520, '#7a6a5a', back=True)); o.append(person(1300, 690, '#4f6a8a'))
    o.append(f'<rect x="0" y="0" width="{W}" height="54" fill="rgba(30,30,32,.72)"/><text x="24" y="36" font-family="Arial" font-size="24" font-weight="700" fill="#fff">{title}</text>')
    o.append(f'<text x="24" y="{H-16}" font-family="Arial" font-size="17" fill="#2a2a2a">{note}</text>')
    o.append('</svg>')
    return ''.join(o)

# ------------------------------------------------------------------ B: the station building
def sheet_station():
    W, H = 1600, 1000
    top, depth = 250, 84            # the line, at the same height as on the map
    o = [f'<svg id="lrt_station" xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">', DEFS]
    o.append(street(W, H, 900, 100))
    sx0, sx1 = 360, 1240            # the station's width (about 14 squares)
    # the line, on both sides, runs into the station's upper floor
    o.append(guideway(0, W, top, depth))
    for px in (150, 1450):
        o.append(pier(px, top + depth + 30, 620))
    # the station body: the platform level (its roof seen from above), the hall below
    roof_top, plat_y, face_top = top - 150, top + depth, top + depth + 70
    o.append(f'<rect x="{sx0}" y="{roof_top}" width="{sx1-sx0}" height="{top-roof_top+depth+70}" fill="url(#roofTop)"/>')
    # a long glazed opening in the roof over the tracks so the train is seen standing at the platform
    o.append(f'<rect x="{sx0+30}" y="{top-6}" width="{sx1-sx0-60}" height="{depth+8}" fill="url(#conTop)"/>')
    o.append(f'<rect x="{sx0+30}" y="{top+depth/2-4}" width="{sx1-sx0-60}" height="10" fill="#b0aa9f"/>')
    o.append(train_side(sx0 + 90, top - 108, 700, 150, doors_open=True))
    # the platform (south of the near track), its yellow safety line and tactile strip, at the line's own height
    o.append(f'<rect x="{sx0+30}" y="{plat_y-6}" width="{sx1-sx0-60}" height="76" fill="url(#conc)"/>')
    o.append(f'<rect x="{sx0+30}" y="{plat_y-6}" width="{sx1-sx0-60}" height="7" fill="#e3c34a"/><rect x="{sx0+30}" y="{plat_y+3}" width="{sx1-sx0-60}" height="9" fill="#d9c27a" opacity=".55"/>')
    for k in range(4):
        bx = sx0 + 120 + k * 200
        o.append(f'<rect x="{bx}" y="{plat_y+34}" width="96" height="14" rx="4" fill="#7a6a58"/><rect x="{bx+6}" y="{plat_y+48}" width="6" height="14" fill="#5a5048"/><rect x="{bx+84}" y="{plat_y+48}" width="6" height="14" fill="#5a5048"/>')
    o.append(person(sx0 + 330, plat_y + 60, '#8a7a62', back=True, scale=0.9)); o.append(person(sx0 + 540, plat_y + 62, '#5a6e86', back=True, scale=0.9))
    # the canopy: a roof of glass and steel over the platform and the tracks (the line's cover joins it at each end)
    can_top = roof_top + 10
    o.append(f'<rect x="{sx0}" y="{can_top}" width="{sx1-sx0}" height="36" fill="#9c988f"/><rect x="{sx0}" y="{can_top+36}" width="{sx1-sx0}" height="6" fill="rgba(0,0,0,.2)"/>')
    for k in range(int(sx0) + 40, int(sx1) - 40, 110):
        o.append(f'<rect x="{k}" y="{can_top+6}" width="80" height="24" rx="3" fill="rgba(205,225,238,.75)"/><rect x="{k}" y="{can_top+6}" width="80" height="6" fill="rgba(255,255,255,.5)"/>')
    # columns holding the canopy, at the platform's back edge
    for k in range(int(sx0) + 60, int(sx1) - 30, 220):
        o.append(f'<rect x="{k}" y="{can_top+40}" width="10" height="{plat_y+70-can_top-40}" fill="url(#steel)"/>')
    # the station's front: its upper floor (a band of stone with a glazed strip), then the hall with its doors
    o.append(f'<rect x="{sx0}" y="{face_top}" width="{sx1-sx0}" height="70" fill="url(#stoneDark)"/>')
    for k in range(int(sx0) + 20, int(sx1) - 20, 80):
        o.append(f'<rect x="{k}" y="{face_top+12}" width="64" height="30" fill="url(#win)" opacity=".85"/>')
    o.append(f'<rect x="{sx0}" y="{face_top+70}" width="{sx1-sx0}" height="8" fill="#b9b2a5"/>')
    hall_top = face_top + 78
    o.append(f'<rect x="{sx0}" y="{hall_top}" width="{sx1-sx0}" height="{900-hall_top}" fill="url(#stone)"/>')
    for k in range(int(sx0), int(sx1), 110):   # the stone's panel joints
        o.append(f'<rect x="{k}" y="{hall_top}" width="2" height="{900-hall_top}" fill="rgba(0,0,0,.08)"/>')
    for yy in range(int(hall_top) + 60, 900, 60):
        o.append(f'<rect x="{sx0}" y="{yy}" width="{sx1-sx0}" height="2" fill="rgba(0,0,0,.06)"/>')
    # brushed-steel fins
    for k in list(range(int(sx0) + 40, int(sx0) + 300, 52)) + list(range(int(sx1) - 300, int(sx1) - 30, 52)):
        o.append(f'<rect x="{k}" y="{hall_top+20}" width="12" height="{900-hall_top-40}" fill="url(#steel)" opacity=".9"/>')
    # the name, dark slate with white letters
    cx = (sx0 + sx1) / 2
    o.append(f'<rect x="{cx-230}" y="{hall_top+24}" width="460" height="56" rx="6" fill="#3c4148"/>')
    o.append(f'<circle cx="{cx-190}" cy="{hall_top+52}" r="20" fill="#e6e1d6"/><text x="{cx-190}" y="{hall_top+58}" text-anchor="middle" font-family="Arial" font-size="15" font-weight="700" fill="#3c4148">LRT</text>')
    o.append(f'<text x="{cx+20}" y="{hall_top+62}" text-anchor="middle" font-family="Arial" font-size="28" font-weight="700" fill="#f2efe8" letter-spacing="3">CENTRAL STATION</text>')
    # the glass doors (two openings: in and out), a canopy over them
    for dx, lab in ((cx - 170, 'IN'), (cx + 30, 'OUT')):
        o.append(f'<rect x="{dx}" y="{hall_top+110}" width="140" height="{900-hall_top-110}" fill="url(#win)"/>')
        o.append(f'<rect x="{dx}" y="{hall_top+110}" width="140" height="{900-hall_top-110}" fill="none" stroke="#7d838a" stroke-width="6"/>')
        o.append(f'<line x1="{dx+70}" y1="{hall_top+110}" x2="{dx+70}" y2="900" stroke="#7d838a" stroke-width="4"/>')
        o.append(f'<path d="M{dx+20},{900} L{dx+50},{hall_top+120}" stroke="rgba(255,255,255,.14)" stroke-width="18"/>')
        o.append(f'<rect x="{dx+45}" y="{hall_top+92}" width="50" height="16" rx="3" fill="#3c4148"/><text x="{dx+70}" y="{hall_top+105}" text-anchor="middle" font-family="Arial" font-size="12" font-weight="700" fill="#fff">{lab}</text>')
    o.append(f'<rect x="{cx-200}" y="{hall_top+96}" width="400" height="10" fill="url(#steel)"/>')
    # planters by the doors, people for scale
    for px in (sx0 + 40, sx1 - 120):
        o.append(f'<rect x="{px}" y="860" width="80" height="40" rx="4" fill="#a49c8f"/><ellipse cx="{px+40}" cy="856" rx="44" ry="18" fill="#5f7d4a"/><ellipse cx="{px+30}" cy="850" rx="20" ry="10" fill="#76955c"/>')
    o.append(person(cx - 100, 960, '#7d6a58')); o.append(person(cx + 120, 975, '#4f6a8a'))
    o.append(f'<rect x="0" y="0" width="{W}" height="54" fill="rgba(30,30,32,.72)"/><text x="24" y="36" font-family="Arial" font-size="24" font-weight="700" fill="#fff">The station building - the line runs into its upper floor; the platform is at the line\'s own height</text>')
    o.append('</svg>')
    return ''.join(o)

# ------------------------------------------------------------------ C: inside, two halves
def sheet_inside():
    T = 64
    cols, rows = 24, 12
    W, H = cols * T, rows * T + 140
    o = [f'<svg id="lrt_inside" xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">', DEFS]
    wall_h, oy = 120, 60
    fl_top = oy + wall_h
    o.append(f'<rect width="{W}" height="{H}" fill="#2c2824"/>')
    split = 12 * T                      # the gate line: left the hall, right the platform
    track_x = 20 * T                    # the railway along the right edge
    # floors
    o.append(f'<rect x="0" y="{fl_top}" width="{split}" height="{rows*T-wall_h}" fill="url(#polish)"/>')
    o.append(f'<rect x="{T*1}" y="{fl_top+T*0.5}" width="{T*5.5}" height="{rows*T-wall_h-T}" rx="10" fill="url(#weave)"/>')     # the rug, the first half
    o.append(f'<rect x="{T*1+10}" y="{fl_top+T*0.5+10}" width="{T*5.5-20}" height="{rows*T-wall_h-T-20}" rx="6" fill="none" stroke="rgba(120,100,80,.35)" stroke-width="3"/>')
    o.append(f'<rect x="{split}" y="{fl_top}" width="{track_x-split}" height="{rows*T-wall_h}" fill="url(#conc)"/>')
    # the railway: a trackbed below the platform's edge, the train standing in it (north to south)
    o.append(f'<rect x="{track_x}" y="{fl_top-30}" width="{W-track_x}" height="{rows*T-wall_h+30}" fill="#56524c"/>')
    for yy in range(int(fl_top), int(fl_top + rows * T - wall_h), 22):
        o.append(f'<rect x="{track_x+26}" y="{yy}" width="{W-track_x-52}" height="8" fill="#6d665c"/>')
    o.append(f'<rect x="{track_x+44}" y="{fl_top-30}" width="6" height="{rows*T-wall_h+30}" fill="#9aa0a6"/><rect x="{W-50}" y="{fl_top-30}" width="6" height="{rows*T-wall_h+30}" fill="#9aa0a6"/>')
    # the train from above: its roof, the doors along its platform side, open (light falls on the platform)
    tx, tw = track_x + 14, W - track_x - 28
    o.append(f'<rect x="{tx}" y="{fl_top-40}" width="{tw}" height="{rows*T-wall_h+40}" rx="18" fill="url(#trainRoof)" stroke="#8d9396" stroke-width="3"/>')
    o.append(f'<rect x="{tx+18}" y="{fl_top-40}" width="{tw-36}" height="{rows*T-wall_h+40}" fill="#c3c7c8"/>')
    for yy in range(int(fl_top) + 30, int(fl_top + rows * T - wall_h) - 40, 130):
        o.append(f'<rect x="{tx+30}" y="{yy}" width="{tw-60}" height="54" rx="6" fill="#a9aeb0"/>')   # roof units
    for k, yy in enumerate((fl_top + 90, fl_top + 330, fl_top + 570)):
        o.append(f'<rect x="{tx-8}" y="{yy}" width="12" height="80" fill="#3a3f43"/><rect x="{track_x-110}" y="{yy}" width="100" height="80" fill="rgba(255,236,190,.16)"/>')
    o.append(f'<rect x="{tx}" y="{fl_top+rows*T-wall_h-30}" width="{tw}" height="30" rx="10" fill="#6f7a6e"/>')     # its end, facing south
    o.append(f'<rect x="{tx+20}" y="{fl_top+rows*T-wall_h-26}" width="{tw-40}" height="14" rx="4" fill="url(#win)"/>')
    # the platform's edge: safety line and tactile strip
    o.append(f'<rect x="{track_x-12}" y="{fl_top}" width="12" height="{rows*T-wall_h}" fill="#e3c34a"/><rect x="{track_x-30}" y="{fl_top}" width="16" height="{rows*T-wall_h}" fill="#d9c27a" opacity=".55"/>')
    for yy in range(int(fl_top) + 6, int(fl_top + rows * T - wall_h), 12):
        o.append(f'<circle cx="{track_x-22}" cy="{yy}" r="2.2" fill="#b9a258"/>')
    o.append(f'<rect x="{split+3.2*T}" y="{fl_top+12}" width="{T*3.4}" height="26" rx="4" fill="#3c4148"/><text x="{split+4.9*T}" y="{fl_top+30}" text-anchor="middle" font-family="Arial" font-size="14" font-weight="700" fill="#fff">PLATFORM 1  &#8595; Bayfront  &#8593; West Gate</text>')
    # benches on the platform (back to back), lights
    for yy in (fl_top + 150, fl_top + 400):
        for bx in (split + 2 * T, split + 5 * T):
            o.append(f'<rect x="{bx}" y="{yy}" width="{T*1.6}" height="20" rx="5" fill="#8a7458"/><rect x="{bx}" y="{yy+20}" width="{T*1.6}" height="8" fill="#5e5043"/><rect x="{bx}" y="{yy+30}" width="{T*1.6}" height="20" rx="5" fill="#8a7458"/><rect x="{bx+8}" y="{yy+50}" width="6" height="10" fill="#4a4038"/><rect x="{bx+T*1.6-14}" y="{yy+50}" width="6" height="10" fill="#4a4038"/>')
    # the gate line: solid scanners (tall pedestals) with lanes between them
    lane = T * 1.1
    y = fl_top + 0.6 * T
    k = 0
    while y + 110 < fl_top + rows * T - wall_h - 0.3 * T:
        ph = 84
        o.append(f'<rect x="{split-22}" y="{y}" width="44" height="{ph}" rx="6" fill="#3a3f45"/>')        # its body (top)
        o.append(f'<rect x="{split-22}" y="{y}" width="44" height="18" rx="6" fill="#596068"/>')
        o.append(f'<rect x="{split-12}" y="{y+5}" width="24" height="8" rx="2" fill="#6ad08a"/>')            # the reader, lit green
        o.append(f'<rect x="{split-22}" y="{y+ph}" width="44" height="26" fill="#2b2f34"/>')                  # its front face, down to the floor
        o.append(f'<rect x="{split+22}" y="{y+20}" width="{lane-30}" height="8" rx="3" fill="rgba(200,215,225,.6)"/>' if k % 2 == 0 else '')   # glass paddles
        y += ph + 26 + lane
        k += 1
    o.append(f'<rect x="{split-3.6*T}" y="{fl_top+12}" width="{T*3.2}" height="26" rx="4" fill="#3c4148"/><text x="{split-2.0*T}" y="{fl_top+30}" text-anchor="middle" font-family="Arial" font-size="14" font-weight="700" fill="#fff">TICKET GATES - walk between</text>')
    # the waiting area: seats, plants, the departures board
    for yy in (fl_top + 2.2 * T, fl_top + 4.6 * T):
        for bx in (7 * T, 9 * T):
            o.append(f'<rect x="{bx}" y="{yy}" width="{T*1.5}" height="22" rx="8" fill="#8d8478"/><rect x="{bx}" y="{yy+22}" width="{T*1.5}" height="10" fill="#6d665c"/>')
    for (px, py) in ((T * 0.3, fl_top + 0.3 * T), (T * 10.8, fl_top + 0.4 * T), (T * 0.3, fl_top + rows * T - wall_h - 1.3 * T), (T * 6.6, fl_top + rows * T - wall_h - 1.3 * T)):
        o.append(f'<rect x="{px}" y="{py+34}" width="44" height="36" rx="6" fill="#a39b8e"/><ellipse cx="{px+22}" cy="{py+28}" rx="34" ry="26" fill="#5c7a48"/><ellipse cx="{px+14}" cy="{py+18}" rx="16" ry="12" fill="#77955e"/>')
    # the upper wall: kept low and see-through (frosted glass over a stone base), the way in and out set in it
    o.append(f'<rect x="0" y="{oy}" width="{W}" height="{wall_h}" fill="rgba(214,206,193,.45)"/>')
    o.append(f'<rect x="0" y="{oy+wall_h-28}" width="{W}" height="28" fill="#b3aa9b"/>')
    for k2 in range(0, W, 96):
        o.append(f'<rect x="{k2}" y="{oy}" width="4" height="{wall_h-28}" fill="rgba(140,146,152,.7)"/>')
    for (dx, lab) in ((2 * T, 'ENTRANCE'), (4.4 * T, 'EXIT')):
        o.append(f'<rect x="{dx}" y="{oy+18}" width="{T*1.6}" height="{wall_h-18}" fill="#2c2824"/><rect x="{dx}" y="{oy+18}" width="{T*1.6}" height="{wall_h-18}" fill="none" stroke="#7d838a" stroke-width="5"/>')
        o.append(f'<rect x="{dx+8}" y="{oy}" width="{T*1.6-16}" height="18" rx="3" fill="#3c4148"/><text x="{dx+T*0.8}" y="{oy+14}" text-anchor="middle" font-family="Arial" font-size="12" font-weight="700" fill="#fff">{lab}</text>')
        o.append(f'<path d="M{dx+T*0.8},{fl_top+14} l-10,-14 h20 z" fill="#e3c34a"/>' if lab == 'EXIT' else f'<path d="M{dx+T*0.8},{fl_top+2} l-10,14 h20 z" fill="#6ad08a"/>')
    # departure screens on the wall
    for dx in (7 * T, 13.5 * T):
        o.append(f'<rect x="{dx}" y="{oy+14}" width="{T*3}" height="64" rx="4" fill="url(#screen)" stroke="#5a5e64" stroke-width="3"/>')
        o.append(f'<text x="{dx+12}" y="{oy+36}" font-family="Arial" font-size="13" font-weight="700" fill="#e9c75a">DEPARTURES</text>')
        o.append(f'<text x="{dx+12}" y="{oy+54}" font-family="Arial" font-size="12" fill="#e6e6e6">Bayfront</text><text x="{dx+T*3-14}" y="{oy+54}" text-anchor="end" font-family="Arial" font-size="12" fill="#7ad08f">Due</text>')
        o.append(f'<text x="{dx+12}" y="{oy+70}" font-family="Arial" font-size="12" fill="#e6e6e6">West Gate</text><text x="{dx+T*3-14}" y="{oy+70}" text-anchor="end" font-family="Arial" font-size="12" fill="#7ad08f">2 min</text>')
    # ceiling lights, warm on the hall side, cooler on the platform
    for lx in range(int(T), W - 4 * T, int(2 * T)):
        for ly in (fl_top + 2 * T, fl_top + 6 * T):
            col = 'rgba(255,240,210,.10)' if lx < split else 'rgba(230,238,246,.08)'
            if lx < track_x - 20: o.append(f'<circle cx="{lx}" cy="{ly}" r="54" fill="{col}"/><circle cx="{lx}" cy="{ly}" r="6" fill="rgba(255,250,235,.55)"/>')
    # people: waiting, walking through the gates, boarding
    o.append(person(3.2 * T, fl_top + 2.6 * T, '#7d6a58')); o.append(person(8 * T, fl_top + 3.0 * T, '#5a6e86', scale=0.95))
    o.append(person(split + 0.55 * T, fl_top + 4.9 * T, '#8a6a7a')); o.append(person(split + 3 * T, fl_top + 2.0 * T, '#6a7a5a', back=True))
    o.append(person(track_x - 0.7 * T, fl_top + 1.9 * T, '#9a7a5a', back=True)); o.append(person(track_x - 1.2 * T, fl_top + 5.6 * T, '#4f6a8a'))
    # labels for the two halves
    o.append(f'<rect x="0" y="0" width="{W}" height="{oy}" fill="rgba(30,30,32,.92)"/>')
    o.append(f'<text x="24" y="38" font-family="Arial" font-size="22" font-weight="700" fill="#fff">Inside - left: the cool hall (way in and out, gates, waiting); right: the platform, the train standing along the right edge</text>')
    o.append(f'<text x="{T*0.3}" y="{H-50}" font-family="Arial" font-size="18" font-weight="700" fill="#e6dfd2">THE HALL (air-conditioned): rug, seats, plants, screens</text>')
    o.append(f'<text x="{split+T*0.3}" y="{H-50}" font-family="Arial" font-size="18" font-weight="700" fill="#e6dfd2">THE PLATFORM: concrete, benches, safety line</text>')
    o.append(f'<text x="{track_x+10}" y="{H-50}" font-family="Arial" font-size="18" font-weight="700" fill="#e6dfd2">THE TRAIN (north to south)</text>')
    o.append('</svg>')
    return ''.join(o)

if __name__ == '__main__':
    out = sys.argv[1]
    html = '<!doctype html><html><body style="margin:0;background:#222">' + sheet_cover('a') + sheet_cover('b') + sheet_station() + sheet_inside() + '</body></html>'
    open(out, 'w', encoding='utf-8').write(html)
    print('ok')
