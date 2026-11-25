# The cast generator, part 1: bodies and clothes in four views (front, side, back, running), built on the anatomy rig
# (rig.py) with the rules in QC.md, the same way Ash and Serena were built. A character is a dict (cast_chars.py):
# its build (proportions), skin, clothes, pose; heads and hair come from cast_heads.py.
# Frame: 400 x 830 (running: 480 wide), crown y 52, soles y 800; light from the upper left, one hard shadow.
import math, re
from rig import limb, strip, across, point_on, angle_pt, smooth, _sub, _add, _mul, _len

G = 'stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"'

def mirror(d, cx=200):
    out, xy = [], 0
    for t in re.findall(r'[A-Za-z]|-?\d+\.?\d*', d):
        if t.isalpha(): out.append(t); xy = 0
        else:
            v = float(t)
            if xy == 0: v = 2 * cx - v
            out.append(f'{v:g}'); xy ^= 1
    return ' '.join(out)

def P(pts):
    return ' '.join(f'{x:.1f} {y:.1f}' for x, y in pts)

# ---------------------------------------------------------------- builds (proportions by the rulebook)
BUILDS = {
    #          head  legs   shoulder waist hip  arm   leg   neck  chest-depth
    'boy':    dict(H=130, legf=0.47, sw=54, ww=40, hw=44, af=1.0, lf=1.0, nw=12, dp=1.0),
    'girl':   dict(H=130, legf=0.48, sw=50, ww=36, hw=44, af=0.93, lf=0.95, nw=11, dp=0.95),
    'teen_m': dict(H=116, legf=0.49, sw=64, ww=46, hw=48, af=1.12, lf=1.12, nw=14, dp=1.1),
    'man':    dict(H=106, legf=0.50, sw=70, ww=50, hw=50, af=1.2, lf=1.22, nw=15, dp=1.2),
    'woman':  dict(H=104, legf=0.52, sw=56, ww=29, hw=60, af=1.0, lf=1.1, nw=12, dp=1.0, fem=1),
    'old_m':  dict(H=108, legf=0.48, sw=68, ww=58, hw=54, af=1.2, lf=1.22, nw=15, dp=1.3),
}
def skel(b):
    B = dict(BUILDS[b]); H = B['H']
    B['chin'] = 52 + H; B['nb'] = B['chin'] + 0.2 * H; B['sh'] = B['chin'] + 0.3 * H
    B['hip'] = 800 - B['legf'] * 748; B['waist'] = B['hip'] - 0.6 * H * (1.1 if H < 120 else 1)
    B['knee'] = B['hip'] + (760 - B['hip']) * 0.5; B['ank'] = 760
    B['ua'] = (B['hip'] - B['sh']) * 0.46; B['fa'] = (B['hip'] - B['sh']) * 0.42
    B['s'] = H / 130
    return B

def legp(lf, out=True, fem=False):
    base = [(0, 23), (0.2, 20), (0.47, 13), (0.53, 13), (0.63, 15), (0.82, 10.5), (0.95, 8.2), (1, 8)] if out else \
           [(0, 21), (0.2, 17), (0.47, 12), (0.53, 12), (0.65, 13.5), (0.83, 9.5), (1, 7.5)]
    # a woman's thighs fuller at the top (the hips carry down into them)
    k = (lambda t: 1 + (0.2 if out else 0.12) * max(0, 1 - t / 0.42)) if fem else (lambda t: 1)
    return [(t, r * lf * k(t)) for t, r in base]
def armp(af):
    return ([(0, 13.5 * af), (0.2, 13 * af), (0.6, 11.5 * af), (1, 10 * af)],
            [(0, 10.5 * af), (0.28, 11.5 * af), (0.8, 8.6 * af), (1, 7.8 * af)],
            [(0, 10 * af), (0.28, 11 * af), (0.8, 8.2 * af), (1, 7.4 * af)])
def grow(prof, d):
    return [(t, r + d) for t, r in prof]

# ---------------------------------------------------------------- small parts
def hand(W, deg, c, kind='relaxed', glove=None, scale=1.0):
    """A hand at the wrist W, the forearm pointing `deg`. Local frame: fingers along -y, thumb on +x."""
    sk, line = (glove, c['gl_line']) if glove else (c['skin'], c['skin_l'])
    rot = deg + 90
    if kind == 'open':
        body = ''.join(f'<path d="M{x - 2.6} -21 L{x - 2.6} {-21 - L + 2.6} A2.6 2.6 0 0 1 {x + 2.6} {-21 - L + 2.6} L{x + 2.6} -21 Z"/>'
                       for x, L in ((-7.4, 15), (-2.4, 18), (2.6, 19), (7.6, 16)))
        body += '<path d="M-9.5 0 C-11 -7 -11 -15 -10 -22 L10.5 -22 C11.5 -15 11 -7 9.5 0 Z"/><path d="M8 -6 C12 -9 16 -14 18 -19 C19.5 -22 16.5 -24 14.5 -21 C12.5 -17 10 -14 7 -13 Z"/>'
    elif kind == 'fist':
        body = '<path d="M-10 0 C-12 -8 -12 -18 -9 -24 C-4 -28 6 -28 10 -24 C12 -18 12 -8 10 0 Z"/><path d="M-9 -16 L9 -16 M-9 -9 L9 -9" fill="none" stroke-width="1"/>'
    else:
        body = '<path d="M-9.5 -20 C-10 -28 -8 -34 -2 -35 C6 -36 10 -30 9.5 -20 Z"/><path d="M-9.5 0 C-11 -7 -11 -14 -10 -21 L10 -21 C11 -14 11 -7 9.5 0 Z"/><path d="M8 -5 C12 -8 14 -13 13 -18 C12 -21 9 -20 8.5 -17 C8 -13 7 -11 5 -10 Z"/><path d="M-4 -24 C-4 -28 -3 -31 -1 -33 M2 -24 C2 -28 3 -31 5 -32" fill="none" stroke-width="1"/>'
    return (f'    <g transform="translate({W[0]:.1f} {W[1]:.1f}) rotate({rot:.1f}) scale({1.3 * scale:.2f})" fill="{sk}" stroke="{line}" '
            f'stroke-width="1.8" stroke-linejoin="round">{body}</g>\n')

def skin_arm(S, E, W, c, B, shade='right', gl=None):
    UP, FO, FI = armp(B['af'])
    sk, sks, skl = c['skin'], c['skin_s'], c['skin_l']
    out = f'    <path d="{limb([S, E], UP, UP, cap_start=0.6, cap_end=0.5)}" fill="{sk}" stroke="{skl}"/>\n'
    out += f'    <path d="{limb([E, W], FO, FI, cap_start=0.5, cap_end=0.2)}" fill="{gl[0] if gl else sk}" stroke="{gl[2] if gl else skl}"/>\n'
    out += f'    <path d="{strip([S, E], UP, UP, shade, 0.34)}" fill="{sks}" stroke="none"/>\n'
    out += f'    <path d="{strip([E, W], FO, FI, shade, 0.34)}" fill="{gl[1] if gl else sks}" stroke="none"/>\n'
    return out

def sleeve(S, E, W, kind, col, B, shade='right'):
    """short: wide over the top of the upper arm; long: loose to the wrist with a cuff; elbow folds."""
    UP, FO, FI = armp(B['af'])
    f, fs, fl = col
    if kind == 'short':
        s1 = _add(S, _mul(_sub(E, S), 0.6))
        pr = [(0, 14 * B['af'] + 9), (0.5, 13 * B['af'] + 9), (1, 12.5 * B['af'] + 9)]
        out = f'    <path d="{limb([S, s1], pr, pr, cap_start=0.45, cap_end=0)}" fill="{f}" stroke="{fl}"/>\n'
        out += f'    <path d="{strip([S, s1], pr, pr, shade, 0.4)}" fill="{fs}" stroke="none"/>\n'
        out += f'    <path d="{across([S, s1], 0.5, pr, pr, 4, (0.8, 0.5))}" fill="none" stroke="{fl}" stroke-width="1.4"/>\n'
        return out
    if kind == 'long':
        pu = grow(UP, 6); pf = grow(FO, 6); pi = grow(FI, 6)
        prof_l = [(t / 2, r) for t, r in pu] + [(0.5 + t / 2, r) for t, r in pf]
        prof_r = [(t / 2, r) for t, r in pu] + [(0.5 + t / 2, r) for t, r in pi]
        w0 = _add(W, _mul(_sub(E, W), 0.08))
        out = f'    <path d="{limb([S, E, w0], prof_l, prof_r, cap_start=0.45, cap_end=0)}" fill="{f}" stroke="{fl}"/>\n'
        out += f'    <path d="{strip([S, E, w0], prof_l, prof_r, shade, 0.38)}" fill="{fs}" stroke="none"/>\n'
        out += f'    <path d="{across([S, E, w0], 0.47, prof_l, prof_r, 4, (0.7, 0.3))} {across([S, E, w0], 0.55, prof_l, prof_r, 4, (0.3, 0.7))}" fill="none" stroke="{fl}" stroke-width="1.4"/>\n'
        out += f'    <path d="{across([S, E, w0], 0.96, prof_l, prof_r, 0, (1, 1))}" fill="none" stroke="{fl}" stroke-width="1.6"/>\n'
        return out
    return ''

# ---------------------------------------------------------------- shoes / boots / legwear (front, back, side)
def shoe_front(ax, ay, c, turn=0):
    kind = c['shoes']; f, fs, fl, sole = c['shoe']
    if kind == 'sneaker':
        return f'''    <g transform="rotate({turn} {ax} {ay})" stroke="{fl}" {G}>
      <path d="M{ax-20} {ay-8} C{ax-24} {ay+8} {ax-28} {ay+22} {ax-28} {ay+32} C{ax-28} {ay+42} {ax-16} {ay+46} {ax+2} {ay+46} C{ax+20} {ay+46} {ax+30} {ay+42} {ax+28} {ay+32} C{ax+27} {ay+22} {ax+24} {ay+8} {ax+20} {ay-8} Z" fill="{f}"/>
      <path d="M{ax+6} {ay-6} C{ax+16} {ay+10} {ax+26} {ay+24} {ax+28} {ay+34} C{ax+28} {ay+42} {ax+20} {ay+46} {ax+4} {ay+46} C{ax+16} {ay+36} {ax+14} {ay+18} {ax+6} {ay-6} Z" fill="{fs}" stroke="none"/>
      <path d="M{ax-29} {ay+36} C{ax-18} {ay+44} {ax+20} {ay+44} {ax+29} {ay+36} L{ax+30} {ay+44} C{ax+22} {ay+52} {ax-20} {ay+52} {ax-30} {ay+44} Z" fill="{sole}" stroke="#6a7390"/>
      <path d="M{ax-8} {ay-6} L{ax+8} {ay-6} L{ax+9} {ay+22} L{ax-9} {ay+22} Z" fill="{fs}" stroke-width="1.6"/>
      <path d="M{ax-8} {ay+2} L{ax+8} {ay+8} M{ax+8} {ay+2} L{ax-8} {ay+8} M{ax-8} {ay+12} L{ax+8} {ay+18} M{ax+8} {ay+12} L{ax-8} {ay+18}" fill="none" stroke="#eef0f4" stroke-width="1.6"/>
    </g>
'''
    # boots and shoes: rounded toe, low heel, dark sole
    top = {'boot': -28, 'shoe': -4}.get(kind, -28)
    return f'''    <g transform="rotate({turn} {ax} {ay})" stroke="{fl}" {G}>
      <path d="M{ax-14} {ay+top} C{ax-15} {ay-10} {ax-17} {ay+8} {ax-20} {ay+22} C{ax-22} {ay+34} {ax-15} {ay+38} {ax} {ay+38} C{ax+15} {ay+38} {ax+22} {ay+34} {ax+20} {ay+22} C{ax+17} {ay+8} {ax+15} {ay-10} {ax+14} {ay+top} Z" fill="{f}"/>
      <path d="M{ax+6} {ay+top+2} C{ax+9} {ay-6} {ax+12} {ay+12} {ax+12} {ay+24} C{ax+12} {ay+32} {ax+8} {ay+36} {ax+2} {ay+38} C{ax+15} {ay+38} {ax+22} {ay+34} {ax+20} {ay+22} C{ax+17} {ay+8} {ax+15} {ay-10} {ax+14} {ay+top} Z" fill="{fs}" stroke="none"/>
      <path d="M{ax-20} {ay+33} C{ax-12} {ay+40} {ax+12} {ay+40} {ax+20} {ay+33} L{ax+21} {ay+39} C{ax+12} {ay+46} {ax-12} {ay+46} {ax-21} {ay+39} Z" fill="{sole}"/>
      <path d="M{ax-10} {ay+22} Q{ax-8} {ay+28} {ax-3} {ay+31}" fill="none" stroke="#ffffff" stroke-opacity=".35" stroke-width="2"/>
    </g>
'''

def shoe_back(ax, ay, c, turn=0):
    kind = c['shoes']; f, fs, fl, sole = c['shoe']
    return f'''    <g transform="rotate({turn} {ax} {ay})" stroke="{fl}" {G}>
      <path d="M{ax-17} {ay-14} L{ax+17} {ay-14} C{ax+21} {ay+6} {ax+21} {ay+24} {ax+18} {ay+36} C{ax+10} {ay+44} {ax-10} {ay+44} {ax-18} {ay+36} C{ax-21} {ay+24} {ax-21} {ay+6} {ax-17} {ay-14} Z" fill="{f}"/>
      <path d="M{ax+5} {ay-14} L{ax+17} {ay-14} C{ax+21} {ay+6} {ax+21} {ay+24} {ax+18} {ay+36} C{ax+14} {ay+40} {ax+10} {ay+42} {ax+5} {ay+43} Z" fill="{fs}" stroke="none"/>
      <path d="M{ax-19} {ay+32} C{ax-10} {ay+40} {ax+10} {ay+40} {ax+19} {ay+32} L{ax+19} {ay+42} C{ax+10} {ay+48} {ax-10} {ay+48} {ax-19} {ay+42} Z" fill="{sole}" stroke="{'#6a7390' if kind == 'sneaker' else fl}"/>
    </g>
'''

def shoe_side(ax, ay, c, ang=0, dark=False):
    kind = c['shoes']; f, fs, fl, sole = c['shoe']
    if dark: f, fs = fs, fl
    if kind == 'sneaker':
        return f'''    <g transform="translate({ax - 212:.1f} {ay - 762:.1f}) rotate({ang:.1f} 212 762)" {G} stroke="{fl}">
      <path d="M188 760 L234 756 C248 764 260 772 270 782 C276 790 272 800 262 802 L188 802 C180 800 178 790 180 780 Z" fill="{f}"/>
      <path d="M236 758 C250 766 262 774 270 782 C276 790 272 800 262 802 L246 802 C254 792 250 776 236 758 Z" fill="{fs}" stroke="none"/>
      <path d="M178 796 L272 796 C276 802 272 810 264 810 L184 810 C178 810 176 802 178 796 Z" fill="{sole}" stroke="#6a7390"/>
      <path d="M216 760 L228 768 M222 757 L236 766 M229 759 L242 769" fill="none" stroke="#eef0f4" stroke-width="1.6"/>
    </g>
'''
    top = 722 if kind == 'boot' else 752
    return f'''    <g transform="translate({ax - 212:.1f} {ay - 762:.1f}) rotate({ang:.1f} 212 762)" {G} stroke="{fl}">
      <path d="M192 {top} L230 {top} C232 744 234 756 240 766 C256 772 268 780 270 792 C270 800 264 804 256 804 L190 804 C184 802 182 794 184 784 C186 760 190 740 192 {top} Z" fill="{f}"/>
      <path d="M222 {top} L230 {top} C232 744 234 756 240 766 C256 772 268 780 270 792 C270 800 264 804 256 804 L244 804 C252 790 246 776 234 768 C226 752 224 736 222 {top} Z" fill="{fs}" stroke="none"/>
      <path d="M184 798 L270 798 C272 804 268 810 262 810 L188 810 C182 810 182 802 184 798 Z" fill="{sole}"/>
      <path d="M186 804 L200 804 L200 812 L186 812 Z" fill="{sole}"/>
    </g>
'''

LEGWEAR_TOP = {'socks': 0.9, 'knee': 0.62, 'over_knee': 0.44, 'thigh': 0.3, 'tights': -0.05, 'boot_knee': 0.6, 'boot_thigh': 0.3}

def bare_leg(bones, c, B, outer_left, wear=None, wear_col=None, shade='right'):
    """A bare leg (anime shapes), with socks / stockings over part of it (clipped from `wear` t down)."""
    L, R = (legp(B['lf'], True, B.get('fem')), legp(B['lf'], False, B.get('fem'))) if outer_left else (legp(B['lf'], False, B.get('fem')), legp(B['lf'], True, B.get('fem')))
    out = f'    <path d="{limb(bones, L, R, cap_start=0.2, cap_end=0)}" fill="{c["skin"]}" stroke="{c["skin_l"]}"/>\n'
    out += f'    <path d="{strip(bones, L, R, shade, 0.34)}" fill="{c["skin_s"]}" stroke="none"/>\n'
    if wear is not None:
        t0 = LEGWEAR_TOP[wear]; f, fs, fl = wear_col
        SL, SR = grow(L, 1.4), grow(R, 1.4)
        pts = [p for p in [point_on(bones, max(t0, 0))[0]]]
        cut = pts[0][1]
        cid = f'w{int(bones[0][0])}{int(bones[0][1])}{int(bones[2][0])}'
        out += f'    <clipPath id="{cid}"><rect x="-200" y="{cut:.1f}" width="900" height="400"/></clipPath>\n'
        out += f'    <g clip-path="url(#{cid})"><path d="{limb(bones, SL, SR, cap_start=0.2, cap_end=0)}" fill="{f}" stroke="{fl}"/>'
        out += f'<path d="{strip(bones, SL, SR, shade, 0.36)}" fill="{fs}" stroke="none"/></g>\n'
        if t0 > 0:
            out += f'    <path d="{across(bones, t0 + 0.012, SL, SR, 2, (1.02, 1.02))}" fill="none" stroke="{fl}" stroke-width="4.5"/>\n'
    return out

# ---------------------------------------------------------------- bottoms (trousers, jeans, shorts, skirts) - front/back
def trousers(bones, c, B, kind, shade='right', side_view=False):
    f, fs, fl = c['bottom']
    lf = B['lf']
    if kind == 'jeans': L = R = [(0, 36 * lf), (0.5, 31 * lf), (0.95, 29 * lf), (1, 30 * lf)]
    else: L = R = [(0, 33 * lf), (0.5, 26 * lf), (0.95, 23 * lf), (1, 24 * lf)]
    if B.get('fem'): L = R = [(0, L[0][1] * 1.14), (0.3, L[0][1] * 0.98)] + L[1:]
    out = f'    <path d="{limb(bones, L, R, cap_start=0.3, cap_end=0)}" fill="{f}" stroke="{fl}"/>\n'
    out += f'    <path d="{strip(bones, L, R, shade, 0.36)}" fill="{fs}" stroke="none"/>\n'
    kt = 0.5
    out += f'    <path d="{across(bones, kt - 0.02, L, R, 5, (0.8, 0.5))} {across(bones, kt + 0.04, L, R, 5, (0.75, 0.45))}" fill="none" stroke="{fl}" stroke-width="1.4"/>\n'
    out += f'    <path d="{across(bones, 0.93, L, R, -3, (0.9, 0.9))}" fill="none" stroke="{fl}" stroke-width="1.3"/>\n'
    return out

def shorts_leg(bones, c, B, length=0.3, shade='right', col=None):
    f, fs, fl = col or c['bottom']
    a = bones[0]; b = point_on(bones, length)[0]
    pr = [(0, 32 * B['lf']), (1, 29 * B['lf'])]
    out = f'    <path d="{limb([a, b], pr, pr, cap_start=0.3, cap_end=0)}" fill="{f}" stroke="{fl}"/>\n'
    out += f'    <path d="{strip([a, b], pr, pr, shade, 0.36)}" fill="{fs}" stroke="none"/>\n'
    out += f'    <path d="{across([a, b], 0.96, pr, pr, 2, (1, 1))}" fill="none" stroke="{fl}" stroke-width="1.6"/>\n'
    return out

def seat_front(B, c, top):
    f, fs, fl = c['bottom']; hw = B['hw']; hip = B['hip']
    return (f'    <path d="M{200 - hw - 2:.1f} {top:.1f} Q200 {top + 6:.1f} {200 + hw + 2:.1f} {top:.1f} L{200 + hw + 4:.1f} {hip + 8:.1f} '
            f'C{200 + hw - 6:.1f} {hip + 26:.1f} 216 {hip + 30:.1f} 200 {hip + 30:.1f} C184 {hip + 30:.1f} {200 - hw + 6:.1f} {hip + 26:.1f} {200 - hw - 4:.1f} {hip + 8:.1f} Z" fill="{f}" stroke="{fl}"/>\n'
            f'    <path d="M{200 + hw * 0.4:.1f} {top + 4:.1f} L{200 + hw + 2:.1f} {top:.1f} L{200 + hw + 4:.1f} {hip + 8:.1f} C{200 + hw - 2:.1f} {hip + 20:.1f} {200 + hw * 0.6:.1f} {hip + 26:.1f} {200 + hw * 0.4:.1f} {hip + 28:.1f} Z" fill="{fs}" stroke="none"/>\n')

def skirt_front(B, c, top, hem, flare=1.25, col=None, pleats=True):
    f, fs, fl = col or c['bottom']; hw = B['hw']
    w0, w1 = hw + 2, hw * flare + 6
    d = (f'M{200 - w0:.1f} {top:.1f} Q200 {top + 6:.1f} {200 + w0:.1f} {top:.1f} L{200 + w1:.1f} {hem:.1f} '
         f'Q200 {hem + 10:.1f} {200 - w1:.1f} {hem:.1f} Z')
    out = f'    <path d="{d}" fill="{f}" stroke="{fl}"/>\n'
    out += f'    <path d="M{200 + w0 * 0.45:.1f} {top + 3:.1f} L{200 + w0:.1f} {top:.1f} L{200 + w1:.1f} {hem:.1f} Q{200 + w1 * 0.8:.1f} {hem + 4:.1f} {200 + w1 * 0.55:.1f} {hem + 6:.1f} Z" fill="{fs}" stroke="none"/>\n'
    if pleats:
        out += ''.join(f'    <path d="M{200 + k * w0 * 0.5:.1f} {top + 8:.1f} L{200 + k * w1 * 0.55:.1f} {hem + 5:.1f}" fill="none" stroke="{fl}" stroke-width="1.3"/>\n' for k in (-1, 0, 1))
    return out

# ---------------------------------------------------------------- tops (front / back): a torso outline through points
def torso_front(B, top, hem, loose=6, crop=False, back=False, flare=0):
    """Points round a top's outline, front view, through neck, shoulders, armpits, waist and hem."""
    sw, ww, hw, nw = B['sw'] + loose * 0.4, B['ww'] + loose, B['hw'] + loose, B['nw'] + 4
    sh, wa = B['sh'], B['waist']
    hemw = ww if crop else (ww + (hw - ww) * min(1, max(0, (hem - wa) / max(1, B['hip'] - wa))) + 2 + flare)
    neck_y = B['nb'] - 6
    mid = [(200 - (sw * 0.55 + ww * 0.45) + 2, sh + 0.82 * B['H'])] if B.get('fem') and hem > sh + 0.95 * B['H'] else []
    L = [(200 - nw, neck_y), (200 - sw * 0.6, sh - 4), (200 - sw - 2, sh + 4), (200 - sw + 2, sh + 0.45 * B['H'])] + mid + [
         (200 - ww - 1, min(wa, hem - 10)), (200 - hemw + 0.5, hem - 9), (200 - hemw, hem), (200 - hemw + 8, hem + 1)]
    R = [(400 - x, y) for x, y in L][::-1]
    pts = L + [(200, hem + 3)] + R + [(200, neck_y + (2 if back else 10))]
    return smooth(pts)

