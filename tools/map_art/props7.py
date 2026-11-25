# Set 11, sheet g: fences for every region (a run along the ground, a corner and a run going away, a gate), and the
# pieces that had no design yet: the cable car pylon, boats moored at the shore, the gate posts between regions.
# Same style and scale as the approved props (64 px a map square, the foot at 0,0). Pinewood's bamboo fences (Japanese)
# stay as they are.
import json, sys, pathlib, math, random
from props import DEFS, shadow, L
from props2 import DEFS2
from buildings import sh, uid
from buildings25 import box, cyl, face, KX, KY

def run(post, rail, xs=(-160, -96, -32, 32, 96), back=(-140, -204), gate=None):
    """A fence along the front from left to right, turning at its right end to run away up the screen."""
    x1 = xs[-1]; s = ''
    for k in range(len(back)):          # the part going away, drawn first (it is behind)
        y0 = 0 if k == 0 else back[k - 1] + 0
        s += rail(x1, -64 * k, x1, -64 * (k + 1), True)
    for k in range(len(back), 0, -1): s += post(x1, -64 * k)
    for i in range(len(xs) - 1):
        if gate == i: s += gate_leaf(xs[i], xs[i + 1], rail)
        else: s += rail(xs[i], 0, xs[i + 1], 0, False)
    for x in xs: s += post(x, 0)
    return s

def gate_leaf(x0, x1, rail):
    return rail(x0 + 4, 0, x1 - 4, 0, False) + f'<path d="M{x0 + 8} -10 L{x1 - 8} -40" stroke="#00000055" stroke-width="3"/>'

def wood_style(col='#8a5a34', snow=False, moss=False, crooked=0):
    def post(x, y):
        tilt = (hash((x, y)) % 5 - 2) * crooked
        s = f'<g transform="rotate({tilt} {x} {y})">' + box(x - 6, y, 12, 58, 10, col) + '</g>'
        if snow: s += f'<ellipse cx="{x + 2}" cy="{y - 60}" rx="10" ry="5" fill="#f8fbff" stroke="#c8d8e8"/>'
        if moss: s += f'<path d="M{x - 6} {y - 30} q6 -8 12 0 q-6 6 -12 0" fill="#5f8a3a"/>'
        return s
    def rail(x0, y0, x1, y1, away):
        s = ''
        for h in (18, 40):
            s += f'<path d="M{x0} {y0 - h} L{x1} {y1 - h}" stroke="{sh(col, 0.75)}" stroke-width="8" stroke-linecap="round"/><path d="M{x0} {y0 - h - 2} L{x1} {y1 - h - 2}" stroke="{sh(col, 1.2)}" stroke-width="2.5"/>'
            if snow and not away: s += f'<path d="M{x0} {y0 - h - 4} L{x1} {y1 - h - 4}" stroke="#f8fbff" stroke-width="4" stroke-linecap="round"/>'
        return s
    return post, rail

def bamboo_style(col='#c9b25a'):
    lt, dk = sh(col, 1.25), sh(col, 0.62)
    def post(x, y):
        s = f'<rect x="{x - 6}" y="{y - 70}" width="12" height="70" rx="5" fill="{col}" stroke="{dk}" stroke-width="1.2"/><rect x="{x - 3}" y="{y - 68}" width="3" height="66" fill="{lt}" opacity=".8"/>'
        s += ''.join(f'<path d="M{x - 6} {y - h} L{x + 6} {y - h}" stroke="{dk}" stroke-width="2"/>' for h in (22, 46))
        return s + f'<ellipse cx="{x}" cy="{y - 70}" rx="6" ry="3" fill="{sh(col, 0.85)}" stroke="{dk}"/>'
    def rail(x0, y0, x1, y1, away):
        s = ''
        if not away:   # the thin upright canes, seen face on
            s += ''.join(f'<rect x="{x - 2.5}" y="{y0 - 60}" width="5" height="58" rx="2" fill="{col if (x // 9) % 2 else sh(col, 0.9)}" stroke="{dk}" stroke-width=".7"/>' for x in range(int(x0) + 9, int(x1) - 4, 9))
        for h in (14, 34, 54):
            s += f'<path d="M{x0} {y0 - h} L{x1} {y1 - h}" stroke="{dk}" stroke-width="7" stroke-linecap="round"/><path d="M{x0} {y0 - h - 1.5} L{x1} {y1 - h - 1.5}" stroke="{lt}" stroke-width="2.5"/>'
            if not away: s += ''.join(f'<path d="M{x - 3} {y0 - h - 3} L{x + 3} {y0 - h + 3} M{x + 3} {y0 - h - 3} L{x - 3} {y0 - h + 3}" stroke="#2a2420" stroke-width="1.4"/>' for x in range(int(x0) + 9, int(x1) - 4, 18))
        return s
    return post, rail

def picket_style():
    def post(x, y): return box(x - 5, y, 10, 56, 8, '#f4f2ec')
    def rail(x0, y0, x1, y1, away):
        if away: return f'<path d="M{x0} {y0 - 20} L{x1} {y1 - 20} M{x0} {y0 - 40} L{x1} {y1 - 40}" stroke="#d8d4cc" stroke-width="5"/>'
        s = f'<path d="M{x0} {y0 - 20} L{x1} {y1 - 20} M{x0} {y0 - 40} L{x1} {y1 - 40}" stroke="#d8d4cc" stroke-width="5"/>'
        return s + ''.join(f'<path d="M{x - 4} {y0} L{x - 4} {y0 - 44} L{x} {y0 - 50} L{x + 4} {y0 - 44} L{x + 4} {y0} Z" fill="#fbfaf6" stroke="#b8b4ac" stroke-width=".8"/>' for x in range(int(x0) + 10, int(x1) - 4, 11))
    return post, rail

def iron_style(tips='#e0e4ea', base=None, glow=False):
    def post(x, y):
        s = (box(x - 14, y, 28, 18, 24, base) if base else '') + f'<rect x="{x - 4}" y="{y - (18 if base else 0) - 54}" width="8" height="54" fill="#22262c"/>'
        s += f'<circle cx="{x}" cy="{y - (18 if base else 0) - 58}" r="6" fill="{tips}"/>' + (f'<circle cx="{x}" cy="{y - 76}" r="14" fill="#ff8a2a" opacity=".25"/>' if glow else '')
        return s
    def rail(x0, y0, x1, y1, away):
        b = 18 if base else 0
        s = (box(x0, y0, x1 - x0, 18, 24, base) if base and not away else '')
        s += f'<path d="M{x0} {y0 - b - 12} L{x1} {y1 - b - 12} M{x0} {y0 - b - 46} L{x1} {y1 - b - 46}" stroke="#22262c" stroke-width="4"/>'
        if not away: s += ''.join(f'<path d="M{x} {y0 - b - 8} L{x} {y0 - b - 52}" stroke="#2a2e34" stroke-width="2.5"/><path d="M{x - 2} {y0 - b - 50} L{x} {y0 - b - 56} L{x + 2} {y0 - b - 50}" fill="{tips if glow else "#3a3e44"}"/>' for x in range(int(x0) + 8, int(x1), 9))
        return s
    return post, rail

def wall_style(col, cap, gold=False, balusters=False):
    def post(x, y):
        s = box(x - 12, y, 24, 64, 24, col) + box(x - 15, y - 64, 30, 8, 30, cap)
        if gold: s += f'<circle cx="{x + 4}" cy="{y - 80}" r="7" fill="#e8c050" stroke="#8a6010"/>'
        return s
    def rail(x0, y0, x1, y1, away):
        if away: return f'<path d="M{x0} {y0 - 44} L{x1} {y1 - 44}" stroke="{sh(col, 0.8)}" stroke-width="14"/>'
        if balusters:
            s = box(x0, y0, x1 - x0, 8, 22, cap) + box(x0, y0 - 44, x1 - x0, 8, 22, cap)
            return s + ''.join(f'<path d="M{x - 4} {y0 - 8} Q{x - 7} {y0 - 26} {x} {y0 - 30} Q{x + 7} {y0 - 26} {x + 4} {y0 - 8} Z M{x - 3} {y0 - 30} L{x + 3} {y0 - 30} L{x + 2} {y0 - 44} L{x - 2} {y0 - 44} Z" fill="{col}" stroke="#a8a49c" stroke-width=".8"/>' for x in range(int(x0) + 10, int(x1) - 4, 12))
        return box(x0, y0, x1 - x0, 44, 20, col) + box(x0 - 2, y0 - 44, x1 - x0 + 4, 7, 24, cap)
    return post, rail

def pylon():
    s = shadow(90, 26)
    for x0, x1 in ((-30, -10), (10, 30)):
        s += f'<path d="M{x0} 0 L{x0 + 14 if x0 < 0 else x0} -300" stroke="#5a6270" stroke-width="5"/>'.replace(' L-16 -300', ' L-14 -300')
    s += '<path d="M-30 0 L-12 -300 M30 0 L12 -300" stroke="#5a6270" stroke-width="6"/>'
    s += ''.join(f'<path d="M{-30 + k * 1.8:.0f} {-k * 30} L{30 - (k + 1) * 1.8:.0f} {-(k + 1) * 30} M{30 - k * 1.8:.0f} {-k * 30} L{-30 + (k + 1) * 1.8:.0f} {-(k + 1) * 30} M{-30 + k * 1.8:.0f} {-k * 30} L{30 - k * 1.8:.0f} {-k * 30}" stroke="#7a8494" stroke-width="2.5"/>' for k in range(10))
    s += box(-70, -300, 140, 12, 30, '#3a404c') + ''.join(f'<circle cx="{x}" cy="-318" r="11" fill="#c0c6d0" stroke="#3a404c" stroke-width="3"/>' for x in (-56, 56))
    s += '<path d="M-200 -330 Q-120 -326 -56 -329 M56 -329 Q130 -332 210 -340 M-200 -300 Q-120 -306 -56 -308 M56 -308 Q130 -310 210 -318" stroke="#2a2e34" stroke-width="2.5" fill="none"/>'
    s += '<rect x="-38" y="-24" width="76" height="24" fill="#8a8e96" stroke="#4a4e56"/><path d="M-6 -160 L6 -160 L0 -146 Z" fill="#f2c12e"/>'
    return s

def water_patch(w=240, h=60):
    return f'<ellipse cx="0" cy="-10" rx="{w / 2}" ry="{h / 2}" fill="#3a8ab8"/><ellipse cx="0" cy="-10" rx="{w / 2}" ry="{h / 2}" fill="none" stroke="#a8e0f4" stroke-width="2" opacity=".7"/>'

def rowboat():
    s = water_patch(260, 70)
    s += '<path d="M-90 -20 Q-96 -46 -70 -52 L78 -52 Q104 -44 98 -20 Q60 4 -50 2 Q-84 -2 -90 -20 Z" fill="#a8603a" stroke="#4a2410" stroke-width="2"/>'
    s += '<path d="M-74 -46 L84 -46 Q96 -38 92 -26 Q60 -8 -50 -10 Q-78 -14 -82 -26 Q-84 -40 -74 -46 Z" fill="#d8b888"/>'
    s += ''.join(f'<rect x="{x}" y="-46" width="14" height="36" fill="#8a5a34"/>' for x in (-30, 30)) + '<path d="M-40 -40 L-110 -70 M40 -40 L110 -66" stroke="#8a6a44" stroke-width="5"/>'
    s += '<path d="M-90 -28 L-150 -40" stroke="#c8b890" stroke-width="2.5"/>' + '<rect x="-160" y="-60" width="12" height="40" fill="#6a4424"/>'
    return s

def sailboat():
    s = water_patch(300, 80)
    s += '<path d="M-110 -26 Q-100 -10 -60 -4 L90 -4 Q120 -14 128 -34 L-110 -34 Z" fill="#f4f6f8" stroke="#3a4a5a" stroke-width="2"/><path d="M-110 -30 L128 -30" stroke="#2a6aa8" stroke-width="5"/>'
    s += '<rect x="-4" y="-260" width="8" height="226" fill="#8a6a44"/><path d="M6 -250 L6 -50 L110 -50 Z" fill="#f8f4ec" stroke="#a8a49c"/><path d="M-6 -230 L-6 -60 L-80 -60 Z" fill="#e8f0f8" stroke="#a8a49c"/>'
    s += '<path d="M0 -262 L30 -252 L0 -244 Z" fill="#e05a4a"/>'
    return s

def gate_posts(col, cap, banner, gold=False):
    s = shadow(280, 30)
    for x in (-130, 98):
        s += box(x, 0, 32, 200, 32, col) + box(x - 6, -200, 44, 14, 40, cap)
        s += f'<rect x="{x + 4}" y="-180" width="24" height="70" fill="{banner}" stroke="{sh(banner, 0.6)}"/><path d="M{x + 4} -110 L{x + 16} -98 L{x + 28} -110 Z" fill="{banner}"/>'
        if gold: s += f'<circle cx="{x + 22}" cy="-226" r="10" fill="#e8c050" stroke="#8a6010"/>'
    s += f'<path d="M-130 -214 Q0 -290 130 -214" stroke="{cap}" stroke-width="16" fill="none"/><path d="M-130 -214 Q0 -290 130 -214" stroke="{sh(cap, 0.7)}" stroke-width="3" fill="none"/>'
    return s

# ---------------------------------------------------------------- redrawn (the owner, 26 Nov 2026: "improve boats, wooden fences and arch designs")
def wood_style(col='#8a5a34', snow=False, moss=False, crooked=0):
    """Real wood: squared posts with a capped top and grain, thick rails rounded by the light, nails, grass at the foot."""
    rng = random.Random(len(col) + crooked)
    def post(x, y):
        tilt = ((x * 7 + y) % 5 - 2) * crooked
        g = box(x - 7, y, 14, 62, 12, col)
        g += ''.join(f'<path d="M{x - 4 + k * 3} {y - 4} q{(k % 2) * 2 - 1} -28 0 -54" stroke="{sh(col, 0.72)}" stroke-width=".8" fill="none"/>' for k in range(3))
        g += f'<path d="M{x - 8} {y - 62} L{x + 7} {y - 62} L{x + 12} {y - 69} L{x - 3} {y - 69} Z" fill="{sh(col, 1.2)}"/><path d="M{x - 8} {y - 62} L{x - 1} {y - 74} L{x + 7} {y - 62} Z" fill="{sh(col, 1.05)}" stroke="{sh(col, 0.6)}" stroke-width=".8"/>'
        if snow: g += f'<path d="M{x - 10} {y - 66} Q{x} {y - 86} {x + 12} {y - 68} Q{x} {y - 62} {x - 10} {y - 66} Z" fill="#f8fbff" stroke="#c8d8e8"/>'
        if moss: g += f'<path d="M{x - 7} {y - 26} q4 -12 14 -4 q-4 10 -14 4 Z M{x - 7} {y - 6} q6 -8 14 0 Z" fill="#5f8a3a"/>'
        g += ''.join(f'<path d="M{x - 6 + k * 4} {y + 2} l{-3 + k * 2} -9" stroke="#4f8a3a" stroke-width="1.6"/>' for k in range(4)) if not snow else ''
        return f'<g transform="rotate({tilt} {x} {y})">{g}</g>'
    def rail(x0, y0, x1, y1, away):
        s = ''
        for i, h in enumerate((20, 44)):
            broken = moss and not away and i == 0 and (int(x0) // 64) % 3 == 1
            xe = x0 + (x1 - x0) * (0.55 if broken else 1)
            ye = y0 + (y1 - y0) * (0.55 if broken else 1) + (12 if broken else 0)
            s += f'<path d="M{x0} {y0 - h} L{xe:.0f} {ye - h:.0f}" stroke="{sh(col, 0.62)}" stroke-width="10" stroke-linecap="round"/>'
            s += f'<path d="M{x0} {y0 - h - 2} L{xe:.0f} {ye - h - 2:.0f}" stroke="{col}" stroke-width="6" stroke-linecap="round"/><path d="M{x0} {y0 - h - 4} L{xe:.0f} {ye - h - 4:.0f}" stroke="{sh(col, 1.28)}" stroke-width="2"/>'
            if not away:
                s += ''.join(f'<path d="M{x0 + (x1 - x0) * t:.0f} {y0 - h - 3:.0f} l14 1" stroke="{sh(col, 0.7)}" stroke-width=".8"/>' for t in (0.25, 0.6) if t < (0.55 if broken else 1))
                s += f'<circle cx="{x0 + 5}" cy="{y0 - h - 1}" r="1.6" fill="#3a3a3e"/><circle cx="{x1 - 5}" cy="{y1 - h - 1}" r="1.6" fill="#3a3a3e"/>'
            if snow and not away: s += f'<path d="M{x0 + 2} {y0 - h - 6} Q{(x0 + x1) / 2} {y0 - h - 12} {x1 - 2} {y1 - h - 6}" stroke="#f8fbff" stroke-width="5" stroke-linecap="round" fill="none"/>'
        return s
    return post, rail

def water_bed(w=300, h=96):
    g = uid('wb')
    return (f'<radialGradient id="{g}" cx=".5" cy=".5" r=".6"><stop offset="0" stop-color="#2a7ab0"/><stop offset=".8" stop-color="#3a9ac8"/><stop offset="1" stop-color="#3a9ac8" stop-opacity="0"/></radialGradient>'
            f'<ellipse cx="0" cy="-14" rx="{w / 2}" ry="{h / 2}" fill="url(#{g})"/>'
            + ''.join(f'<ellipse cx="0" cy="-14" rx="{w * 0.25 + k * 26}" ry="{h * 0.2 + k * 8}" fill="none" stroke="#c8f0ff" stroke-width="1.4" opacity="{0.55 - k * 0.12:.2f}"/>' for k in range(4)))

def rowboat():
    s = water_bed(320, 100)
    s += '<path d="M-104 -8 Q-60 10 60 8 Q108 2 118 -16" fill="none" stroke="#0a3a5a" stroke-width="10" opacity=".25"/>'                   # its shadow in the water
    hull = 'M-104 -22 Q-112 -50 -80 -58 L84 -60 Q122 -54 116 -24 Q80 6 -56 4 Q-96 0 -104 -22 Z'
    s += f'<path d="{hull}" fill="#9a5432" stroke="#3a1c0c" stroke-width="2.4"/>'
    s += ''.join(f'<path d="M{-100 + k * 2} {-28 + k * 7} Q0 {-6 + k * 6} {114 - k * 3} {-28 + k * 6}" stroke="#7a4024" stroke-width="1.6" fill="none"/>' for k in range(3))   # the planks on its side
    s += '<path d="M-90 -52 L96 -54 Q112 -46 106 -32 Q72 -14 -52 -16 Q-86 -20 -94 -32 Q-98 -46 -90 -52 Z" fill="#c8945a" stroke="#6a3a1a" stroke-width="2"/>'           # inside
    s += ''.join(f'<path d="M{x} -52 Q{x + 4} -34 {x} -18" stroke="#a87a44" stroke-width="3" fill="none"/>' for x in (-64, -36, -8, 20, 48, 76))                      # ribs
    s += ''.join(f'<rect x="{x}" y="-54" width="18" height="38" fill="#7a4a2a" stroke="#3a1c0c"/><rect x="{x}" y="-54" width="18" height="5" fill="#a8744a"/>' for x in (-50, 4, 56))   # seats
    s += '<path d="M-104 -24 Q-112 -50 -80 -58 L84 -60 Q122 -54 116 -24" fill="none" stroke="#e8c08a" stroke-width="4"/>'                                        # the gunwale catching the light
    for sg, y in ((-1, -40), (1, -38)):   # oars resting across it, blades out over the water
        s += f'<path d="M{-10 * sg} {y} L{150 * sg} {y - 26}" stroke="#d8b080" stroke-width="5" stroke-linecap="round"/><path d="M{150 * sg} {y - 26} L{196 * sg} {y - 36} L{198 * sg} {y - 22} L{152 * sg} {y - 16} Z" fill="#c89a60" stroke="#6a4424"/>'
    s += '<path d="M-104 -30 Q-140 -26 -176 -40" stroke="#e8dcb8" stroke-width="2.6" fill="none"/>' + box(-186, 0, 16, 56, 14, '#6a4424') + '<ellipse cx="-178" cy="2" rx="18" ry="6" fill="none" stroke="#c8f0ff" stroke-width="1.5"/>'
    return s

def sailboat():
    s = water_bed(380, 110)
    s += '<path d="M-130 -4 Q0 16 140 -6" stroke="#0a3a5a" stroke-width="12" opacity=".22" fill="none"/>'
    s += '<path d="M-134 -34 Q-126 -8 -80 0 L104 0 Q140 -10 150 -40 Z" fill="#f4f6f8" stroke="#3a4a5a" stroke-width="2"/><path d="M-132 -26 Q-60 -14 146 -30" stroke="#2a6aa8" stroke-width="6" fill="none"/><path d="M-120 -8 Q0 6 128 -10" stroke="#8a2a2a" stroke-width="3" fill="none"/>'
    s += '<path d="M-130 -40 L150 -40 L140 -52 L-118 -52 Z" fill="#c8945a" stroke="#6a3a1a"/>' + ''.join(f'<path d="M{x} -52 L{x + 2} -40" stroke="#a87a44" stroke-width="1"/>' for x in range(-110, 140, 14))   # the teak deck
    s += box(-50, -48, 90, 34, 28, '#f4f6f8') + ''.join(f'<rect x="{x}" y="-74" width="16" height="10" rx="3" fill="#5a8ab8" stroke="#2a3a4a"/>' for x in (-40, -14, 12))   # the cabin with its windows
    s += ''.join(f'<ellipse cx="{x}" cy="-30" rx="6" ry="10" fill="#e8e8ec" stroke="#5a5e66"/>' for x in (-90, 60, 110))                                              # fenders
    s += '<rect x="56" y="-330" width="7" height="282" fill="#c8ccd2" stroke="#5a5e66"/>'                                                                             # the mast
    s += '<path d="M60 -56 L-60 -60" stroke="#8a8e96" stroke-width="6" stroke-linecap="round"/>'                                                                      # the boom
    g = uid('sl')
    s += f'<linearGradient id="{g}" x1="0" x2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#d8dce4"/></linearGradient>'
    s += f'<path d="M56 -320 Q10 -200 -56 -64 L56 -60 Z" fill="url(#{g})" stroke="#a8acb4" stroke-width="1.5"/>' + ''.join(f'<path d="M56 {-300 + k * 52} L{30 - k * 18} {-280 + k * 52}" stroke="#c8ccd4" stroke-width="1.5"/>' for k in range(5))   # the mainsail and its battens
    s += '<path d="M64 -312 Q120 -200 146 -48 L64 -56 Z" fill="#f2f4f8" stroke="#a8acb4" stroke-width="1.5"/>'                                                       # the jib
    s += '<path d="M60 -330 L150 -44 M60 -330 L-128 -44 M60 -250 L-20 -56" stroke="#5a5e66" stroke-width="1.2" fill="none"/>'                                       # the rigging
    s += '<path d="M60 -332 L92 -322 L60 -312 Z" fill="#e05a4a"/>'
    s += '<path d="M150 -30 Q190 -20 216 -34" stroke="#e8dcb8" stroke-width="2.6" fill="none"/><circle cx="222" cy="-30" r="12" fill="#e05a4a" stroke="#6a1a1a"/><path d="M210 -30 L234 -30" stroke="#fff" stroke-width="4"/>'
    return s

def gate_posts(col, cap, banner, gold=False, emblem='circle', moss=False):
    """A stone arch between two pillars: its stones, the keystone with the region's mark, lanterns and banners."""
    s = shadow(300, 34)
    R, r, cy, d = 150, 112, -230, 30
    ox, oy = d * KX, -d * KY
    for x in (-150, 112):   # the pillars: a base, the shaft, a capital
        s += box(x - 6, 0, 50, 22, d + 6, sh(col, 0.9)) + box(x, -22, 38, 190, d, col) + box(x - 6, -212, 50, 18, d + 6, cap)
        s += f'<rect x="{x + 7}" y="-186" width="24" height="96" fill="{banner}" stroke="{sh(banner, 0.6)}"/><path d="M{x + 7} -90 L{x + 19} -76 L{x + 31} -90 Z" fill="{banner}"/>' + (f'<rect x="{x + 7}" y="-186" width="24" height="6" fill="#e8c050"/>' if gold else '')
        if moss: s += f'<path d="M{x} -40 q10 -16 22 -6 q-6 12 -22 6 Z M{x + 24} -150 q8 -10 14 0 Z" fill="#5f8a3a"/>'
    # the arch's underside (seen a little because of its thickness), then its face, stone by stone
    s += f'<path d="M{-r} {cy} A{r} {r} 0 0 1 {r} {cy} L{r + ox} {cy + oy} A{r} {r} 0 0 0 {-r + ox} {cy + oy} Z" fill="{sh(col, 0.55)}"/>'
    s += f'<path d="M{-R} {cy} A{R} {R} 0 0 1 {R} {cy} L{r} {cy} A{r} {r} 0 0 0 {-r} {cy} Z" fill="{col}" stroke="{sh(col, 0.55)}" stroke-width="2"/>'
    n = 13
    for k in range(1, n):
        a = math.pi * (1 - k / n)
        s += f'<path d="M{r * math.cos(a):.1f} {cy - r * math.sin(a):.1f} L{R * math.cos(a):.1f} {cy - R * math.sin(a):.1f}" stroke="{sh(col, 0.6)}" stroke-width="2"/>'
    s += f'<path d="M{-R} {cy} A{R} {R} 0 0 1 {R} {cy}" fill="none" stroke="{sh(col, 1.25)}" stroke-width="3"/>'
    s += f'<path d="M-20 {cy - r + 4} L-26 {cy - R - 14} L26 {cy - R - 14} L20 {cy - r + 4} Z" fill="{cap}" stroke="{sh(col, 0.5)}" stroke-width="2"/>'   # the keystone
    ex, ey = 0, cy - (R + r) / 2 - 4
    if emblem == 'sun': s += f'<circle cx="{ex}" cy="{ey}" r="11" fill="#e8c050" stroke="#8a6010" stroke-width="2"/>' + ''.join(f'<path d="M{ex + 13 * math.cos(a):.1f} {ey + 13 * math.sin(a):.1f} L{ex + 19 * math.cos(a):.1f} {ey + 19 * math.sin(a):.1f}" stroke="#e8c050" stroke-width="2.5"/>' for a in [k * math.pi / 4 for k in range(8)])
    elif emblem == 'wing': s += f'<circle cx="{ex}" cy="{ey}" r="8" fill="#e8c050" stroke="#8a6010"/><path d="M{ex - 8} {ey} C{ex - 30} {ey - 14} {ex - 40} {ey - 2} {ex - 44} {ey + 6} C{ex - 30} {ey} {ex - 18} {ey + 4} {ex - 8} {ey + 4} Z M{ex + 8} {ey} C{ex + 30} {ey - 14} {ex + 40} {ey - 2} {ex + 44} {ey + 6} C{ex + 30} {ey} {ex + 18} {ey + 4} {ex + 8} {ey + 4} Z" fill="#e8c050" stroke="#8a6010"/>'
    else: s += f'<circle cx="{ex}" cy="{ey}" r="11" fill="#3f8a3a" stroke="#1e4a1a" stroke-width="2"/><path d="M{ex - 5} {ey + 5} L{ex + 5} {ey - 5}" stroke="#bfe8a8" stroke-width="3"/>'
    for x in (-60, 60):   # lanterns hanging from the arch
        a = math.acos(x / ((R + r) / 2)); y0 = cy - r * math.sin(a) + 4
        s += f'<path d="M{x} {y0} L{x} {y0 + 30}" stroke="#2a2a2e" stroke-width="2"/><rect x="{x - 9}" y="{y0 + 30}" width="18" height="24" rx="3" fill="#ffd27a" stroke="#2a2a2e" stroke-width="2.5"/><ellipse cx="{x}" cy="{y0 + 42}" rx="30" ry="24" fill="#ffd27a" opacity=".18"/>'
    if gold: s += f'<path d="M{-R} {cy} A{R} {R} 0 0 1 {R} {cy}" fill="none" stroke="#e8c050" stroke-width="5"/>'
    if moss: s += f'<path d="M{-R + 4} {cy - 10} q14 -30 40 -46 q-10 26 -40 46 Z" fill="#5f8a3a"/>' + ''.join(f'<path d="M{x} {cy - r * math.sin(math.acos(x / r)) + 2} q-3 20 2 34" stroke="#4f7a2e" stroke-width="2" fill="none"/>' for x in (-90, -40, 30, 80))
    return s

ITEMS = [('Wooden Rail Fence (Region 1)', lambda: run(*wood_style()), 'meadow'),
         ('Iron Fence With Embers (Region 2)', lambda: run(*iron_style('#ff9a4a', '#3a3436', glow=True)), 'volcanic_ash'),
         ('Picket Fence (Region 3)', lambda: run(*picket_style(), gate=1), 'beach_sand'),
         ('Snowy Log Fence (Region 4)', lambda: run(*wood_style('#7a5234', snow=True)), 'snow'),
         ('Old Marsh Fence (Region 5)', lambda: run(*wood_style('#5a4a3a', moss=True, crooked=3)), 'marsh'),
         ('City Railing (Region 6)', lambda: run(*iron_style('#c8ccd2')), 'concrete_pavers'),
         ('Sandstone Wall (Region 7)', lambda: run(*wall_style('#d8b478', '#e8c890')), 'desert_sand'),
         ('Marble Balustrade (Region 8)', lambda: run(*wall_style('#f2efe6', '#ebe7dc', gold=True, balusters=True)), 'marble'),
         ('Cable Car Pylon', lambda: f'<g transform="scale(.8)">{pylon()}</g>', 'snow'), ('Rowboat', rowboat, 'reef_water'), ('Sailboat', lambda: f'<g transform="scale(.8)">{sailboat()}</g>', 'reef_water'),
         ('Region Gate (Stone)', lambda: '<g transform="scale(.74)">' + gate_posts('#8a8278', '#a8a094', '#3f8a3a', moss=True) + '</g>', 'dirt_path'),
         ('Region Gate (Desert)', lambda: '<g transform="scale(.74)">' + gate_posts('#d8b478', '#e8c890', '#b8402a', emblem='sun') + '</g>', 'desert_sand'),
         ('Region Gate (Sky)', lambda: '<g transform="scale(.74)">' + gate_posts('#f2efe6', '#ebe7dc', '#2a5ab8', gold=True, emblem='wing') + '</g>', 'marble')]

if __name__ == '__main__':
    out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    defs = DEFS.replace('</defs>', DEFS2 + '</defs>')
    props = [[n, f()] for n, f, _ in ITEMS]
    (out / 'props7.json').write_text(json.dumps({'defs': defs, 'props': props, 'floors': {n: fl for n, _, fl in ITEMS}, 'wide': [n for n, _, _ in ITEMS]}), encoding='utf-8')
    print('ok set 7', len(props))
