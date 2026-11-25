# The gyms and arenas of Region 7 and Region 8, made grand (the owner, 26 Nov 2026: "Region 8 gyms and arena should be
# the grandest, there are lugia statues, pillars etc. Also improve region 7 gym and arena"). Region 8: a marble temple
# hall with a full colonnade, a gold pediment and dome with a floating halo, two Lugia statues on tall plinths; its
# arena ringed with columns, a gold crown round the rim, a great Lugia over the gate. Region 7: desert pylon towers
# carved in bands, a winged sun over the door, palms, braziers, battlements. Lugia is drawn as a marble statue in our
# own hand, recognisable by its shape (long neck, great swept wings with finger feathers, back fins, the dark eye mask,
# the two-finned tail), not traced from any picture.
import math, random
from buildings import sh, uid, T, ST
from buildings25 import KX, KY, box, column, dome, ground_shadow, tex
from temples25 import gold_def, sparkle, brazier, banner
import buildings_e as E
import props6 as P6

MARBLE = '#f2f0ea'
def lugia_statue(x, y, s=1.0, flip=False, G=None):
    """Lugia in white marble, standing on its plinth with its wings raised; (x, y) the plinth's foot. What makes it Lugia:
    the broad wings ending in four long finger feathers, the round head with its pointed snout and dark eye mask, the
    spines down its back, the blue plates on its belly, the long tail ending in two fins."""
    f = -1 if flip else 1
    def P(pts): return 'M' + ' L'.join(f'{x + f * px * s:.1f} {y + py * s:.1f}' for px, py in pts) + ' Z'
    def C(d): return d
    out = box(x - 50 * s, y, 100 * s, 74 * s, 44 * s, '#e8e4da', top='#f4f2ec', side='#c8c4ba')
    if G: out += f'<rect x="{x - 54 * s:.1f}" y="{y - 78 * s:.1f}" width="{108 * s:.1f}" height="{8 * s:.1f}" fill="url(#{G})"/>'
    by = -74; g = uid('lg')
    out += f'<linearGradient id="{g}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="{MARBLE}"/><stop offset="1" stop-color="#c4c8d6"/></linearGradient>'
    st = 'stroke="#7a8098" stroke-width="1.8" stroke-linejoin="round"'; fill = f'url(#{g})'; blue = '#7a90c0'
    def wing(m):   # m = -1 the far wing, 1 the near wing; the arm up to the wrist, four fingers hanging from it
        W = lambda px, py: (m * px, py)
        arm = [W(-14, by - 108), W(-50, by - 160), W(-96, by - 186), W(-138, by - 176), W(-150, by - 150), W(-118, by - 128), W(-60, by - 96)]
        o = f'<path d="{P(arm)}" fill="{fill}" {st}/>'
        for k, (fx, fy) in enumerate(((-156, by - 96), (-140, by - 80), (-120, by - 72), (-98, by - 74))):
            bx = -146 + k * 14; o += f'<path d="{P([W(bx - 8, by - 146 + k * 6), W(fx - 6, fy + 4), W(fx + 4, fy), W(bx + 10, by - 140 + k * 6)])}" fill="{fill}" {st}/>'
            o += f'<path d="{P([W(fx - 5, fy - 6), W(fx - 6, fy + 4), W(fx + 4, fy), W(fx + 4, fy - 10)])}" fill="{blue}" opacity=".85"/>'
        return o
    out += wing(-1)                                                                                                     # the far wing
    out += f'<path d="{P([(12, by - 18), (40, by + 2), (70, by - 2), (86, by - 16), (74, by - 14), (84, by - 30), (60, by - 18), (36, by - 22)])}" fill="{fill}" {st}/>'   # the tail
    out += f'<path d="{P([(74, by - 14), (86, by - 16), (84, by - 30)])}" fill="{blue}"/>'                                 # its fins
    out += f'<path d="{P([(0, by - 6), (-24, by - 28), (-28, by - 72), (-14, by - 112), (10, by - 116), (26, by - 84), (24, by - 40), (12, by - 12)])}" fill="{fill}" {st}/>'   # the body
    out += f'<path d="{P([(2, by - 34), (16, by - 40), (18, by - 84), (4, by - 96), (-10, by - 74)])}" fill="{blue}" opacity=".7"/>'   # belly plates
    for k in range(3): out += f'<path d="{P([(-6 + k * 2, by - 128 - k * 26), (-26 + k * 2, by - 140 - k * 26), (-10 + k * 2, by - 116 - k * 26)])}" fill="{blue}" stroke="#5a6a98" stroke-width="1"/>'   # spines down the back
    out += f'<path d="{P([(-8, by - 108), (-14, by - 150), (-8, by - 186), (10, by - 192), (14, by - 160), (10, by - 112)])}" fill="{fill}" {st}/>'   # the neck
    out += f'<path d="{P([(-6, by - 192), (-14, by - 210), (0, by - 226), (22, by - 226), (44, by - 210), (52, by - 200), (30, by - 194), (12, by - 186)])}" fill="{fill}" {st}/>'   # the head, its snout forward
    out += f'<path d="{P([(2, by - 214), (20, by - 216), (36, by - 206), (24, by - 202), (8, by - 204)])}" fill="#3a4a7a"/>'          # the dark eye mask
    out += f'<circle cx="{x + f * 22 * s:.1f}" cy="{y + (by - 209) * s:.1f}" r="{2.6 * s:.1f}" fill="#ffffff"/>'
    out += f'<path d="{P([(-12, by - 216), (-30, by - 228), (-8, by - 222)])}" fill="{blue}"/>'                             # the spine behind its head
    out += wing(1)                                                                                                      # the near wing
    out += f'<path d="{P([(-14, by - 8), (-20, by + 2), (-4, by + 2)])}" fill="{fill}" {st}/><path d="{P([(10, by - 8), (6, by + 2), (22, by + 2)])}" fill="{fill}" {st}/>'   # feet
    return out

# ---------------------------------------------------------------- Region 8: the Skyhalo Gym, a marble temple
def gym_halo(wt=9):
    import buildings as _BW; wt = _BW.WT or wt
    Wp = wt * T; cx = Wp / 2; d = 1.4 * T; H = 380; G, gdef = gold_def()
    s = gdef + ground_shadow(0, Wp, d, 110)
    for k in range(4): s += box(-40 + k * 16, -k * 12, Wp + 80 - k * 32, 12, d + 40 - k * 8, '#e8e4da', top='#f4f2ec', side='#c8c4ba')   # the stylobate, four broad steps
    base = -48
    s += dome(cx, base - H - 70, Wp * 0.26, '#f4f2ea') + f'<ellipse cx="{cx}" cy="{base - H - 70 - Wp * 0.26 - 50:.0f}" rx="{Wp * 0.2:.0f}" ry="16" fill="none" stroke="#ffe08a" stroke-width="7" opacity=".9"/>'
    s += box(0, base, Wp, H, d, MARBLE, top='#ffffff', side='#d8d4ca')                                              # the hall behind the columns
    g = uid('gw')                                                                                                   # its tall doors of glass and gold
    s += f'<linearGradient id="{g}" x1="0" y1="0" x2=".5" y2="1"><stop offset="0" stop-color="#e8f6ff"/><stop offset="1" stop-color="#6a9ac8"/></linearGradient>'
    s += f'<path d="M{cx - 70} {base} L{cx - 70} {base - 170} Q{cx} {base - 230} {cx + 70} {base - 170} L{cx + 70} {base} Z" fill="url(#{g})" stroke="url(#{G})" stroke-width="8"/><path d="M{cx} {base - 200} L{cx} {base}" stroke="url(#{G})" stroke-width="5"/>'
    # the colonnade: eight fluted columns in front, gold at their capitals
    n = 8
    for k in range(n):
        x = 30 + k * (Wp - 60) / (n - 1)
        if abs(x - cx) < 80: continue
        s += column(x, base, H - 20, 16, MARBLE) + f'<rect x="{x - 22:.0f}" y="{base - H + 6}" width="44" height="8" fill="url(#{G})"/>'
    # the entablature with the name, the pediment with the wing badge
    s += box(-20, base - H + 20, Wp + 40, 54, d + 10, '#f4f2ec', top='#ffffff') + f'<rect x="-20" y="{base - H - 34}" width="{Wp + 40}" height="6" fill="url(#{G})"/>'
    s += f'<text x="{cx}" y="{base - H - 2}" text-anchor="middle" font-family="Georgia, serif" font-weight="700" font-size="34" fill="#b8902a" letter-spacing="4">SKYHALO GYM</text>'
    s += f'<path d="M-24 {base - H - 34} L{cx} {base - H - 150} L{Wp + 24} {base - H - 34} Z" fill="#f4f2ec" stroke="url(#{G})" stroke-width="6"/>'
    s += E.emblem(cx, base - H - 82, 34, 'wing', '#d8f0ff')
    s += ''.join(sparkle(cx + dx, base - H - 150 + dy, 6) for dx, dy in ((-90, -20), (96, -30), (0, -70)))
    # sky-blue banners down the hall, braziers, two Lugia statues on tall plinths at the steps
    for x in (cx - 140, cx + 108): s += banner(x, base - 40, H - 150, '#5aa8e8', G)
    s += brazier(cx - 110, 8, G, 0.9) + brazier(cx + 110, 8, G, 0.9)
    s += lugia_statue(-60, 40, 1.25, False, G) + lugia_statue(Wp + 60, 40, 1.25, True, G)
    for x0 in (-80, Wp + 80): s += f'<ellipse cx="{x0}" cy="{base - H + 60}" rx="54" ry="18" fill="#ffffff" opacity=".85"/><ellipse cx="{x0 + 30}" cy="{base - H + 48}" rx="40" ry="16" fill="#ffffff" opacity=".85"/>'
    return s, Wp, H + 420 + d * KY

# ---------------------------------------------------------------- Region 8: the Cloudtop Arena, ringed with columns
def arena_halo(wt=13, dt=6):
    import buildings as _BW; wt = _BW.WT or wt
    s, Wp, Hp = E.arena(wt, dt, 'halo')
    G, gdef = gold_def(); s = gdef + s
    rx, ry, H = Wp / 2, dt * T * 0.3, 430; cx = Wp / 2; cy = -H - ry
    for k in range(15):   # the colonnade round the wall, gold at the tops
        a = math.pi * (k + 0.5) / 15; x = cx - rx * 1.02 * math.cos(a); yb = cy + H + ry * math.sin(a)
        s += column(x, yb + 4, H - 40, 12, MARBLE) + f'<rect x="{x - 17:.0f}" y="{yb - H + 36:.0f}" width="34" height="7" fill="url(#{G})"/>'
    for k in range(24):   # a gold crown round the rim
        a = math.pi * 2 * k / 24; x, y = cx + rx * 0.99 * math.cos(a), cy + ry * 0.99 * math.sin(a)
        if math.sin(a) > -0.2: s += f'<path d="M{x - 6:.1f} {y:.1f} L{x:.1f} {y - 18:.1f} L{x + 6:.1f} {y:.1f} Z" fill="url(#{G})" stroke="#8a6010" stroke-width="1"/>'
    s += E.sign(cx, cy + H + ry - 150, 'CLOUDTOP ARENA', '#2a2e38', '#f2e6b0', 30)                                # its name, in front of the columns
    s += lugia_statue(cx, cy + H + ry - 260, 1.3, False, G)                                                        # the great Lugia over the gate
    for x in (cx - 150, cx + 150): s += f'<ellipse cx="{x}" cy="{cy + H + ry + 10:.0f}" rx="70" ry="16" fill="#ffffff" opacity=".8"/>'
    return s, Wp, Hp + 200

# ---------------------------------------------------------------- Region 7: pylon towers, the winged sun, palms
def pylon(x0, w, h, base, wall):
    s = f'<path d="M{x0} {base} L{x0 + w * 0.1:.1f} {base - h} L{x0 + w * 0.9:.1f} {base - h} L{x0 + w} {base} Z" fill="{wall}" stroke="#8a6a3a" stroke-width="2"/>'
    s += f'<path d="M{x0 + w} {base} L{x0 + w * 0.9:.1f} {base - h} L{x0 + w * 0.9 + 22:.1f} {base - h - 14} L{x0 + w + 22} {base - 14} Z" fill="{sh(wall, 0.7)}"/>'
    for k in range(1, 6):   # bands of carving
        y = base - h * k / 6; inset = w * 0.1 * k / 6
        s += f'<path d="M{x0 + inset + 6:.1f} {y:.1f} L{x0 + w - inset - 6:.1f} {y:.1f}" stroke="#a8844a" stroke-width="2"/>' + ''.join(f'<rect x="{x0 + inset + 12 + j * 14:.1f}" y="{y + 6:.1f}" width="6" height="10" fill="#a8844a" opacity=".7"/>' for j in range(int((w - 2 * inset - 24) / 14)))
    return s + f'<rect x="{x0 + w * 0.1 - 4:.1f}" y="{base - h - 10:.1f}" width="{w * 0.8 + 8:.1f}" height="12" fill="#c8a468" stroke="#8a6a3a"/>'

def winged_sun(cx, cy, s, G):
    out = f'<circle cx="{cx}" cy="{cy}" r="{18 * s:.0f}" fill="url(#{G})" stroke="#8a6010" stroke-width="2"/>'
    for sg in (-1, 1): out += ''.join(f'<path d="M{cx + sg * 20 * s:.0f} {cy - 6 + k * 6} Q{cx + sg * 60 * s:.0f} {cy - 18 + k * 8} {cx + sg * (110 - k * 16) * s:.0f} {cy - 8 + k * 10}" stroke="{["#2a6aa8", "#c8402a", "#e8b84a"][k]}" stroke-width="{7 * s:.0f}" fill="none" stroke-linecap="round"/>' for k in range(3))
    return out

def palm(x, y, k=0.55):
    return f'<g transform="translate({x} {y}) scale({k})">{P6.date_palm()}</g>'

def gym_dune(wt=9):
    import buildings as _BW; wt = _BW.WT or wt
    s, Wp, Hp = E.gym(wt, 5, 'dune')
    G, gdef = gold_def(); base = -30; H = 300
    s = gdef + pylon(-120, 130, H + 120, 0, '#d8b478') + pylon(Wp - 10, 130, H + 120, 0, '#d8b478') + s
    s += winged_sun(Wp / 2, base - H - 210, 1.0, G)
    s += palm(-170, 30) + palm(Wp + 170, 30) + brazier(-40, 30, G, 0.9) + brazier(Wp + 40, 30, G, 0.9)
    return s, Wp, Hp + 120

def arena_dune(wt=13, dt=6):
    import buildings as _BW; wt = _BW.WT or wt
    s, Wp, Hp = E.arena(wt, dt, 'dune')
    G, gdef = gold_def(); s = gdef + s
    rx, ry, H = Wp / 2, dt * T * 0.3, 430; cx = Wp / 2; cy = -H - ry
    for k in range(20):   # battlements round the rim
        a = math.pi * (k + 0.5) / 20; x = cx - rx * math.cos(a); y = cy + ry * math.sin(a)
        s += f'<rect x="{x - 10:.1f}" y="{y - 22:.1f}" width="20" height="22" fill="#d8b478" stroke="#8a6a3a" stroke-width="1.5"/>'
    gy = cy + H + ry
    s += pylon(cx - 300, 110, 300, gy, '#d8b478') + pylon(cx + 190, 110, 300, gy, '#d8b478') + winged_sun(cx, gy - 330, 1.1, G)
    s += palm(cx - 360, gy + 20, 0.6) + palm(cx + 360, gy + 20, 0.6)
    return s, Wp, Hp + 100
