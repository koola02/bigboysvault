# Anime hair built to hair anatomy (owner, 25 Nov 2026: "Why do their hair didnt follow what we talked about earlier
# regarding hair. They dont look anime and doesnt look like they follow real hair anatomy"). The rules (QC.md, the
# rulebook): hair grows from a part or a whorl and flows over the round of the skull; its volume sits a little off the
# skull (a helmet); the mass is MANY overlapping locks, each wide at the root, tapering to a fine tip with one gentle
# curve, gathered in clumps of different sizes; the outline is made of lock tips all the way round (never a smooth cap
# edge); a darker layer behind, a lighter one in front; flow lines from the part; a broken shine band following the
# head; one hard shadow away from the light (upper left); bangs are clumps from the hairline, swept from the part.
#
# Frames: front/back = the kid head frame (skull centre (200, 106), crown y 44, face x 148-252, ears y 124-158,
# chin 182); side = the profile frame (crown (300, 85), back of the skull x 125, ear (300, 317), nape (276, 412)).
import math
from hair import lock

def L(ls, fill, line, w=1.8):
    return ''.join(f'    <path d="{lock(*k)}" fill="{fill}" stroke="{line}" stroke-width="{w}" stroke-linejoin="round"/>\n' for k in ls)
def P(d, fill, line='none', w=0, extra=''):
    s = f' stroke="{line}" stroke-width="{w}" stroke-linejoin="round" stroke-linecap="round"' if line != 'none' else ' stroke="none"'
    return f'    <path d="{d}" fill="{fill}"{s}{extra}/>\n'
def mirror_x(ls, cx=200):
    return [(2 * cx - k[0], k[1], 180 - k[2], k[3], k[4], -k[5]) for k in ls]
def rnd(i, a=0.0, b=1.0):
    # a fixed "random" per index, so a style always comes out the same
    x = math.sin(i * 12.9898 + 78.233) * 43758.5453
    return a + (x - math.floor(x)) * (b - a)

# ---------------------------------------------------------------- FRONT
LEN_Y = {'short': 150, 'ear': 158, 'chin': 190, 'shoulder': 236, 'long': 330, 'waist': 400}

def _cap(top=42, side_y=132, w=66):
    return (f'M{200 - w} {side_y} C{200 - w - 4} {top + 40} {200 - w * 0.62} {top} 200 {top} C{200 + w * 0.62} {top} {200 + w + 4} {top + 40} {200 + w} {side_y} '
            f'C{200 + w - 12} {side_y - 22} {200 + w * 0.5} {side_y - 40} 200 {side_y - 42} C{200 - w * 0.5} {side_y - 40} {200 - w + 12} {side_y - 22} {200 - w} {side_y} Z')

def _cap_edge(part_x, n=13, top=42, w=66, spiky=0.0, smooth=True):
    """Locks round the cap's outline, tips just out of it, flowing away from the part (and down)."""
    out = []
    for i in range(n):
        t = math.pi * (1.06 + 0.88 * i / (n - 1))          # from the left temple over the top to the right temple
        x = 200 + (w - 7) * math.cos(t); y = 108 + (108 - top - 7) * math.sin(t)
        away = -1 if x < part_x else 1
        tang = math.degrees(math.atan2(math.cos(t) * (108 - top), -math.sin(t) * w))   # the outline's direction
        a = tang if away > 0 else tang + 180
        a = a + (12 if away > 0 else -12)                   # a little down
        if spiky: a = math.degrees(t) * (1 - spiky) + a * spiky * 0 + (math.degrees(t)) * spiky  # radial
        if smooth:
            a = tang + (28 if away > 0 else 180 - 28)
            x = 200 + (w - 9) * math.cos(t); y = 108 + (108 - top - 9) * math.sin(t)
            Ln = 12 + 5 * rnd(i)
        else:
            Ln = 16 + 10 * rnd(i)
        out.append((x, y, a, Ln, 18 + 6 * rnd(i + 3), (0.25 if away > 0 else -0.25)))
    return out

def front(spec, col):
    HR, HRS, HRL, HRH = col
    part = {'c': 200, 'l': 182, 'r': 220, 'none': 200}[spec.get('part', 'c')]
    ln = spec.get('length', 'short'); ly = LEN_Y[ln]
    w = spec.get('vol', 66); top = spec.get('top', 42)
    behind = ''
    out = ''
    # 1. the back of the hair seen round the face (darker): a mass of long locks down to the length, tips at the bottom
    if ly > 170:
        wid = w + (6 if ly < 260 else 12)
        d = f'M{200 - w + 4} 110 C{200 - wid} 150 {200 - wid} {ly - 40} {200 - wid + 6} {ly} L{200 + wid - 6} {ly} C{200 + wid} {ly - 40} {200 + wid} 150 {200 + w - 4} 110 Z'
        tips = [(200 - wid + 10 + k * (2 * wid - 20) / 7, ly - 6, 90 + (k - 3.5) * 3, 18 + 8 * rnd(k + 40), 22, 0.2 * (1 if k % 2 else -1)) for k in range(8)]
        behind += P(d, HRS, HRL, 2.2) + L(tips, HRS, HRL)
        behind += ''.join(f'    <path d="M{200 + s * (w - 14 - 10 * j)} 130 C{200 + s * (wid - 6 - 10 * j)} {(130 + ly) / 2} {200 + s * (wid - 10 - 10 * j)} {ly - 30} {200 + s * (wid - 14 - 10 * j)} {ly - 8}" fill="none" stroke="{HRL}" stroke-width="1.2" opacity=".7"/>\n'
                          for s in (-1, 1) for j in range(2))
    # 2. the cap: outline behind, a ring of locks, then the fill (the outline is made of locks)
    cap = _cap(top, 132, w)
    spiky = spec.get('spiky', 0.0)
    edge = _cap_edge(part, 15, top, w, 0, not spec.get('spikes'))
    rim = f'M{200 - w} 132 C{200 - w - 4} {top + 40} {200 - w * 0.62} {top} 200 {top} C{200 + w * 0.62} {top} {200 + w + 4} {top + 40} {200 + w} 132'
    out += P(rim, 'none', HRL, 4.4) + L(edge, HR, HRL) + P(cap, HR)
    # spikes standing up / swept (Brock, Gary, Tracey, Oak)
    if spec.get('spikes'):
        sp = spec['spikes']
        out = L(sp, HR, HRL, 2) + out
    # 5. side locks over the ears down to the length (clumps; ends as the style says)
    sl = spec.get('sides', 'auto')
    side_y = min(ly, spec.get('side_len', ly)) if ly < 260 else spec.get('side_len', 236)
    if sl != 'none':
        flick = spec.get('flick', 0.0)
        n = 4
        locks = []
        for k in range(n):
            rx = 140 + k * 6; ry = 104 + k * 3
            Ln = (side_y - ry) * (1 - 0.12 * k)
            locks.append((rx, ry, 94 + 3 * k - flick * 8, Ln, 15 - k, 0.12 + flick * (0.5 - 0.1 * k)))
        out += L(locks, HR, HRL) + L(mirror_x(locks), HR, HRL)
        out += ''.join(f'    <path d="M{x} {y + 10} L{x - 1} {y + 10 + (side_y - y) * 0.35}" stroke="{HRH}" stroke-width="1.6" stroke-linecap="round"/>\n' for x, y in ((143, 108), (257, 108)))
    # 6. bangs: clumps from the hairline, swept from the part; longer at the sides; one accent lock
    bk = spec.get('bangs', 'swept'); bl = spec.get('bang_len', 1.0)
    if bk != 'none':
        sweep = {'c': 0, 'l': 1, 'r': -1, 'none': 0}[spec.get('part', 'c')] if bk == 'swept' else 0
        roots = [152 + 12 * k for k in range(9)]
        bangs = []
        for k, x in enumerate(roots):
            edge_k = abs(k - 4) / 4
            base = 80 + (6 if bk == 'spiky' else 0) + 6 * edge_k
            Ln = (22 + 10 * rnd(k + 9)) * bl * (1 + 0.5 * edge_k) * (0.8 if bk == 'spiky' else 1) + 12
            ang = 90 - sweep * 28 + (k - 4) * (3 if bk != 'straight' else 1.5)
            if bk == 'long': Ln *= 1.5
            # keep tips above the eyes (except between them and outside them)
            tip_y = base + Ln * math.sin(math.radians(ang))
            if 158 < x < 242 and not 192 < x + Ln * math.cos(math.radians(ang)) < 208 and tip_y > 110 and bk != 'long':
                Ln *= (110 - base) / max(1, tip_y - base)
            bangs.append((x, base, ang, Ln, 18 + 4 * rnd(k + 2), (0.18 if k % 2 else -0.14) - sweep * 0.12))
        back_row = [(x + 6, b - 2, a, Lg * 0.8, wd, -bd) for x, b, a, Lg, wd, bd in bangs[:-1]]
        out += P('M144 96 C170 80 230 80 256 96 L256 106 C230 100 170 100 144 106 Z', HRS)
        out += L(back_row, HRS, HRL) + L(bangs, HR, HRL)
        out += ''.join(f'    <path d="M{x + 2:.1f} {b + 4:.1f} L{x + 2 + Lg * 0.3 * math.cos(math.radians(a)):.1f} {b + 4 + Lg * 0.3 * math.sin(math.radians(a)):.1f}" stroke="{HRH}" stroke-width="1.4" stroke-linecap="round"/>\n'
                       for x, b, a, Lg, wd, bd in bangs[::3])
    # the crown over the bangs' roots (fill only), so the bangs grow out from under the top of the hair
    out += P(f'M{200 - w + 6} 122 C{200 - w + 2} {top + 40} {200 - w * 0.6} {top + 3} 200 {top + 3} C{200 + w * 0.6} {top + 3} {200 + w - 2} {top + 40} {200 + w - 6} 122 C{200 + w * 0.5} 90 {200 - w * 0.5} 90 {200 - w + 6} 122 Z', HR)
    # 3. the shadow (right side, away from the light) and flow lines from the part over the skull
    out += P(f'M{200 + w * 0.35} {top + 6} C{200 + w * 0.9} {top + 22} {200 + w + 2} {top + 60} {200 + w} 132 C{200 + w - 10} 116 {200 + w - 18} 104 {200 + w * 0.62} 96 C{200 + w * 0.66} 76 {200 + w * 0.56} {top + 22} {200 + w * 0.35} {top + 6} Z', HRS)
    flows = ''
    for j, (ex, ey) in enumerate([(200 - w + 6, 128), (200 - w * 0.62, 96), (200 - w * 0.22, 90), (200 + w * 0.22, 90), (200 + w * 0.62, 96), (200 + w - 6, 128)]):
        if abs(ex - part) < 8: continue
        mx = (part + ex) / 2 + (ex - part) * 0.25
        flows += f'M{part + (ex - part) * 0.08:.1f} {top + 4} Q{mx:.1f} {top + 6 + (ey - top) * 0.2:.1f} {ex:.1f} {ey - 4}'
    out += f'    <path d="{flows}" fill="none" stroke="{HRL}" stroke-width="1.3" opacity=".75"/>\n'
    # the part itself
    if spec.get('part', 'c') != 'none':
        out += f'    <path d="M{part} {top + 2} L{part + (2 if part > 200 else -2)} {top + 22}" stroke="{HRL}" stroke-width="1.6"/>\n'
    # 4. the shine band: broken short arcs following the round of the head
    sh = ''
    for k, (a0, a1) in enumerate(((-2.55, -2.3), (-2.15, -1.85), (-1.7, -1.45))):
        r = 0.78
        x0, y0 = 200 + w * r * math.cos(a0), 108 + (108 - top) * r * math.sin(a0)
        x1, y1 = 200 + w * r * math.cos(a1), 108 + (108 - top) * r * math.sin(a1)
        sh += f'M{x0:.1f} {y0:.1f} Q{(x0 + x1) / 2:.1f} {min(y0, y1) - 4:.1f} {x1:.1f} {y1:.1f} '
    out += f'    <path d="{sh}" fill="none" stroke="{HRH}" stroke-width="4" stroke-linecap="round"/>\n'
    return {'front_behind': behind, 'front': out}

# ---------------------------------------------------------------- BACK
def back(spec, col):
    HR, HRS, HRL, HRH = col
    ln = spec.get('length', 'short'); ly = max(LEN_Y[ln], 166)
    w = spec.get('vol', 66) + 2; top = spec.get('top', 42)
    wid = w + (0 if ly < 200 else 8 if ly < 260 else 14)
    # the mass (darker), its bottom kept above the lock tips; outlined only round the top and sides
    bot = ly - 34
    d = (f'M{200 - w} 100 C{200 - w} {top + 20} {200 - w * 0.6} {top} 200 {top} C{200 + w * 0.6} {top} {200 + w} {top + 20} {200 + w} 100 '
         f'C{200 + wid} {(100 + bot) / 2} {200 + wid - 2} {bot - 10} {200 + wid - 10} {bot} C{200 + wid * 0.4} {bot - 10} {200 - wid * 0.4} {bot - 10} {200 - wid + 10} {bot} '
         f'C{200 - wid + 2} {bot - 10} {200 - wid} {(100 + bot) / 2} {200 - w} 100 Z')
    rim = f'M{200 - wid + 10} {bot} C{200 - wid} {(100 + bot) / 2} {200 - w} 100 {200 - w} 100 C{200 - w} {top + 20} {200 - w * 0.6} {top} 200 {top} C{200 + w * 0.6} {top} {200 + w} {top + 20} {200 + w} 100 C{200 + wid} {(100 + bot) / 2} {200 + wid - 10} {bot} {200 + wid - 10} {bot}'
    out = ''
    if spec.get('spikes'):
        out += L(spec['spikes'], HR, HRL, 2)
    out += P(rim, 'none', HRL, 4.4) + P(d, HRS)
    # three layers of locks falling almost straight from the crown, each overlapping its neighbours; drawn from the
    # lowest-starting layer up, so each layer hangs over the roots of the one below; the tips end the hair
    rows = 3
    for r in reversed(range(rows)):
        y0 = top + 16 + r * 26
        n = 6 + r
        half = (w - 4) + (wid - w) * (0.4 + 0.3 * r)
        wd = 2 * half / n * 1.55
        lk = []
        for k in range(n):
            u = (k - (n - 1) / 2) / ((n - 1) / 2)
            x = 200 + u * (half - wd * 0.62)
            Ln = (ly - y0) * (1.0 - 0.06 * abs(u)) - 10 * rnd(k + r * 10) + (6 if r == 0 else 0)
            lk.append((x, y0, 90 + u * 9, Ln, wd, 0.12 * (1 if (k + r) % 2 else -1)))
        out += L(lk, HRS if r == rows - 1 else HR, HRL)
    # the crown over the top layer's roots (fill only), the whorl, the shadow side, the shine band
    out += P(f'M{200 - w + 3} 98 C{200 - w + 3} {top + 22} {200 - w * 0.6} {top + 2} 200 {top + 2} C{200 + w * 0.6} {top + 2} {200 + w - 3} {top + 22} {200 + w - 3} 98 C{200 + w * 0.5} {top + 38} {200 - w * 0.5} {top + 38} {200 - w + 3} 98 Z', HR)
    out += P(f'M{200 + w * 0.42} {top + 6} C{200 + w * 0.85} {top + 20} {200 + w - 2} {top + 40} {200 + w - 3} 98 C{200 + w * 0.75} {top + 42} {200 + w * 0.6} {top + 30} {200 + w * 0.42} {top + 6} Z', HRS, extra=' opacity=".8"')
    out += f'    <path d="M{200 - w * 0.4} {top + 30} Q200 {top + 18} {200 + w * 0.4} {top + 30} M{200 - w * 0.62} 80 Q200 {top + 34} {200 + w * 0.62} 80" fill="none" stroke="{HRL}" stroke-width="1.2" opacity=".7"/>\n'
    out += f'    <path d="M196 {top + 14} q4 -6 8 0 q-4 5 -8 0" fill="none" stroke="{HRL}" stroke-width="1.4"/>\n'
    out += f'    <path d="M{200 - w * 0.55} {top + 22} Q{200 - w * 0.35} {top + 12} {200 - w * 0.12} {top + 10} M{200 + w * 0.08} {top + 10} Q{200 + w * 0.3} {top + 12} {200 + w * 0.48} {top + 20}" fill="none" stroke="{HRH}" stroke-width="4" stroke-linecap="round"/>\n'
    return {'back': out}

# ---------------------------------------------------------------- SIDE (profile frame)
SIDE_HELMET = ('M440 206 C446 150 400 78 300 70 C200 66 112 138 112 250 C112 322 152 380 214 404 C240 412 268 414 290 406 '
               'C284 390 280 370 280 350 C278 330 278 312 282 298 L290 312 L296 292 L306 314 L312 290 L322 306 L328 284 '
               'L334 318 L340 300 L346 342 L351 318 L357 330 C360 296 366 256 374 218 L440 206 Z')
SIDE_RING = [(130, 236, 200, 44, 34, -0.2), (124, 262, 192, 54, 38, -0.25), (124, 290, 184, 60, 38, -0.3), (130, 318, 172, 58, 38, -0.3),
             (142, 344, 160, 54, 36, -0.3), (160, 366, 146, 50, 34, -0.3), (184, 384, 130, 44, 32, -0.28), (212, 396, 116, 38, 30, -0.22),
             (244, 402, 104, 30, 26, -0.18), (150, 186, 214, 40, 34, -0.15), (190, 130, 234, 36, 34, -0.1), (246, 96, 250, 32, 32, -0.08), (306, 84, 268, 26, 28, -0.05)]
SIDE_LY = {'short': 400, 'ear': 420, 'chin': 470, 'shoulder': 600, 'long': 820, 'waist': 960}

def side(spec, col):
    HR, HRS, HRL, HRH = col
    ln = spec.get('length', 'short'); ly = SIDE_LY[ln]
    soft = spec.get('soft', not spec.get('side_spikes'))
    ring = [(x, y, a, Lg * (0.6 if soft else 1), wd * (1.2 if soft else 1), b * (1.3 if soft else 1)) for x, y, a, Lg, wd, b in SIDE_RING]
    out_back = ''
    out = ''
    # long hair hangs behind the back: a mass of long locks from the nape down, tips at the end
    if ly > 470:
        d = f'M150 300 C120 {300 + (ly - 300) * 0.4} 118 {ly - 120} 140 {ly} L290 {ly} C300 {ly - 160} 298 {420 + (ly - 420) * 0.3} 292 410 Z'
        hang = [(150 + k * 22, ly - 20, 92 + (k - 3) * 4, 40 + 20 * rnd(k + 60), 34, 0.25 * (1 if k % 2 else -1)) for k in range(7)]
        out_back += P(d, 'none', HRL, 8) + L(hang, HRS, HRL, 4) + P(d, HRS)
        out_back += f'    <path d="M176 330 C164 {ly * 0.6:.0f} 166 {ly - 80} 172 {ly - 20} M220 360 C214 {ly * 0.6:.0f} 218 {ly - 80} 226 {ly - 20} M262 400 C262 {ly * 0.6:.0f} 266 {ly - 80} 270 {ly - 20}" fill="none" stroke="{HRL}" stroke-width="3" opacity=".7"/>\n'
    if spec.get('side_spikes'):
        out += L(spec['side_spikes'], HR, HRL, 4)
    out += P(SIDE_HELMET, 'none', HRL, 9) + L(ring, HR, HRL, 4) + P(SIDE_HELMET, HR)
    out += P('M160 270 C164 324 196 372 252 396 C226 396 190 380 168 348 C150 320 148 292 160 270 Z', HRS)
    # flow lines from the part (on top) back and down over the skull
    out += ('    <path d="M380 96 C300 92 220 130 170 220 M396 120 C320 120 250 170 214 260 M410 150 C350 160 290 220 262 300 '
            f'M366 90 C290 76 200 100 150 170" fill="none" stroke="{HRL}" stroke-width="3" opacity=".75"/>\n')
    out += f'    <path d="M220 104 C250 92 286 88 318 92 M196 120 C186 128 178 138 172 150" fill="none" stroke="{HRH}" stroke-width="9" stroke-linecap="round"/>\n'
    # sideburn locks in front of the ear, down to the length (short hair to the ear; longer hair past the jaw)
    sb_len = {'short': 80, 'ear': 110, 'chin': 150, 'shoulder': 200, 'long': 220, 'waist': 230}[ln]
    out += L([(352, 236, 96, sb_len, 34, 0.12), (366, 232, 92, sb_len * 0.8, 30, -0.12), (340, 240, 100, sb_len * 0.9, 30, 0.15)], HR, HRL, 4)
    # bangs forward over the forehead, clumps, tips above the eye
    bl = spec.get('bang_len', 1.0)
    out += L([(398, 214, 84, 46 * bl, 32, 0.25), (414, 212, 76, 44 * bl, 30, -0.2), (428, 210, 66, 40 * bl, 26, 0.22), (440, 212, 54, 34 * bl, 22, -0.15),
              (452, 214, 44, 26 * bl, 18, 0.1)], HR, HRL, 4)
    out += f'    <path d="M404 222 L400 246 M424 218 L424 236" stroke="{HRH}" stroke-width="4" stroke-linecap="round"/>\n'
    return {'side_behind': out_back, 'side': out}
