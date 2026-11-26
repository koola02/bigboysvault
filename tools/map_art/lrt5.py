"""Release 44 design sheets, second round (the owner, 27 Nov 2026: "The cover is too big and dont add the railway, like
where the 2nd train is running through, remove that / ... People waiting inside should not be visible. It should only
look like a literal solid modern building ... Both portion of inside of the train stations still looks empty and
unnatural ... The train cars need to be more realistic looking. Add shades and more details ... The tiles inside the
station are way big. Decrease so that the spaces would appear bigger").
One track, one train; a low cover; a solid station; a fuller inside with small floor tiles; a detailed train.
Run: python tools/map_art/lrt5.py <out.html>   then   node tools/map_art/shot_svgs.mjs <out.html> <out dir>
"""
import sys
sys.path.insert(0, __file__.rsplit('\\', 1)[0].rsplit('/', 1)[0])
from lrt4 import person, pier, street

DEFS = '''<defs>
<linearGradient id="conTop" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c9c4bb"/><stop offset="1" stop-color="#b6b0a6"/></linearGradient>
<linearGradient id="conFace" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#aaa49a"/><stop offset=".7" stop-color="#8f897f"/><stop offset="1" stop-color="#77716a"/></linearGradient>
<linearGradient id="pier" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#9c968c"/><stop offset=".35" stop-color="#cfc9bf"/><stop offset="1" stop-color="#8a847a"/></linearGradient>
<linearGradient id="body" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbfbfa"/><stop offset=".18" stop-color="#eef0ef"/><stop offset=".62" stop-color="#dfe2e1"/><stop offset=".86" stop-color="#bfc4c3"/><stop offset="1" stop-color="#9ea4a4"/></linearGradient>
<linearGradient id="roof" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9da3a6"/><stop offset=".5" stop-color="#c7cbcd"/><stop offset="1" stop-color="#e2e5e6"/></linearGradient>
<linearGradient id="roofUnit" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d4d8da"/><stop offset="1" stop-color="#9aa0a3"/></linearGradient>
<linearGradient id="glass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6d8796"/><stop offset=".35" stop-color="#3b5160"/><stop offset="1" stop-color="#1e2b34"/></linearGradient>
<linearGradient id="glassTint" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stop-color="#8ea7b6"/><stop offset=".45" stop-color="#4f6675"/><stop offset="1" stop-color="#34454f"/></linearGradient>
<linearGradient id="skirt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5c6366"/><stop offset="1" stop-color="#3a3f42"/></linearGradient>
<linearGradient id="door" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#d8dcdb"/><stop offset=".5" stop-color="#eef0ef"/><stop offset="1" stop-color="#c9cecd"/></linearGradient>
<linearGradient id="cover" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="rgba(236,245,251,.5)"/><stop offset=".3" stop-color="rgba(205,226,240,.2)"/><stop offset="1" stop-color="rgba(178,208,228,.12)"/></linearGradient>
<linearGradient id="sheen" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="rgba(255,255,255,0)"/><stop offset=".45" stop-color="rgba(255,255,255,.4)"/><stop offset=".56" stop-color="rgba(255,255,255,.05)"/><stop offset="1" stop-color="rgba(255,255,255,0)"/></linearGradient>
<linearGradient id="steel" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7d838a"/><stop offset=".5" stop-color="#c8cdd2"/><stop offset="1" stop-color="#6f757c"/></linearGradient>
<linearGradient id="steelV" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c8cdd2"/><stop offset="1" stop-color="#7d838a"/></linearGradient>
<linearGradient id="stone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dcd4c6"/><stop offset="1" stop-color="#c4bba9"/></linearGradient>
<linearGradient id="stoneDark" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a0988c"/><stop offset="1" stop-color="#868076"/></linearGradient>
<linearGradient id="roofTop" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bcb8b0"/><stop offset="1" stop-color="#aaa69d"/></linearGradient>
<linearGradient id="reflect" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a9bccb"/><stop offset=".35" stop-color="#6e8594"/><stop offset=".6" stop-color="#8aa0af"/><stop offset="1" stop-color="#4c606d"/></linearGradient>
<linearGradient id="screen" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c2630"/><stop offset="1" stop-color="#111820"/></linearGradient>
<linearGradient id="wood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a08466"/><stop offset="1" stop-color="#7c6650"/></linearGradient>
<linearGradient id="kiosk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6b5a4a"/><stop offset="1" stop-color="#4e4136"/></linearGradient>
<radialGradient id="pot" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#7e9d62"/><stop offset="1" stop-color="#4b6a3b"/></radialGradient>
<radialGradient id="lamp" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="rgba(255,246,225,.22)"/><stop offset="1" stop-color="rgba(255,246,225,0)"/></radialGradient>
<pattern id="pave" width="64" height="32" patternUnits="userSpaceOnUse"><rect width="64" height="32" fill="#cfcac1"/><path d="M0 0H64M0 16H64M16 0V16M48 16V32" stroke="#bdb7ad" stroke-width="1.5"/></pattern>
<pattern id="tiles" width="32" height="32" patternUnits="userSpaceOnUse"><rect width="32" height="32" fill="#e4dfd6"/><rect x="0" y="0" width="16" height="16" fill="#e8e4dc"/><rect x="16" y="16" width="16" height="16" fill="#e8e4dc"/><path d="M0 0H32M0 0V32M0 16H32M16 0V32" stroke="#d2ccc1" stroke-width="1"/></pattern>
<pattern id="conc" width="48" height="48" patternUnits="userSpaceOnUse"><rect width="48" height="48" fill="#b1aea8"/><path d="M0 0H48M0 0V48" stroke="#9e9b94" stroke-width="1"/><circle cx="12" cy="17" r=".9" fill="#97948d"/><circle cx="35" cy="8" r=".8" fill="#97948d"/><circle cx="28" cy="36" r="1" fill="#a3a09a"/></pattern>
<pattern id="weave" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#c7bba9"/><path d="M0 4H8M4 0V8" stroke="rgba(255,255,255,.08)" stroke-width="1.5"/></pattern>
<pattern id="cladding" width="96" height="40" patternUnits="userSpaceOnUse"><rect width="96" height="40" fill="url(#stone)"/><path d="M0 0H96M0 0V40" stroke="rgba(0,0,0,.08)" stroke-width="2"/></pattern>
<pattern id="cladDark" width="64" height="30" patternUnits="userSpaceOnUse"><rect width="64" height="30" fill="url(#stoneDark)"/><path d="M0 0H64M0 0V30" stroke="rgba(0,0,0,.1)" stroke-width="2"/></pattern>
</defs>'''

# ------------------------------------------------------------------ the train, seen from the side (detailed)
def car(x, y, w, h, front=None, doors_open=False, number='101'):
    """One car: (x, y) the roof's top left; the body h tall below a 20-pixel roof. front: 'left'/'right' for a cab end."""
    o = []
    rt = 20
    # roof with its curve and its equipment
    o.append(f'<path d="M{x+14},{y+rt} Q{x+14},{y} {x+40},{y} L{x+w-40},{y} Q{x+w-14},{y} {x+w-14},{y+rt} Z" fill="url(#roof)"/>')
    for ux in (x + w * 0.22, x + w * 0.62):
        o.append(f'<rect x="{ux}" y="{y-8}" width="{w*0.16}" height="14" rx="3" fill="url(#roofUnit)" stroke="#7f8689" stroke-width="1"/>'
                 f'<rect x="{ux+6}" y="{y-5}" width="{w*0.16-12}" height="3" fill="rgba(0,0,0,.18)"/>')
    # body: cylindrical shading, a darker skirt
    bx, bw = x, w
    by, bh = y + rt - 4, h
    if front == 'left':
        o.append(f'<path d="M{bx+60},{by} L{bx+bw-6},{by} Q{bx+bw},{by} {bx+bw},{by+8} L{bx+bw},{by+bh} L{bx+22},{by+bh} Q{bx+4},{by+bh} {bx+4},{by+bh-20} L{bx+10},{by+48} Q{bx+20},{by} {bx+60},{by} Z" fill="url(#body)" stroke="#8b9193" stroke-width="2"/>')
    elif front == 'right':
        o.append(f'<path d="M{bx+bw-60},{by} L{bx+6},{by} Q{bx},{by} {bx},{by+8} L{bx},{by+bh} L{bx+bw-22},{by+bh} Q{bx+bw-4},{by+bh} {bx+bw-4},{by+bh-20} L{bx+bw-10},{by+48} Q{bx+bw-20},{by} {bx+bw-60},{by} Z" fill="url(#body)" stroke="#8b9193" stroke-width="2"/>')
    else:
        o.append(f'<rect x="{bx}" y="{by}" width="{bw}" height="{bh}" rx="6" fill="url(#body)" stroke="#8b9193" stroke-width="2"/>')
    o.append(f'<rect x="{bx+(30 if front=="left" else 2)}" y="{by+bh-22}" width="{bw-(32 if front else 4)}" height="20" fill="url(#skirt)"/>')
    # livery: a muted green band with a brass pinstripe, below the windows
    ly = by + bh * 0.62
    o.append(f'<rect x="{bx+(26 if front=="left" else 2)}" y="{ly}" width="{bw-(28 if front else 4)}" height="9" fill="#5f6f5e"/><rect x="{bx+(26 if front=="left" else 2)}" y="{ly+11}" width="{bw-(28 if front else 4)}" height="2.5" fill="#b39a63"/>')
    # windows: a row of framed panes with seat backs and the ceiling's light inside, and the sky's reflection
    wy, wh = by + 12, bh * 0.38
    x0w, x1w = bx + (90 if front == 'left' else 20), bx + bw - (90 if front == 'right' else 20)
    doors = [x0w + (x1w - x0w) * f for f in (0.22, 0.78)]
    xs = []
    cur = x0w
    for d in doors:
        xs.append((cur, d - 34)); cur = d + 34
    xs.append((cur, x1w))
    for a, b in xs:
        n = max(1, round((b - a) / 70))
        pw = (b - a - (n - 1) * 8) / n
        for i in range(n):
            px = a + i * (pw + 8)
            o.append(f'<rect x="{px}" y="{wy}" width="{pw}" height="{wh}" rx="7" fill="#2a3134"/>')
            o.append(f'<rect x="{px+3}" y="{wy+3}" width="{pw-6}" height="{wh-6}" rx="5" fill="url(#glass)"/>')
            o.append(f'<rect x="{px+3}" y="{wy+4}" width="{pw-6}" height="3" fill="rgba(255,240,205,.35)"/>')                      # the ceiling light
            for sx in (px + pw * 0.2, px + pw * 0.62):
                o.append(f'<rect x="{sx}" y="{wy+wh*0.55}" width="{pw*0.2}" height="{wh*0.4}" rx="3" fill="#3f566a" opacity=".8"/>')   # seat backs
            o.append(f'<path d="M{px+pw*0.15},{wy+wh-3} L{px+pw*0.55},{wy+3}" stroke="rgba(255,255,255,.17)" stroke-width="{pw*0.18}"/>')
    # doors: a double sliding door, recessed, with its windows, rubber edges and lit indicators
    for d in doors:
        dx, dw, dy, dh = d - 30, 60, by + 6, bh - 26
        if doors_open:
            o.append(f'<rect x="{dx}" y="{dy}" width="{dw}" height="{dh}" fill="#2e3336"/><rect x="{dx+4}" y="{dy+4}" width="{dw-8}" height="{dh-6}" fill="#4b5357"/><rect x="{dx+4}" y="{dy+dh-10}" width="{dw-8}" height="8" fill="rgba(255,236,190,.4)"/>')
            o.append(f'<rect x="{dx-16}" y="{dy}" width="14" height="{dh}" fill="url(#door)" stroke="#8b9193"/><rect x="{dx+dw+2}" y="{dy}" width="14" height="{dh}" fill="url(#door)" stroke="#8b9193"/>')
        else:
            o.append(f'<rect x="{dx-2}" y="{dy-2}" width="{dw+4}" height="{dh+4}" rx="4" fill="#9aa0a1"/>')
            o.append(f'<rect x="{dx}" y="{dy}" width="{dw/2-1}" height="{dh}" rx="3" fill="url(#door)"/><rect x="{dx+dw/2+1}" y="{dy}" width="{dw/2-1}" height="{dh}" rx="3" fill="url(#door)"/>')
            o.append(f'<line x1="{dx+dw/2}" y1="{dy}" x2="{dx+dw/2}" y2="{dy+dh}" stroke="#2a2f31" stroke-width="2"/>')
            for k in (0, 1):
                o.append(f'<rect x="{dx+5+k*(dw/2)}" y="{dy+8}" width="{dw/2-11}" height="{dh*0.42}" rx="4" fill="url(#glass)"/>')
        o.append(f'<rect x="{dx+dw/2-6}" y="{dy-9}" width="12" height="5" rx="2" fill="{"#f2b84b" if doors_open else "#6b7174"}"/>')   # the door light
        o.append(f'<rect x="{dx-4}" y="{dy+dh+2}" width="{dw+8}" height="4" fill="#80868a"/>')                                        # the step
    # panel seams
    for k in range(int(bx) + 80, int(bx + bw) - 40, 120):
        if all(abs(k - d) > 40 for d in doors):
            o.append(f'<line x1="{k}" y1="{by+4}" x2="{k}" y2="{by+bh-24}" stroke="rgba(0,0,0,.08)" stroke-width="1.5"/>')
    # the cab: its sloped windscreen, headlights, the destination display
    if front:
        cx = bx + (8 if front == 'left' else bw - 70)
        o.append(f'<path d="M{cx+ (14 if front=="left" else 48)},{by+10} L{cx+(56 if front=="left" else 6)},{by+10} L{cx+(56 if front=="left" else 6)},{by+bh*0.48} L{cx+(6 if front=="left" else 56)},{by+bh*0.48} Z" fill="url(#glass)" stroke="#2a3134" stroke-width="3"/>')
        o.append(f'<path d="M{cx+20},{by+bh*0.45} L{cx+40},{by+14}" stroke="rgba(255,255,255,.22)" stroke-width="8"/>')
        o.append(f'<rect x="{cx+14}" y="{by-2}" width="40" height="9" rx="2" fill="#151a1d"/><text x="{cx+34}" y="{by+5}" text-anchor="middle" font-family="Arial" font-size="7" font-weight="700" fill="#f2b84b">BAYFRONT</text>')
        for hy in (by + bh * 0.66,):
            o.append(f'<ellipse cx="{cx+(14 if front=="left" else 50)}" cy="{hy}" rx="6" ry="4" fill="#fff6d8"/><ellipse cx="{cx+(14 if front=="left" else 50)}" cy="{hy}" rx="10" ry="7" fill="rgba(255,246,216,.25)"/>')
    # name and number, small
    o.append(f'<text x="{bx+bw*0.5}" y="{ly-6}" text-anchor="middle" font-family="Arial" font-size="9" font-weight="700" fill="#6a7270" letter-spacing="1">VOLTARIS LRT   {number}</text>')
    # a soft top light and a shade along the bottom (the body's curve)
    o.append(f'<rect x="{bx+(40 if front=="left" else 4)}" y="{by+2}" width="{bw-(80 if front else 8)}" height="3" fill="rgba(255,255,255,.7)"/>')
    return ''.join(o)

def pantograph(x, y):
    return (f'<path d="M{x-22},{y} L{x},{y-22} L{x+22},{y} M{x-14},{y-30} L{x+14},{y-30} M{x},{y-22} L{x},{y-30}" stroke="#3c4246" stroke-width="2.5" fill="none"/>'
            f'<rect x="{x-12}" y="{y-2}" width="24" height="5" fill="#5a6064"/>')

def train(x, y, carw=400, h=128, doors_open=False):
    """Two cars coupled, cab at each end; y the roof's top."""
    o = [car(x, y, carw, h, front='left', doors_open=doors_open, number='104'),
         f'<rect x="{x+carw-2}" y="{y+30}" width="16" height="{h-40}" fill="#2c3134"/>' + ''.join(f'<rect x="{x+carw}" y="{yy}" width="12" height="2" fill="#4a5155"/>' for yy in range(int(y + 34), int(y + h - 14), 6)),
         car(x + carw + 12, y, carw, h, front='right', doors_open=doors_open, number='105'),
         pantograph(x + carw * 0.5, y - 6), pantograph(x + carw + 12 + carw * 0.5, y - 6)]
    return ''.join(o)

# ------------------------------------------------------------------ A: the cover, one track, low
def guideway1(x0, x1, top, depth=46, face=30, joints=192):
    """One track: its top (the train stands on it), then its face (drawn over the train's wheels)."""
    a = (f'<rect x="{x0}" y="{top}" width="{x1-x0}" height="{depth}" fill="url(#conTop)"/>'
         f'<rect x="{x0}" y="{top-2}" width="{x1-x0}" height="4" fill="#d3cec5"/>')
    b = (f'<rect x="{x0}" y="{top+depth-8}" width="{x1-x0}" height="10" fill="#d6d1c8"/><rect x="{x0}" y="{top+depth-8}" width="{x1-x0}" height="2" fill="#e6e2da"/>'
         f'<rect x="{x0}" y="{top+depth+2}" width="{x1-x0}" height="{face}" fill="url(#conFace)"/>'
         f'<rect x="{x0}" y="{top+depth+face+2}" width="{x1-x0}" height="4" fill="rgba(0,0,0,.25)"/>'
         + ''.join(f'<rect x="{jx}" y="{top+depth+2}" width="2" height="{face}" fill="rgba(0,0,0,.18)"/>' for jx in range(int(x0) + joints // 2, int(x1), joints)))
    return a, b

def sheet_cover(option):
    W, H = 1600, 620
    top, depth = 330, 46
    o = [f'<svg id="lrt5_cover_{option}" xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">', DEFS]
    o.append(street(W, H, 470, 120))
    o.append(f'<rect x="0" y="{top+depth+40}" width="{W}" height="40" fill="rgba(30,30,30,.10)"/>')
    for px in (300, 1100):
        o.append(pier(px, top + depth + 30, 520))
    a, b = guideway1(0, W, top, depth)
    o.append(a)
    o.append(train(330, top + depth - 6 - 128 - 20, carw=420, h=128))
    o.append(b)
    crest = top - 150            # just over the train's roof: a low cover
    base = top + depth - 8
    if option == 'a':
        o.append(f'<rect x="0" y="{crest}" width="{W}" height="{base-crest}" fill="url(#cover)"/>')
        o.append(f'<rect x="0" y="{crest}" width="{W}" height="32" fill="url(#sheen)"/>')
        for i in range(0, W + 96, 96):
            o.append(f'<path d="M{i},{base} C{i},{crest+50} {i+8},{crest} {i+20},{crest}" stroke="#8b9198" stroke-width="4" fill="none"/><path d="M{i+1},{base} C{i+1},{crest+50} {i+9},{crest} {i+21},{crest}" stroke="rgba(255,255,255,.55)" stroke-width="1.2" fill="none"/>')
        for yy in (crest, crest + 45, base - 26):
            o.append(f'<rect x="0" y="{yy}" width="{W}" height="3" fill="#9aa0a6"/><rect x="0" y="{yy}" width="{W}" height="1" fill="rgba(255,255,255,.7)"/>')
        for k in range(7):
            sx = 100 + k * 240
            o.append(f'<path d="M{sx},{base-8} L{sx+70},{crest+6}" stroke="rgba(255,255,255,.14)" stroke-width="20"/>')
        o.append(f'<rect x="0" y="{base-8}" width="{W}" height="9" fill="url(#steel)"/><rect x="0" y="{crest-6}" width="{W}" height="7" fill="url(#steel)"/>')
        title, note = 'Option 1 - a low arched glass cover, one track', 'Clear glass on slim steel ribs, just clearing the train; one track, one train. The line and the train stay solid.'
    else:
        o.append(f'<rect x="0" y="{crest}" width="{W}" height="{base-crest}" fill="url(#cover)"/>')
        o.append(f'<rect x="0" y="{crest}" width="{W}" height="26" fill="rgba(235,245,252,.45)"/><rect x="0" y="{crest+20}" width="{W}" height="30" fill="url(#sheen)"/>')
        for i in range(0, W + 1, 192):
            o.append(f'<rect x="{i-4}" y="{crest}" width="8" height="{base-crest}" fill="url(#steel)"/>')
        for yy in (crest, crest + 24, base - 10):
            o.append(f'<rect x="0" y="{yy}" width="{W}" height="5" fill="#9aa0a6"/><rect x="0" y="{yy}" width="{W}" height="1.2" fill="rgba(255,255,255,.75)"/>')
        for k in range(8):
            sx = 40 + k * 210
            o.append(f'<path d="M{sx},{base-12} L{sx+60},{crest+28}" stroke="rgba(255,255,255,.13)" stroke-width="18"/>')
        title, note = 'Option 2 - a low flat glass cover, one track', 'Clear glass sides and roof on slim brushed-steel posts, just clearing the train; one track, one train.'
    o.append(person(560, 450, '#7a6a5a', back=True)); o.append(person(1350, 600, '#4f6a8a'))
    o.append(f'<rect x="0" y="0" width="{W}" height="50" fill="rgba(30,30,32,.75)"/><text x="24" y="33" font-family="Arial" font-size="23" font-weight="700" fill="#fff">{title}</text>')
    o.append(f'<rect x="0" y="{H-34}" width="{W}" height="34" fill="rgba(255,255,255,.7)"/><text x="24" y="{H-11}" font-family="Arial" font-size="17" fill="#2a2a2a">{note}</text>')
    o.append('</svg>')
    return ''.join(o)

# ------------------------------------------------------------------ the train on its own, larger, to judge its detail
def sheet_train():
    W, H = 1600, 380
    o = [f'<svg id="lrt5_train" xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">', DEFS]
    o.append(f'<rect width="{W}" height="{H}" fill="#d9d5cd"/>')
    a, b = guideway1(0, W, 250, 46)
    o.append(a); o.append(train(160, 250 + 46 - 6 - 128 * 1.0 - 20, carw=620, h=128, doors_open=False)); o.append(b)
    o.append(person(90, 290, '#7a6a5a'))
    o.append(f'<rect x="0" y="0" width="{W}" height="46" fill="rgba(30,30,32,.75)"/><text x="24" y="31" font-family="Arial" font-size="22" font-weight="700" fill="#fff">The train - two cars: shaded body, framed windows with seats inside, sliding doors with lights, cabs, roof units, pantographs</text>')
    o.append('</svg>')
    return ''.join(o)

# ------------------------------------------------------------------ B: the station, a solid building the line runs into
def sheet_station():
    W, H = 1600, 1000
    top, depth = 300, 46
    o = [f'<svg id="lrt5_station" xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">', DEFS]
    o.append(street(W, H, 880, 120))
    sx0, sx1 = 380, 1220
    a, b = guideway1(0, W, top, depth)
    o.append(a)
    o.append(train(-520, top + depth - 6 - 128 - 20, carw=420, h=128))   # a train leaving, half into the building
    o.append(b)
    for px in (190, 1410):
        o.append(pier(px, top + depth + 30, 600))
    # the building: its roof from above (parapet, roof units), its two floors of solid front
    roof_y, face_y = 150, 420
    o.append(f'<rect x="{sx0}" y="{roof_y}" width="{sx1-sx0}" height="{face_y-roof_y}" fill="url(#roofTop)"/>')
    o.append(f'<rect x="{sx0}" y="{roof_y}" width="{sx1-sx0}" height="12" fill="#cfcac0"/><rect x="{sx0}" y="{face_y-12}" width="{sx1-sx0}" height="12" fill="#cfcac0"/>')
    for ux, uy, uw, uh in ((sx0 + 80, roof_y + 50, 150, 70), (sx0 + 300, roof_y + 70, 90, 50), (sx1 - 260, roof_y + 46, 180, 80)):
        o.append(f'<rect x="{ux}" y="{uy}" width="{uw}" height="{uh}" rx="4" fill="url(#roofUnit)" stroke="#8a9093"/><rect x="{ux+8}" y="{uy+8}" width="{uw-16}" height="{uh*0.4}" rx="3" fill="rgba(0,0,0,.12)"/>')
    o.append(f'<rect x="{sx0+440}" y="{roof_y+60}" width="230" height="110" fill="#a49f95"/><rect x="{sx0+450}" y="{roof_y+70}" width="210" height="90" fill="url(#reflect)" opacity=".75"/>')   # a skylight (reflective, not see-through)
    # where the line meets the building: a portal frame on each side
    for px in (sx0 - 14, sx1 - 4):
        o.append(f'<rect x="{px}" y="{top-190}" width="18" height="{depth+200}" fill="url(#steelV)"/><rect x="{px}" y="{top-190}" width="18" height="6" fill="#e2e5e8"/>')
    # the front: upper floor (the platform level, solid with a band of reflective glass)
    o.append(f'<rect x="{sx0}" y="{face_y}" width="{sx1-sx0}" height="160" fill="url(#cladDark)"/>')
    o.append(f'<rect x="{sx0+30}" y="{face_y+40}" width="{sx1-sx0-60}" height="70" fill="url(#reflect)"/>')
    for k in range(int(sx0) + 30, int(sx1) - 29, 78):
        o.append(f'<rect x="{k}" y="{face_y+40}" width="5" height="70" fill="#6f757c"/>')
    o.append(f'<path d="M{sx0+60},{face_y+110} L{sx0+180},{face_y+40}" stroke="rgba(255,255,255,.18)" stroke-width="30"/><path d="M{sx0+520},{face_y+110} L{sx0+620},{face_y+40}" stroke="rgba(255,255,255,.12)" stroke-width="22"/>')
    o.append(f'<rect x="{sx0}" y="{face_y+150}" width="{sx1-sx0}" height="12" fill="#bdb5a6"/>')
    # ground floor: warm stone, steel fins, the name, two doors (reflective glass)
    g_y = face_y + 162
    o.append(f'<rect x="{sx0}" y="{g_y}" width="{sx1-sx0}" height="{880-g_y}" fill="url(#cladding)"/>')
    for k in list(range(int(sx0) + 30, int(sx0) + 230, 46)) + list(range(int(sx1) - 230, int(sx1) - 20, 46)):
        o.append(f'<rect x="{k}" y="{g_y+18}" width="10" height="{880-g_y-36}" fill="url(#steel)"/>')
    cx = (sx0 + sx1) / 2
    o.append(f'<rect x="{cx-240}" y="{g_y+16}" width="480" height="52" rx="5" fill="#3c4148"/><circle cx="{cx-202}" cy="{g_y+42}" r="18" fill="#e6e1d6"/><text x="{cx-202}" y="{g_y+47}" text-anchor="middle" font-family="Arial" font-size="13" font-weight="700" fill="#3c4148">LRT</text>')
    o.append(f'<text x="{cx+18}" y="{g_y+51}" text-anchor="middle" font-family="Arial" font-size="27" font-weight="700" fill="#f2efe8" letter-spacing="3">CENTRAL STATION</text>')
    o.append(f'<rect x="{cx-210}" y="{g_y+84}" width="420" height="12" fill="url(#steel)"/><rect x="{cx-210}" y="{g_y+96}" width="420" height="6" fill="rgba(0,0,0,.18)"/>')
    for dx, lab in ((cx - 180, 'IN'), (cx + 40, 'OUT')):
        o.append(f'<rect x="{dx}" y="{g_y+110}" width="140" height="{880-g_y-110}" fill="url(#reflect)"/>')
        o.append(f'<rect x="{dx}" y="{g_y+110}" width="140" height="{880-g_y-110}" fill="none" stroke="#6f757c" stroke-width="6"/><line x1="{dx+70}" y1="{g_y+110}" x2="{dx+70}" y2="880" stroke="#6f757c" stroke-width="4"/>')
        o.append(f'<path d="M{dx+12},{880} L{dx+56},{g_y+116}" stroke="rgba(255,255,255,.2)" stroke-width="16"/><path d="M{dx+80},{880} L{dx+118},{g_y+116}" stroke="rgba(255,255,255,.1)" stroke-width="10"/>')
        o.append(f'<rect x="{dx+45}" y="{g_y+98}" width="50" height="14" rx="3" fill="#3c4148"/><text x="{dx+70}" y="{g_y+109}" text-anchor="middle" font-family="Arial" font-size="11" font-weight="700" fill="#fff">{lab}</text>')
    for px in (sx0 + 230, sx1 - 330):
        o.append(f'<rect x="{px}" y="840" width="90" height="40" rx="4" fill="#a49c8f"/><ellipse cx="{px+45}" cy="836" rx="48" ry="20" fill="url(#pot)"/>')
    o.append(person(cx - 120, 960, '#7d6a58')); o.append(person(cx + 140, 975, '#4f6a8a')); o.append(person(sx0 - 80, 940, '#8a7a62', back=True))
    o.append(f'<rect x="0" y="0" width="{W}" height="50" fill="rgba(30,30,32,.75)"/><text x="24" y="33" font-family="Arial" font-size="23" font-weight="700" fill="#fff">The station - a solid building; the line runs in through its sides at the upper floor (the platform is inside, unseen)</text>')
    o.append('</svg>')
    return ''.join(o)

# ------------------------------------------------------------------ C: inside, fuller, small tiles
def seat_row(x, y, n, col='#8d8478', sitting=()):
    o = [f'<rect x="{x-6}" y="{y+24}" width="{n*38+12}" height="8" rx="3" fill="#6f757c"/>']
    for i in range(n):
        o.append(f'<rect x="{x+i*38}" y="{y}" width="34" height="26" rx="7" fill="{col}"/><rect x="{x+i*38}" y="{y}" width="34" height="8" rx="4" fill="rgba(255,255,255,.12)"/>')
    for i, (shirt, hair) in sitting:
        px = x + i * 38 + 17
        o.append(f'<rect x="{px-12}" y="{y-26}" width="24" height="28" rx="8" fill="{shirt}"/><circle cx="{px}" cy="{y-34}" r="10" fill="#e8c3a0"/><path d="M{px-10},{y-35} a10,10 0 0 1 20,0 q-10,-8 -20,0z" fill="{hair}"/><rect x="{px-9}" y="{y+2}" width="18" height="10" rx="3" fill="#2e3440"/>')
    return ''.join(o)

def plant(x, y, big=1.0):
    return (f'<rect x="{x-20*big}" y="{y-10*big}" width="{40*big}" height="{32*big}" rx="5" fill="#a39b8e"/><rect x="{x-20*big}" y="{y-10*big}" width="{40*big}" height="6" fill="#b8b0a2"/>'
            f'<ellipse cx="{x}" cy="{y-24*big}" rx="{34*big}" ry="{28*big}" fill="url(#pot)"/><ellipse cx="{x-10*big}" cy="{y-36*big}" rx="{14*big}" ry="{10*big}" fill="#8fae70"/>')

def column(x, y, h=90):
    return (f'<ellipse cx="{x}" cy="{y}" rx="26" ry="9" fill="rgba(0,0,0,.18)"/><rect x="{x-18}" y="{y-h}" width="36" height="{h}" fill="url(#steel)"/>'
            f'<ellipse cx="{x}" cy="{y-h}" rx="18" ry="6" fill="#d6dade"/>')

def sheet_inside():
    T = 64
    cols, rows = 24, 12
    W, H = cols * T, rows * T + 130
    o = [f'<svg id="lrt5_inside" xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">', DEFS]
    oy, wall_h = 58, 130
    fl_top, fl_bot = oy + wall_h, oy + rows * T
    split, track_x = 11 * T, 20 * T
    o.append(f'<rect width="{W}" height="{H}" fill="#2c2824"/>')
    # floors: small polished tiles in the hall, a rug at its first half; fine concrete on the platform
    o.append(f'<rect x="0" y="{fl_top}" width="{split}" height="{fl_bot-fl_top}" fill="url(#tiles)"/>')
    o.append(f'<rect x="{0.6*T}" y="{fl_top+0.4*T}" width="{4.8*T}" height="{fl_bot-fl_top-0.8*T}" rx="8" fill="url(#weave)"/><rect x="{0.6*T+8}" y="{fl_top+0.4*T+8}" width="{4.8*T-16}" height="{fl_bot-fl_top-0.8*T-16}" rx="5" fill="none" stroke="rgba(110,92,72,.35)" stroke-width="3"/>')
    o.append(f'<rect x="{split}" y="{fl_top}" width="{track_x-split}" height="{fl_bot-fl_top}" fill="url(#conc)"/>')
    # wayfinding arrows on the hall floor
    for ay in (fl_top + 3.6 * T,):
        o.append(f'<path d="M{6.4*T},{ay} h{2.6*T} l-14,-12 M{9*T},{ay} l-14,12" stroke="#6ab37f" stroke-width="5" fill="none" opacity=".75"/>')
    # the railway at the right edge (one track), the train standing in it, doors open
    o.append(f'<rect x="{track_x}" y="{fl_top-30}" width="{W-track_x}" height="{fl_bot-fl_top+30}" fill="#55514b"/>')
    for yy in range(int(fl_top - 24), int(fl_bot), 18):
        o.append(f'<rect x="{track_x+40}" y="{yy}" width="{W-track_x-80}" height="7" fill="#6b645a"/>')
    o.append(f'<rect x="{track_x+58}" y="{fl_top-30}" width="6" height="{fl_bot-fl_top+30}" fill="#9aa0a6"/><rect x="{W-64}" y="{fl_top-30}" width="6" height="{fl_bot-fl_top+30}" fill="#9aa0a6"/>')
    tx, tw = track_x + 22, W - track_x - 44
    o.append(f'<rect x="{tx+4}" y="{fl_top-34}" width="{tw}" height="{fl_bot-fl_top+34}" rx="22" fill="rgba(0,0,0,.25)"/>')
    o.append(f'<rect x="{tx}" y="{fl_top-40}" width="{tw}" height="{fl_bot-fl_top+36}" rx="22" fill="url(#roof)" stroke="#7f8689" stroke-width="3"/>')
    o.append(f'<rect x="{tx+14}" y="{fl_top-40}" width="{tw-28}" height="{fl_bot-fl_top+36}" fill="#c9cdcf"/><rect x="{tx+14}" y="{fl_top-40}" width="10" height="{fl_bot-fl_top+36}" fill="rgba(255,255,255,.4)"/>')
    for yy in (fl_top + 30, fl_top + 300):
        o.append(f'<rect x="{tx+30}" y="{yy}" width="{tw-60}" height="90" rx="6" fill="url(#roofUnit)" stroke="#8a9093"/><rect x="{tx+40}" y="{yy+12}" width="{tw-80}" height="30" rx="4" fill="rgba(0,0,0,.12)"/>')
    o.append(f'<rect x="{tx+10}" y="{fl_top+196}" width="{tw-20}" height="16" fill="#3a3f42"/>')   # the coupling between the cars
    o.append(f'<path d="M{tx},{fl_bot-60} Q{tx},{fl_bot+4} {tx+tw/2},{fl_bot+4} Q{tx+tw},{fl_bot+4} {tx+tw},{fl_bot-60} Z" fill="#dfe2e1" stroke="#7f8689" stroke-width="3"/>')   # its cab end, facing south
    o.append(f'<path d="M{tx+18},{fl_bot-44} Q{tx+tw/2},{fl_bot-18} {tx+tw-18},{fl_bot-44} L{tx+tw-26},{fl_bot-20} Q{tx+tw/2},{fl_bot} {tx+26},{fl_bot-20} Z" fill="url(#glass)"/>')
    o.append(f'<path d="M{tx+tw/2},{fl_top+470} l-26,-20 l26,-20 l26,20 z" stroke="#3c4246" stroke-width="3" fill="none"/>')   # the pantograph
    for yy in (fl_top + 120, fl_top + 380, fl_top + 520):   # doors open: their light on the platform
        o.append(f'<rect x="{tx-8}" y="{yy}" width="12" height="70" fill="#2e3336"/><rect x="{track_x-120}" y="{yy}" width="112" height="70" fill="rgba(255,236,190,.15)"/>')
    # platform edge: the yellow line, the tactile strip, the boarding marks where the doors stop
    o.append(f'<rect x="{track_x-12}" y="{fl_top}" width="12" height="{fl_bot-fl_top}" fill="#e3c34a"/><rect x="{track_x-32}" y="{fl_top}" width="18" height="{fl_bot-fl_top}" fill="#d6be72" opacity=".6"/>')
    for yy in range(int(fl_top) + 6, int(fl_bot), 11):
        o.append(f'<circle cx="{track_x-23}" cy="{yy}" r="2" fill="#b49e58"/>')
    for yy in (fl_top + 120, fl_top + 380, fl_top + 520):
        o.append(f'<path d="M{track_x-110},{yy} h70 M{track_x-110},{yy+70} h70" stroke="#e3c34a" stroke-width="4"/>')
    # platform furniture: columns with signs, benches, a vending machine, bins, a clock, a timetable
    for cy in (fl_top + 1.7 * T, fl_top + 5.6 * T, fl_top + 8.4 * T):
        o.append(column(split + 4.6 * T, cy))
    o.append(f'<rect x="{split+4.6*T-46}" y="{fl_top+1.7*T-110}" width="92" height="22" rx="3" fill="#3c4148"/><text x="{split+4.6*T}" y="{fl_top+1.7*T-94}" text-anchor="middle" font-family="Arial" font-size="12" font-weight="700" fill="#fff">PLATFORM 1</text>')
    for by in (fl_top + 2.6 * T, fl_top + 6.6 * T):
        o.append(f'<rect x="{split+1.4*T}" y="{by}" width="{2.2*T}" height="24" rx="6" fill="url(#wood)"/><rect x="{split+1.4*T}" y="{by+24}" width="{2.2*T}" height="6" fill="#5e5043"/><rect x="{split+1.4*T+10}" y="{by+30}" width="6" height="12" fill="#4a4038"/><rect x="{split+3.6*T-16}" y="{by+30}" width="6" height="12" fill="#4a4038"/>')
    o.append(f'<rect x="{split+0.3*T}" y="{fl_top+0.2*T}" width="70" height="90" rx="4" fill="#3d5466"/><rect x="{split+0.3*T+6}" y="{fl_top+0.2*T+8}" width="58" height="52" rx="3" fill="#8fb0c4"/>' + ''.join(f'<rect x="{split+0.3*T+10+(i%3)*18}" y="{fl_top+0.2*T+12+(i//3)*16}" width="12" height="12" rx="2" fill="{c}"/>' for i, c in enumerate(['#c0392b', '#2f6fd1', '#e0a020', '#2f9e5a', '#e8e8e8', '#7a5aa0'])) + f'<rect x="{split+0.3*T}" y="{fl_top+0.2*T+90}" width="70" height="10" fill="#2a3a46"/>')
    for bx, byy in ((split + 0.4 * T, fl_top + 8.2 * T), (split + 6.6 * T, fl_top + 4.2 * T)):
        o.append(f'<rect x="{bx}" y="{byy}" width="28" height="36" rx="4" fill="#5f666b"/><rect x="{bx}" y="{byy}" width="28" height="8" rx="3" fill="#7d858b"/>')
    o.append(f'<rect x="{split+5.6*T}" y="{fl_top+0.25*T}" width="{1.4*T}" height="56" rx="4" fill="url(#screen)" stroke="#5a5e64" stroke-width="3"/><text x="{split+6.3*T}" y="{fl_top+0.25*T+22}" text-anchor="middle" font-family="Arial" font-size="11" font-weight="700" fill="#e9c75a">NEXT TRAIN</text><text x="{split+6.3*T}" y="{fl_top+0.25*T+42}" text-anchor="middle" font-family="Arial" font-size="14" font-weight="700" fill="#7ad08f">Now</text>')
    # the gate line: solid scanners, lanes between, glass paddles
    y, k = fl_top + 0.5 * T, 0
    while y + 100 < fl_bot - 0.2 * T:
        o.append(f'<rect x="{split-24}" y="{y}" width="48" height="76" rx="6" fill="#3a3f45"/><rect x="{split-24}" y="{y}" width="48" height="16" rx="6" fill="#5a6169"/><rect x="{split-13}" y="{y+4}" width="26" height="8" rx="2" fill="#6ad08a"/>')
        o.append(f'<rect x="{split-24}" y="{y+76}" width="48" height="26" fill="#2a2e33"/><rect x="{split+24}" y="{y+22}" width="22" height="7" rx="3" fill="rgba(200,215,225,.7)"/><rect x="{split-46}" y="{y+22}" width="22" height="7" rx="3" fill="rgba(200,215,225,.7)"/>')
        y += 102 + 1.05 * T; k += 1
    # the hall: ticket machines and an information desk on the top wall side, a coffee kiosk, seats in rows, plants, a map
    for i in range(3):
        mx = 5.6 * T + i * 58
        o.append(f'<rect x="{mx}" y="{fl_top+4}" width="48" height="70" rx="4" fill="#4a5a68"/><rect x="{mx+6}" y="{fl_top+10}" width="36" height="26" rx="2" fill="#9fc0d6"/><rect x="{mx+8}" y="{fl_top+42}" width="32" height="5" rx="2" fill="#2a3440"/><rect x="{mx+14}" y="{fl_top+54}" width="20" height="10" rx="2" fill="#e9c75a"/><rect x="{mx}" y="{fl_top+74}" width="48" height="12" fill="#2f3a44"/>')
    o.append(f'<text x="{5.6*T+84}" y="{fl_top+104}" text-anchor="middle" font-family="Arial" font-size="12" font-weight="700" fill="#5a5650">TICKETS</text>')
    o.append(f'<rect x="{0.4*T}" y="{fl_bot-2.2*T}" width="{2.6*T}" height="{1.4*T}" rx="6" fill="url(#kiosk)"/><rect x="{0.4*T}" y="{fl_bot-2.2*T}" width="{2.6*T}" height="20" rx="6" fill="#8a745c"/><text x="{1.7*T}" y="{fl_bot-2.2*T+15}" text-anchor="middle" font-family="Arial" font-size="12" font-weight="700" fill="#f4ead8">COFFEE</text>' + ''.join(f'<rect x="{0.6*T+i*34}" y="{fl_bot-2.2*T+30}" width="24" height="14" rx="3" fill="#e9e2d4"/>' for i in range(4)))
    o.append(f'<rect x="{6.0*T}" y="{fl_bot-1.9*T}" width="{3.4*T}" height="{1.1*T}" rx="8" fill="#d8d2c6" stroke="#a39b8e" stroke-width="3"/><rect x="{6.0*T}" y="{fl_bot-1.9*T}" width="{3.4*T}" height="18" rx="8" fill="#3c4148"/><text x="{7.7*T}" y="{fl_bot-1.9*T+13}" text-anchor="middle" font-family="Arial" font-size="11" font-weight="700" fill="#fff">INFORMATION</text>')
    o.append(seat_row(1.0 * T, fl_top + 2.0 * T, 5, sitting=[(1, ('#7d6a58', '#3a2a20')), (3, ('#5a6e86', '#2a2020'))]))
    o.append(seat_row(1.0 * T, fl_top + 3.4 * T, 5, sitting=[(0, ('#8a6a7a', '#5a3a20'))]))
    o.append(seat_row(1.0 * T, fl_top + 4.8 * T, 5, sitting=[(2, ('#6a7a5a', '#1a1a1a')), (4, ('#9a7a5a', '#6a4a30'))]))
    for px, py in ((0.45 * T, fl_top + 0.9 * T), (5.2 * T, fl_top + 1.5 * T), (5.2 * T, fl_top + 5.9 * T), (10.2 * T, fl_bot - 0.6 * T)):
        o.append(plant(px, py, 0.8))
    for cxx in (3.2 * T, 8.2 * T):
        o.append(column(cxx, fl_top + 6.9 * T, 80))
    # people: in the queue at the gates, at the machines, by the coffee kiosk, on the platform waiting at the door marks
    o.append(person(split - 1.2 * T, fl_top + 2.0 * T, '#7d6a58', back=False, scale=0.95)); o.append(person(split - 2.1 * T, fl_top + 2.1 * T, '#4f6a8a', scale=0.95))
    o.append(person(5.8 * T + 20, fl_top + 2.0 * T, '#8a6a7a', back=True, scale=0.95))
    o.append(person(1.6 * T, fl_bot - 0.4 * T, '#6a7a5a', back=True, scale=0.95)); o.append(person(7.7 * T, fl_bot - 0.3 * T, '#3c4148', scale=0.95))
    o.append(person(split + 0.6 * T, fl_top + 4.4 * T, '#9a7a5a', scale=0.95))
    o.append(person(track_x - 1.2 * T, fl_top + 3.2 * T, '#5a6e86', back=True, scale=0.95)); o.append(person(track_x - 1.9 * T, fl_top + 3.1 * T, '#7d6a58', back=True, scale=0.95))
    o.append(person(track_x - 1.4 * T, fl_top + 7.4 * T, '#8a6a7a', back=True, scale=0.95)); o.append(person(split + 2.4 * T, fl_top + 2.6 * T - 2, '#6a7a5a', scale=0.95))
    # soft ceiling lights (round downlights), warm in the hall, cooler on the platform
    for lx in range(int(T), int(track_x - 20), int(2 * T)):
        for ly in (fl_top + 1.5 * T, fl_top + 4.5 * T, fl_top + 7.5 * T):
            o.append(f'<circle cx="{lx}" cy="{ly}" r="70" fill="url(#lamp)"/>')
    # the upper wall: solid stone below, frosted glass above (low, see-through to the room), the way in and out
    o.append(f'<rect x="0" y="{oy}" width="{W}" height="{wall_h}" fill="rgba(214,206,193,.5)"/><rect x="0" y="{oy+wall_h-30}" width="{W}" height="30" fill="#b3aa9b"/>')
    for k2 in range(0, W, 80):
        o.append(f'<rect x="{k2}" y="{oy}" width="3" height="{wall_h-30}" fill="rgba(140,146,152,.6)"/>')
    for dx, lab, col in ((1.4 * T, 'ENTRANCE', '#6ad08a'), (3.4 * T, 'EXIT', '#e3c34a')):
        o.append(f'<rect x="{dx}" y="{oy+20}" width="{T*1.5}" height="{wall_h-20}" fill="#2c2824"/><rect x="{dx}" y="{oy+20}" width="{T*1.5}" height="{wall_h-20}" fill="none" stroke="#7d838a" stroke-width="5"/>')
        o.append(f'<rect x="{dx+6}" y="{oy+2}" width="{T*1.5-12}" height="18" rx="3" fill="#3c4148"/><text x="{dx+T*0.75}" y="{oy+15}" text-anchor="middle" font-family="Arial" font-size="11" font-weight="700" fill="#fff">{lab}</text><rect x="{dx+10}" y="{oy+wall_h-6}" width="{T*1.5-20}" height="5" fill="{col}"/>')
    for dx in (6.2 * T, 13.4 * T):
        o.append(f'<rect x="{dx}" y="{oy+14}" width="{T*3}" height="66" rx="4" fill="url(#screen)" stroke="#5a5e64" stroke-width="3"/><text x="{dx+12}" y="{oy+34}" font-family="Arial" font-size="13" font-weight="700" fill="#e9c75a">DEPARTURES</text><text x="{dx+12}" y="{oy+52}" font-family="Arial" font-size="12" fill="#e6e6e6">Bayfront</text><text x="{dx+T*3-14}" y="{oy+52}" text-anchor="end" font-family="Arial" font-size="12" fill="#7ad08f">Now</text><text x="{dx+12}" y="{oy+70}" font-family="Arial" font-size="12" fill="#e6e6e6">West Gate</text><text x="{dx+T*3-14}" y="{oy+70}" text-anchor="end" font-family="Arial" font-size="12" fill="#7ad08f">4 min</text>')
    o.append(f'<rect x="{9.6*T}" y="{oy+16}" width="{T*1.2}" height="60" rx="3" fill="#ece7dd" stroke="#8a8478" stroke-width="2"/><path d="M{9.7*T},{oy+46} H{10.7*T}" stroke="#5f6f5e" stroke-width="4"/>' + ''.join(f'<circle cx="{9.7*T+i*16}" cy="{oy+46}" r="4" fill="#fff" stroke="#5f6f5e" stroke-width="2"/>' for i in range(5)) + f'<text x="{10.2*T}" y="{oy+30}" text-anchor="middle" font-family="Arial" font-size="9" font-weight="700" fill="#3c4148">LINE MAP</text>')
    o.append(f'<circle cx="{17.6*T}" cy="{oy+48}" r="24" fill="#f4f1ea" stroke="#3c4148" stroke-width="4"/><path d="M{17.6*T},{oy+48} v-14 M{17.6*T},{oy+48} h10" stroke="#3c4148" stroke-width="3"/>')
    o.append(f'<rect x="0" y="0" width="{W}" height="{oy}" fill="rgba(30,30,32,.92)"/><text x="24" y="37" font-family="Arial" font-size="21" font-weight="700" fill="#fff">Inside - left: the cool hall; middle: the gates; right: the platform and the train (north to south). Small floor tiles.</text>')
    for lx, lab in ((0.3 * T, 'THE HALL: rug, seats with people, ticket machines, information, coffee, plants, map'), (split + 0.3 * T, 'THE PLATFORM: benches, columns, vending, door marks'), (track_x + 6, 'THE TRAIN')):
        o.append(f'<text x="{lx}" y="{H-40}" font-family="Arial" font-size="16" font-weight="700" fill="#e6dfd2">{lab}</text>')
    o.append('</svg>')
    return ''.join(o)

if __name__ == '__main__':
    out = sys.argv[1]
    html = '<!doctype html><html><body style="margin:0;background:#222">' + sheet_cover('a') + sheet_cover('b') + sheet_train() + sheet_station() + sheet_inside() + '</body></html>'
    open(out, 'w', encoding='utf-8').write(html)
    print('ok')
