# The cast generator, part 2: assembling a character in four views. Drawing order follows QC.md (things behind
# first; the neck behind the collar; sleeves over arm roots; hands last; the head over the neck).
import math
from rig import limb, strip, across, point_on, angle_pt, _sub, _add, _mul, _len
from cast_body import (G, P, mirror, skel, legp, armp, grow, hand, skin_arm, sleeve, shoe_front, shoe_back, shoe_side,
                       bare_leg, trousers, shorts_leg, seat_front, skirt_front, torso_front, LEGWEAR_TOP)
import cast_heads as HD

def col3(c, k):
    return c[k]

# ---------------------------------------------------------------- shared clothing helpers
def top_hem(c, B, which='top'):
    g = c[which]; h = g.get('hem', 'hip')
    v = _hem(g, h, B)
    # a top that is not cropped always reaches below the waistband (no gap at the waist)
    if which == 'top' and h != 'crop' and not c.get('midriff') and c.get('bottom_kind') != 'none':
        v = max(v, bottom_top(B) + 10)
    return v

def _hem(g, h, B):
    return {'crop': B['waist'] - 0.32 * B['H'], 'waist': B['waist'] + 6, 'hip': B['hip'] - 4, 'low': B['hip'] + 22,
            'thigh': B['hip'] + 0.55 * B['H'], 'knee': B['knee'] - 10, 'calf': B['knee'] + 40}.get(h, h) if isinstance(h, str) else h

def bottom_top(B):
    return B['hip'] - 0.32 * B['H']

def legs_front(c, B, LL, LR, back=False):
    """Shoes, legs, legwear and bottoms (front or back view)."""
    out = ''
    bk = c['bottom_kind']; sf = shoe_back if back else shoe_front
    lw = c.get('legwear'); lwc = c.get('legwear_col')
    turnL, turnR = (2, -18) if not back else (8, -8)
    if bk in ('jeans', 'trousers'):
        out += sf(LL[2][0], LL[2][1], c, turnL) + sf(LR[2][0], LR[2][1], c, turnR)
        out += f'  <g {G}>\n' + trousers(LR, c, B, bk) + trousers(LL, c, B, bk) + seat_front(B, c, bottom_top(B)) + '  </g>\n'
        if back:
            f, fs, fl = c['bottom']; hip = B['hip']; hw = B['hw']
            out += f'  <path d="M200 {bottom_top(B) + 6:.1f} L200 {hip + 26:.1f} M{200 - hw * 0.8:.1f} {bottom_top(B) + 18:.1f} L{200 - hw * 0.2:.1f} {bottom_top(B) + 20:.1f} L{200 - hw * 0.22:.1f} {hip:.1f} L{200 - hw * 0.78:.1f} {hip - 2:.1f} Z M{200 + hw * 0.8:.1f} {bottom_top(B) + 18:.1f} L{200 + hw * 0.2:.1f} {bottom_top(B) + 20:.1f} L{200 + hw * 0.22:.1f} {hip:.1f} L{200 + hw * 0.78:.1f} {hip - 2:.1f} Z" fill="none" stroke="{fl}" stroke-width="1.5"/>\n'
        return out
    # bare legs (shorts, skirts, dresses), legwear over them, then shoes/boots
    out += f'  <g {G}>\n' + bare_leg(LR, c, B, False, lw, lwc) + bare_leg(LL, c, B, True, lw, lwc) + '  </g>\n'
    if c['shoes'] == 'boot_tall':
        t0 = c.get('boot_top', 0.55); f, fs, fl, sole = c['shoe']
        for bones, ol in ((LR, False), (LL, True)):
            L, R = (legp(B['lf'], True, B.get('fem')), legp(B['lf'], False, B.get('fem'))) if ol else (legp(B['lf'], False, B.get('fem')), legp(B['lf'], True, B.get('fem')))
            SL, SR = grow(L, 3), grow(R, 3)
            a = point_on(bones, t0)[0]
            cid = f'bt{int(bones[0][0])}{"b" if back else "f"}'
            out += f'  <clipPath id="{cid}"><rect x="-200" y="{a[1]:.1f}" width="900" height="400"/></clipPath>\n'
            out += f'  <g clip-path="url(#{cid})" {G} stroke="{fl}"><path d="{limb(bones, SL, SR, cap_start=0.2, cap_end=0)}" fill="{f}"/><path d="{strip(bones, SL, SR, "right", 0.36)}" fill="{fs}" stroke="none"/></g>\n'
            out += f'  <path d="{across(bones, t0 + 0.012, SL, SR, 2, (1.02, 1.02))}" fill="none" stroke="{fl}" stroke-width="4"/>\n'
        c2 = dict(c); c2['shoes'] = 'boot'
        out += sf(LL[2][0], LL[2][1], c2, turnL) + sf(LR[2][0], LR[2][1], c2, turnR)
    else:
        out += sf(LL[2][0], LL[2][1], c, turnL) + sf(LR[2][0], LR[2][1], c, turnR)
    top = bottom_top(B)
    if c.get('under'):
        u = c['under']
        out += f'  <g {G}>' + shorts_leg(LR, c, B, 0.17, col=u) + shorts_leg(LL, c, B, 0.17, col=u) + '</g>\n'
        out += seat_front(B, dict(c, bottom=u), top)
    if bk == 'shorts':
        out += f'  <g {G}>\n' + shorts_leg(LR, c, B, c.get('shorts_len', 0.28)) + shorts_leg(LL, c, B, c.get('shorts_len', 0.28)) + seat_front(B, c, top) + '  </g>\n'
    elif bk == 'skirt':
        hem = B['hip'] + c.get('skirt_len', 0.45) * B['H']
        out += f'  <g {G}>\n' + skirt_front(B, c, top, hem, c.get('skirt_flare', 1.3)) + '  </g>\n'
    return out

def neckline(c, B, back=False):
    f, fs, fl = c['top']['col']; nw = B['nw'] + 4; y = B['nb'] - 6
    if back:
        return f'    <path d="M{200 - nw:.1f} {y:.1f} Q200 {y + 3:.1f} {200 + nw:.1f} {y:.1f}" fill="none" stroke="{fl}" stroke-width="2"/>\n'
    k = c['top'].get('neck', 'crew')
    if k == 'v':
        return f'    <path d="M{200 - nw:.1f} {y:.1f} L200 {y + 26:.1f} L{200 + nw:.1f} {y:.1f}" fill="{c["skin"]}" stroke="{fl}" stroke-width="2"/>\n'
    if k == 'collar':
        return (f'    <path d="M{200 - nw - 2:.1f} {y - 2:.1f} L{200 - 3:.1f} {y + 16:.1f} L{200 - nw - 12:.1f} {y + 18:.1f} Z" fill="{f}" stroke="{fl}" stroke-width="2"/>\n'
                f'    <path d="M{200 + nw + 2:.1f} {y - 2:.1f} L{200 + 3:.1f} {y + 16:.1f} L{200 + nw + 12:.1f} {y + 18:.1f} Z" fill="{fs}" stroke="{fl}" stroke-width="2"/>\n')
    return f'    <path d="M{200 - nw:.1f} {y:.1f} Q200 {y + 12:.1f} {200 + nw:.1f} {y:.1f}" fill="none" stroke="{fl}" stroke-width="2"/>\n'

def bust_front(B, col, x_lo=0, x_hi=400):
    """The bust shown in the clothes (front): a soft hard-edged shadow under each side and a fold toward the middle."""
    if not B.get('fem'): return ''
    f, fs, fl = col; H = B['H']; yb = B['sh'] + 0.6 * H
    out = ''
    for s in (-1, 1):
        x = 200 + s * B['sw'] * 0.4
        if not x_lo <= x <= x_hi: continue
        out += (f'    <path d="M{x - 17:.1f} {yb - 6:.1f} Q{x:.1f} {yb + 7:.1f} {x + 17:.1f} {yb - 6:.1f} Q{x:.1f} {yb + 1:.1f} {x - 17:.1f} {yb - 6:.1f} Z" fill="{fs}" stroke="none"/>\n'
                f'    <path d="M{x - 15:.1f} {yb - 5:.1f} Q{x:.1f} {yb + 5:.1f} {x + 15:.1f} {yb - 5:.1f}" fill="none" stroke="{fl}" stroke-width="1.4"/>\n')
    out += f'    <path d="M{200 - 3:.1f} {yb - 14:.1f} Q200 {yb - 6:.1f} {200 + 3:.1f} {yb - 14:.1f}" fill="none" stroke="{fl}" stroke-width="1.2"/>\n'
    return out

def garment_front(g, B, hem, back=False):
    """A top or outer garment body (front or back), its shadow strip on the right, a hem line and drape folds."""
    f, fs, fl = g['col']; loose = g.get('loose', 6)
    crop = g.get('hem') == 'crop'
    d = torso_front(B, B['nb'], hem, loose, crop, back)
    sw, ww = B['sw'] + loose * 0.4, B['ww'] + loose
    out = f'    <path d="{d}" fill="{f}" stroke="{fl}"/>\n'
    cid = f'gc{abs(hash((d, back))) % 99999}'
    out += f'    <clipPath id="{cid}"><path d="{d}"/></clipPath>\n'
    out += f'    <g clip-path="url(#{cid})"><path d="M{200 + sw * 0.55:.1f} {B["sh"] - 10:.1f} C{200 + ww * 0.7:.1f} {B["sh"] + 60:.1f} {200 + ww * 0.6:.1f} {hem - 40:.1f} {200 + ww * 0.65:.1f} {hem + 10:.1f} L{260 + sw:.1f} {hem + 10:.1f} L{260 + sw:.1f} {B["sh"] - 10:.1f} Z" fill="{fs}" stroke="none"/></g>\n'
    if not back and hem > B['sh'] + 0.62 * B['H']: out += bust_front(B, g['col'])
    if not crop and hem - B['sh'] > 80:
        out += f'    <path d="M{200 - ww * 0.5:.1f} {B["sh"] + 0.6 * B["H"]:.1f} C{200 - ww * 0.55:.1f} {hem - 50:.1f} {200 - ww * 0.5:.1f} {hem - 20:.1f} {200 - ww * 0.55:.1f} {hem - 2:.1f} M{200 + ww * 0.3:.1f} {hem - 40:.1f} L{200 + ww * 0.34:.1f} {hem - 2:.1f}" fill="none" stroke="{fl}" stroke-width="1.4"/>\n'
    return out

def open_coat_front(g, B, hem, back=False):
    """An open coat / vest / lab coat (front): two panels from the shoulders, open down the middle; lapels."""
    f, fs, fl = g['col']; loose = g.get('loose', 10)
    sw, ww, hw, nw = B['sw'] + loose * 0.4, B['ww'] + loose, B['hw'] + loose, B['nw'] + 4
    sh, wa = B['sh'], B['waist']
    flare = hw + (8 if hem > B['hip'] + 40 else 0)
    if back:
        d = torso_front(B, B['nb'], hem, loose, False, True, g.get('flare', 0))
        out = f'    <path d="{d}" fill="{f}" stroke="{fl}"/>\n'
        out += f'    <path d="M200 {wa:.1f} L200 {hem:.1f}" fill="none" stroke="{fl}" stroke-width="1.6"/>\n' if hem > B['hip'] else ''
        return out
    gap = g.get('gap', 10)
    Lp = [(200 - nw, B['nb'] - 6), (200 - sw * 0.6, sh - 4), (200 - sw - 2, sh + 4), (200 - sw + 2, sh + 0.45 * B['H']),
          (200 - ww - 1, wa), (200 - flare - 1, hem - 10), (200 - flare - 2, hem), (200 - flare + 8, hem + 1), (200 - gap - 8, hem + 2), (200 - gap - 2, hem + 2), (200 - gap - 1, hem - 10), (200 - gap, wa), (200 - gap + 2, B['sh'] + 0.3 * B['H']),
          (200 - 6, B['nb'] + 6)]
    from rig import smooth
    dl = smooth(Lp); dr = mirror(dl)
    out = f'    <path d="{dl}" fill="{f}" stroke="{fl}"/>\n    <path d="{dr}" fill="{f}" stroke="{fl}"/>\n'
    out += f'    <path d="M{200 + gap + 4:.1f} {B["nb"] + 10:.1f} C{200 + ww * 0.5:.1f} {sh + 60:.1f} {200 + ww * 0.6:.1f} {hem - 40:.1f} {200 + flare * 0.62:.1f} {hem:.1f} L{200 + flare + 2:.1f} {hem:.1f} C{200 + ww + 2:.1f} {wa + 40:.1f} {200 + ww:.1f} {wa:.1f} {200 + sw - 2:.1f} {sh + 0.45 * B["H"]:.1f} C{200 + sw + 2:.1f} {sh + 20:.1f} {200 + sw:.1f} {sh:.1f} {200 + sw * 0.6:.1f} {sh - 4:.1f} Z" fill="{fs}" stroke="none"/>\n'
    out += bust_front(B, g['col'], 0, 200 - gap - 4) + bust_front(B, g['col'], 200 + gap + 4, 400)
    if g.get('lapels', True):
        out += (f'    <path d="M{200 - nw:.1f} {B["nb"] - 6:.1f} L{200 - gap - 14:.1f} {B["sh"] + 0.5 * B["H"]:.1f} L{200 - gap:.1f} {B["sh"] + 0.35 * B["H"]:.1f} Z" fill="{fs}" stroke="{fl}" stroke-width="1.8"/>\n'
                f'    <path d="M{200 + nw:.1f} {B["nb"] - 6:.1f} L{200 + gap + 14:.1f} {B["sh"] + 0.5 * B["H"]:.1f} L{200 + gap:.1f} {B["sh"] + 0.35 * B["H"]:.1f} Z" fill="{fs}" stroke="{fl}" stroke-width="1.8"/>\n')
    if hem > B['hip']:
        out += f'    <path d="M{200 - ww * 0.6:.1f} {wa + 30:.1f} C{200 - ww * 0.7:.1f} {hem - 60:.1f} {200 - flare * 0.7:.1f} {hem - 20:.1f} {200 - flare * 0.72:.1f} {hem:.1f} M{200 + ww * 0.6:.1f} {wa + 30:.1f} C{200 + ww * 0.7:.1f} {hem - 60:.1f} {200 + flare * 0.7:.1f} {hem - 20:.1f} {200 + flare * 0.72:.1f} {hem:.1f}" fill="none" stroke="{fl}" stroke-width="1.4"/>\n'
    return out

def shoulder_caps(g, B, back=False):
    """For a sleeveless garment: its shoulders drawn again over the arm roots (the armhole edge)."""
    f, fs, fl = g['col']; loose = g.get('loose', 6)
    sw, nw, sh = B['sw'] + loose * 0.4, B['nw'] + 4, B['sh']
    dL = f'M{200 - nw - 2:.1f} {B["nb"] - 5:.1f} C{200 - sw * 0.7:.1f} {sh - 6:.1f} {200 - sw - 2:.1f} {sh:.1f} {200 - sw - 3:.1f} {sh + 10:.1f} C{200 - sw - 3:.1f} {sh + 18:.1f} {200 - sw - 2:.1f} {sh + 26:.1f} {200 - sw:.1f} {sh + 32:.1f} L{200 - sw + 16:.1f} {sh + 30:.1f} C{200 - sw + 16:.1f} {sh + 16:.1f} {200 - sw * 0.6:.1f} {sh + 4:.1f} {200 - nw:.1f} {B["nb"] + 2:.1f} Z'
    edge = f'M{200 - nw - 2:.1f} {B["nb"] - 5:.1f} C{200 - sw * 0.7:.1f} {sh - 6:.1f} {200 - sw - 2:.1f} {sh:.1f} {200 - sw - 3:.1f} {sh + 10:.1f} C{200 - sw - 3:.1f} {sh + 18:.1f} {200 - sw - 2:.1f} {sh + 26:.1f} {200 - sw:.1f} {sh + 32:.1f}'
    return (f'    <path d="{dL}" fill="{f}" stroke="none"/><path d="{mirror(dL)}" fill="{fs}" stroke="none"/>\n'
            f'    <path d="{edge} {mirror(edge)}" fill="none" stroke="{fl}"/>\n')

def arms_front(c, B, pose, back=False, swing=0.0):
    sh = B['sh']; sw = B['sw']
    SL = (200 - sw + 6, sh + 8); SR = (200 + sw - 6, sh + 4)
    if back: SL, SR = (200 - sw + 6, sh + 6), (200 + sw - 6, sh + 6)
    ua, fa = B['ua'], B['fa']
    hands = []
    if pose == 'relaxed' or (back and pose != 'wave'):
        EL = angle_pt(SL, 101 + 5 * swing, ua); WL = angle_pt(EL, 95 + 7 * swing, fa); ER = angle_pt(SR, 79 + 5 * swing, ua); WR = angle_pt(ER, 85 + 7 * swing, fa)
        hands = [(WL, 95, 'relaxed'), (WR, 85, 'relaxed')]
    elif pose == 'wave':
        EL = angle_pt(SL, 116, ua); WL = angle_pt(EL, -98, fa); ER = angle_pt(SR, 80, ua); WR = angle_pt(ER, 88, fa)
        hands = [(WL, -98, 'open'), (WR, 88, 'relaxed')]
    elif pose == 'hip':   # her right (our left) hangs; the other hand on the hip, the elbow out
        EL = angle_pt(SL, 100, ua); WL = angle_pt(EL, 95, fa)
        ER = angle_pt(SR, 48, ua * 0.95); WR = (200 + B['hw'] + 2, B['hip'] - 0.3 * B['H'])
        hands = [(WL, 95, 'relaxed'), (WR, math.degrees(math.atan2(WR[1] - ER[1], WR[0] - ER[0])), 'fist')]
    elif pose == 'pockets':
        EL = angle_pt(SL, 104, ua); WL = (200 - B['hw'] * 0.75, B['hip'] - 6); ER = angle_pt(SR, 76, ua); WR = (200 + B['hw'] * 0.75, B['hip'] - 6)
        hands = []
    elif pose == 'fist':
        EL = angle_pt(SL, 100, ua); WL = angle_pt(EL, 95, fa); ER = angle_pt(SR, 40, ua); WR = angle_pt(ER, -70, fa)
        hands = [(WL, 95, 'relaxed'), (WR, -70, 'fist')]
    else:
        EL = angle_pt(SL, 101, ua); WL = angle_pt(EL, 95, fa); ER = angle_pt(SR, 79, ua); WR = angle_pt(ER, 85, fa)
        hands = [(WL, 95, 'relaxed'), (WR, 85, 'relaxed')]
    return (SL, EL, WL), (SR, ER, WR), hands

def front_view(c, back=False):
    B = skel(c['build'])
    hip, knee = B['hip'], B['knee']
    hL = (200 - B['hw'] * 0.5, hip - 2); hR = (200 + B['hw'] * 0.5, hip + 2)
    F = c.get('_f') or {}
    import math as _m
    sw_ = _m.sin(2 * _m.pi * F['walk']) if F.get('walk') is not None else 0.0
    if F.get('sit'):
        tl = knee - hip; sl_ = 760 - knee
        LL = [(200 - B['hw'] * 0.5, hip), (200 - B['hw'] * 0.5 - 34, hip + tl * 0.45), (200 - B['hw'] * 0.5 - 40, hip + tl * 0.45 + sl_ * 0.82)]
        LR = [(400 - x, y) for x, y in LL]
    elif F.get('walk') is not None:
        xl, xr = 200 - B['hw'] * 0.5, 200 + B['hw'] * 0.5
        amp = F.get('amp', 1.0)
        liftL, liftR = max(0, sw_) * 22 * amp, max(0, -sw_) * 22 * amp
        kn = 0.45 if amp <= 1 else 0.62
        LL = [(xl, hip), (xl - 1, knee - liftL * kn), (xl + 2, 760 - liftL)]
        LR = [(xr, hip), (xr + 1, knee - liftR * kn), (xr - 2, 760 - liftR)]
    elif back:
        LL = [(200 - B['hw'] * 0.52, hip), (200 - B['hw'] * 0.75, knee), (200 - B['hw'] * 0.98, 762)]
        LR = [(400 - x, y) for x, y in LL]
    else:
        LL = [hL, (hL[0] - 2, knee), (hL[0], 760)]
        LR = [hR, (hR[0] + 8, knee - 4), (hR[0] + 24, 754)]
    pose = 'wave' if F.get('wave') else c.get('pose', 'relaxed')
    A1, A2, hands = arms_front(c, B, pose, back, sw_ * (2.6 if F.get('amp', 1) > 1 else 1))
    if back:
        A1, A2 = A2, A1   # from behind, her right arm is on our right
        A1 = tuple((400 - p[0], p[1]) for p in A2) if False else A1
    heads = HD.front(c, B) if not back else HD.back(c, B)
    out = heads['behind']
    out += f'  <!-- legs, legwear, shoes and the bottoms -->\n' + legs_front(c, B, LL, LR, back)
    out += f'  <!-- the neck (behind the neckline) -->\n' + heads['neck']
    top = c['top']; outer = c.get('outer')
    lean = '' if back else f'<g transform="rotate(-2 200 {hip:.0f})">'
    out += f'  {lean}\n' if lean else ''
    if top['kind'] != 'none':
        hem = top_hem(c, B)
        if top.get('hem') == 'crop' or c.get('midriff'):
            # the bare waist: in at the waist, curving out to the hips
            bt_ = bottom_top(B) + 4; wy = min(B['waist'] + 4, (hem + bt_) / 2)
            out += (f'    <path d="M{200 - B["ww"] - 2:.1f} {hem - 6:.1f} L{200 + B["ww"] + 2:.1f} {hem - 6:.1f} '
                    f'C{200 + B["ww"]:.1f} {wy:.1f} {200 + B["hw"] - 4:.1f} {bt_ - 14:.1f} {200 + B["hw"] + 2:.1f} {bt_:.1f} L{200 - B["hw"] - 2:.1f} {bt_:.1f} '
                    f'C{200 - B["hw"] + 4:.1f} {bt_ - 14:.1f} {200 - B["ww"]:.1f} {wy:.1f} {200 - B["ww"] - 2:.1f} {hem - 6:.1f} Z" fill="{c["skin"]}" stroke="{c["skin_l"]}" stroke-width="2.2"/>\n')
            if not back: out += f'    <path d="M200 {(hem + bottom_top(B)) / 2 - 2:.1f} q-2 4 0 6" fill="none" stroke="{c["skin_l"]}" stroke-width="1.4"/>\n'
        out += f'  <g {G}>\n' + garment_front(top, B, hem, back) + (neckline(c, B, back) if not outer or outer.get('kind') == 'vest' else '') + '  </g>\n'
    if outer and outer.get('kind') != 'crop_jacket':
        out += f'  <g {G}>\n' + open_coat_front(outer, B, top_hem(c, B, 'outer'), back) + '  </g>\n'
    # arms, sleeves, caps
    gl = c.get('gloves')
    arm_svg = f'  <g {G}>\n'
    for S, E, W in (A1, A2):
        arm_svg += skin_arm(S, E, W, c, B, 'right', gl if c.get('long_gloves', True) else None)
    arm_svg += '  </g>\n'
    out += arm_svg
    sl_owner = outer if (outer and outer.get('sleeves', 'none') != 'none') else top
    sk = sl_owner.get('sleeves', 'none')
    if sk != 'none':
        out += f'  <g {G}>\n' + ''.join(sleeve(S, E, W, sk, sl_owner['col'], B) for S, E, W in (A1, A2)) + '  </g>\n'
    if outer and outer.get('kind') == 'crop_jacket':
        out += f'  <g {G}>\n' + open_coat_front(outer, B, top_hem(c, B, 'outer'), back) + '  </g>\n'
    if sk == 'none' and top['kind'] != 'none':
        out += f'  <g {G}>\n' + shoulder_caps(outer if outer else top, B, back) + '  </g>\n'
    elif outer and outer.get('sleeves', 'none') == 'none':
        out += f'  <g {G}>\n' + shoulder_caps(outer, B, back) + '  </g>\n'
    # extras (logos, belts, scarves...) and hands
    for fn in c.get('extras', []):
        out += fn('back' if back else 'front', B, c)
    for W, ang, kind in hands:
        out += hand(W, ang, c, kind, gl[0] if gl else None, B['s'] ** 0.3)
    if pose == 'pockets' and not back:
        pass
    out += '  </g>\n' if lean else ''
    out += heads['head']
    return out

# ---------------------------------------------------------------- side and running views
def side_torso(B, g, hem, cx=205, loose=6):
    """A garment's outline in profile: hanging from the shoulder blades and the chest, the hem level."""
    dp = B['dp']; sh = B['sh']; wa = B['waist']; H = B['H']
    b = 40 * dp + loose * 0.5; fr = 40 * dp + loose * 0.5
    crop = g.get('hem') == 'crop'
    hip_out = (6 if hem > B['hip'] - 20 else 0) + g.get('flare', 0)
    if B.get('fem'):
        hb = 10 if hem > B['hip'] - 30 else 0
        pts = [(cx - 12, B['nb'] - 10), (cx - b + 4, sh + 10), (cx - b - 2, sh + 0.45 * H), (cx - b + 9, wa),
               (cx - b - hip_out - hb + 0.5, hem - 10), (cx - b - hip_out - hb, hem), (cx - b - hip_out - hb + 8, hem + 1), (cx + fr - 10 + hip_out * 0.5, hem + 2), (cx + fr - 2 + hip_out * 0.5, hem + 2), (cx + fr - 2.5 + hip_out * 0.5, hem - 10),
               (cx + fr - 12, wa), (cx + fr - 2, sh + 0.66 * H), (cx + fr + 13, sh + 0.46 * H), (cx + fr + 4, sh + 0.22 * H), (cx + 16, B['nb'] - 6)]
        from rig import smooth
        return smooth(pts)
    pts = [(cx - 12, B['nb'] - 10), (cx - b + 4, sh + 10), (cx - b - 2, sh + 0.5 * H), (cx - b + 2, wa),
           (cx - b - hip_out + 0.5, hem - 10), (cx - b - hip_out, hem), (cx - b - hip_out + 8, hem + 1), (cx + fr - 10 + hip_out * 0.5, hem + 2), (cx + fr - 2 + hip_out * 0.5, hem + 2), (cx + fr - 2.5 + hip_out * 0.5, hem - 10), (cx + fr - 6, wa), (cx + fr + 2, sh + 0.45 * H),
           (cx + fr - 6, sh + 12), (cx + 16, B['nb'] - 6)]
    from rig import smooth
    return smooth(pts)

def side_view(c, run=False):
    B = skel(c['build']); H = B['H']
    hip = B['hip'] - 12; knee = B['knee']
    out = ''
    heads = HD.side(c, B, 'r' if run else 's')
    f, fs, fl = c['top']['col']
    bk = c['bottom_kind']
    F = c.get('_f') or {}
    if not run:
        FAR = [(198, hip), (190, knee), (180, 768)]; NEAR = [(212, hip), (218, knee), (210, 768)]
        UP = [(210, B['sh'] + 10), angle_pt((210, B['sh'] + 10), 94, B['ua'])]
        FO = [UP[1], angle_pt(UP[1], 80, B['fa'])]
        tl, sl_ = knee - hip, 768 - knee
        if F.get('walk') is not None:
            a = math.sin(2 * math.pi * F['walk'])
            def leg_at(hx, a):
                th = 90 - 24 * a; K = angle_pt((hx, hip), th, tl)
                return [(hx, hip), K, angle_pt(K, th + 30 * -a if a < 0 else 90 - 6 * a, sl_)]
            NEAR, FAR = leg_at(212, a), leg_at(198, -a)
            UP = [(210, B['sh'] + 10), angle_pt((210, B['sh'] + 10), 94 + 22 * a, B['ua'])]
            FO = [UP[1], angle_pt(UP[1], 80 + 14 * a, B['fa'])]
        if F.get('sit'):
            NEAR = [(212, hip), (212 + tl * 0.95, hip + 8), (216 + tl * 0.95, hip + 8 + sl_ * 0.88)]
            FAR = [(198, hip), (198 + tl * 0.92, hip + 6), (202 + tl * 0.92, hip + 6 + sl_ * 0.88)]
            UP = [(210, B['sh'] + 10), angle_pt((210, B['sh'] + 10), 70, B['ua'])]
            FO = [UP[1], angle_pt(UP[1], 20, B['fa'])]
        if F.get('wave'):
            UP = [(210, B['sh'] + 10), angle_pt((210, B['sh'] + 10), -62, B['ua'])]
            FO = [UP[1], angle_pt(UP[1], -100, B['fa'])]
        arms = [(UP, FO, False)]
        body_tf = ''; head_tf = ''
    else:
        Pc = (170, hip + 6)
        H1 = (174, hip + 10); K1 = angle_pt(H1, 24, knee - hip); A1 = angle_pt(K1, 98, 768 - knee - 4)
        H2 = (166, hip + 6); K2 = angle_pt(H2, 102, knee - hip); A2 = angle_pt(K2, 138, 768 - knee - 18)
        Fr = (c.get('_f') or {}).get('run')
        if Fr is not None:
            KF = [(0.0, 68, 96), (0.15, 88, 98), (0.35, 116, 130), (0.55, 100, 166), (0.75, 40, 122), (0.9, 56, 92), (1.0, 68, 96)]
            def kf(q):
                q = q % 1.0
                for (q0, t0, s0), (q1, t1, s1) in zip(KF, KF[1:]):
                    if q <= q1:
                        u = (q - q0) / (q1 - q0); return t0 + (t1 - t0) * u, s0 + (s1 - s0) * u
                return KF[-1][1], KF[-1][2]
            tl_, sl2 = knee - hip, 768 - knee
            t1_, s1_ = kf(Fr); t2_, s2_ = kf(Fr + 0.5)
            K1 = angle_pt(H1, t1_, tl_); A1 = angle_pt(K1, s1_, sl2)
            K2 = angle_pt(H2, t2_, tl_); A2 = angle_pt(K2, s2_, sl2)
        def rot(pt, deg, cc=Pc):
            r = math.radians(deg); x, y = pt[0] - cc[0], pt[1] - cc[1]
            return (cc[0] + x * math.cos(r) - y * math.sin(r), cc[1] + x * math.sin(r) + y * math.cos(r))
        S1 = rot((196, B['sh'] + 12), 15); E1 = angle_pt(S1, 148, B['ua']); W1 = angle_pt(E1, 84, B['fa'])
        S2 = rot((204, B['sh'] + 16), 15); E2 = angle_pt(S2, 56, B['ua']); W2 = angle_pt(E2, -76, B['fa'])
        if Fr is not None:
            cc_ = math.cos(2 * math.pi * (Fr - 0.75))   # the near arm swings back as the near knee drives forward
            E1 = angle_pt(S1, 102 + 46 * cc_, B['ua']); W1 = angle_pt(E1, 4 + 80 * cc_, B['fa'])
            E2 = angle_pt(S2, 102 - 46 * cc_, B['ua']); W2 = angle_pt(E2, 4 - 80 * cc_, B['fa'])
        FAR, NEAR = [H2, K2, A2], [H1, K1, A1]
        neck = rot((216, B['nb'] - 6), 15)
        body_tf = f'rotate(15 {Pc[0]} {Pc[1]}) translate(-22 6)'
        head_tf = f'translate({neck[0] - 216 - 6:.1f} {neck[1] - B["nb"] + 6 + 4:.1f}) rotate(8 216 {B["nb"] - 6:.1f})'
        arms = [([S2, E2], [E2, W2], True), ([S1, E1], [E1, W1], False)]
    # the far arm (running) behind everything
    if run:
        (UPf, FOf, _), = [arms[0]]
        out += f'  <g {G}>\n' + skin_arm(UPf[0], UPf[1], FOf[1], dict(c, skin=c['skin_s'], skin_s=c['skin_d']), B, 'left', c.get('gloves') if c.get('long_gloves', True) else None)
        sk = (c.get('outer') or {}).get('sleeves') if c.get('outer') and c['outer'].get('sleeves', 'none') != 'none' else c['top'].get('sleeves', 'none')
        so = c['outer'] if c.get('outer') and c['outer'].get('sleeves', 'none') != 'none' else c['top']
        if sk and sk != 'none': out += sleeve(UPf[0], UPf[1], FOf[1], sk, (so['col'][1], so['col'][2], so['col'][2]), B, 'left')
        out += '  </g>\n' + hand(FOf[1], -76, c, 'fist', c['gloves'][1] if c.get('gloves') else None, B['s'] ** 0.3)
    out += heads['behind_far']
    # legs
    lw, lwc = c.get('legwear'), c.get('legwear_col')
    def leg_side(bones, dark):
        o = ''
        if bk in ('jeans', 'trousers'):
            lf = B['lf']
            SB = [(0, 40 * lf), (0.12, 43 * lf), (0.4, 32 * lf), (0.95, 29 * lf), (1, 30 * lf)] if bk == 'jeans' else [(0, 38 * lf), (0.12, 40 * lf), (0.4, 28 * lf), (0.95, 23 * lf), (1, 24 * lf)]
            SF = [(0, 30 * lf), (0.4, 30 * lf), (0.95, 28 * lf), (1, 30 * lf)] if bk == 'jeans' else [(0, 28 * lf), (0.4, 26 * lf), (0.95, 23 * lf), (1, 24 * lf)]
            bf, bfs, bfl = c['bottom']
            o += f'    <path d="{limb(bones, SB, SF, cap_start=0.3, cap_end=0)}" fill="{bfs if dark else bf}" stroke="{bfl}"/>\n'
            o += f'    <path d="{strip(bones, SB, SF, "right", 0.36)}" fill="{bfl if dark else bfs}" stroke="none"/>\n'
            if not dark:
                o += f'    <path d="{across(bones, 0.53, SB, SF, 4, (0.2, 0.85))} {across(bones, 0.93, SB, SF, -3, (0.9, 0.9))}" fill="none" stroke="{bfl}" stroke-width="1.4"/>\n'
            return o
        cc = dict(c, skin=c['skin_s'], skin_s=c['skin_d']) if dark else c
        lwc2 = (lwc[1], lwc[2], lwc[2]) if (dark and lwc) else lwc
        o += bare_leg(bones, cc, B, False, lw, lwc2, 'right')
        if c['shoes'] == 'boot_tall':
            t0 = c.get('boot_top', 0.55); bf, bfs, bfl, sole = c['shoe']
            L, R = legp(B['lf'], True, B.get('fem')), legp(B['lf'], False, B.get('fem'))
            SL, SR = grow(L, 3), grow(R, 3); a = point_on(bones, t0)[0]
            cid = f'bs{int(bones[0][0])}{int(bones[2][0])}{"r" if run else "s"}'
            o += f'    <clipPath id="{cid}"><rect x="-200" y="{a[1]:.1f}" width="900" height="400"/></clipPath>\n'
            o += f'    <g clip-path="url(#{cid})"><path d="{limb(bones, SL, SR, cap_start=0.2, cap_end=0)}" fill="{bfs if dark else bf}" stroke="{bfl}"/></g>\n'
        return o
    c2 = dict(c, shoes='boot') if c['shoes'] == 'boot_tall' else c
    if not run:
        fa_ = 18 if FAR[2][0] < FAR[1][0] - 8 else 0; na_ = 18 if NEAR[2][0] < NEAR[1][0] - 8 else 0
        out += shoe_side(FAR[2][0] - 4, FAR[2][1] - 6, c2, fa_, True) + f'  <g {G}>\n' + leg_side(FAR, True) + '  </g>\n'
        out += shoe_side(NEAR[2][0], NEAR[2][1] - 6, c2, na_) + f'  <g {G}>\n' + leg_side(NEAR, False) + '  </g>\n'
    else:
        fang = 48 if Fr is None else max(-10, min(60, (s2_ - 96) * 0.9)); nang = -6 if Fr is None else max(-10, min(60, (s1_ - 96) * 0.9))
        out += shoe_side(FAR[2][0], FAR[2][1], c2, fang, True) + f'  <g {G}>\n' + leg_side(FAR, True) + '  </g>\n'
        out += shoe_side(NEAR[2][0], NEAR[2][1], c2, nang) + f'  <g {G}>\n' + leg_side(NEAR, False) + '  </g>\n'
    # the seat / skirt / shorts in profile
    bt = bottom_top(B) - 12
    fx = 10 if B.get('fem') else 0
    seat = f'M{205 - 40 * B["dp"] + (6 if fx else 0):.1f} {bt:.1f} C{198 - 46 * B["dp"] - fx:.1f} {hip + 10:.1f} {200 - 30 * B["dp"]:.1f} {hip + 34:.1f} 204 {hip + 36:.1f} C{220:.1f} {hip + 36:.1f} {236 * 1:.1f} {hip + 24:.1f} {205 + 38 * B["dp"]:.1f} {hip + 8:.1f} L{205 + 36 * B["dp"]:.1f} {bt:.1f} Z'
    stf = f' transform="{body_tf}"' if run else ''
    if c.get('under'):
        u = c['under']
        out += f'  <path d="{seat}" fill="{u[0]}" stroke="{u[2]}" {G}{stf}/>\n'
    if bk in ('jeans', 'trousers', 'shorts'):
        bf, bfs, bfl = c['bottom']
        if bk == 'shorts':
            for bones in ((FAR, NEAR) if True else ()):
                a = bones[0]; b = point_on(bones, c.get('shorts_len', 0.28))[0]
                pr = [(0, 34 * B['lf']), (1, 30 * B['lf'])]
                out += f'  <path d="{limb([a, b], pr, pr, cap_start=0.3, cap_end=0)}" fill="{bf}" stroke="{bfl}" {G}/>\n'
        out += f'  <path d="{seat}" fill="{bf}" stroke="{bfl}" {G}{stf}/>\n'
    elif bk == 'skirt':
        bf, bfs, bfl = c['bottom']; hem = B['hip'] + c.get('skirt_len', 0.45) * B['H'] - 6; fl_ = c.get('skirt_flare', 1.3)
        d = f'M{205 - 38 * B["dp"]:.1f} {bt:.1f} C{205 - 50 * B["dp"] - (10 if B.get("fem") else 0):.1f} {bt + 26:.1f} {205 - 48 * B["dp"] * fl_:.1f} {hem - 20:.1f} {205 - 46 * B["dp"] * fl_:.1f} {hem:.1f} Q205 {hem + 8:.1f} {205 + 46 * B["dp"] * fl_:.1f} {hem:.1f} L{205 + 36 * B["dp"]:.1f} {bt:.1f} Z'
        out += f'  <path d="{d}" fill="{bf}" stroke="{bfl}" {G}{stf}/>\n'
        out += f'  <path d="M{205 + 10:.1f} {bt + 6:.1f} L{205 + 20 * fl_:.1f} {hem + 4:.1f} M{205 - 14:.1f} {bt + 6:.1f} L{205 - 26 * fl_:.1f} {hem + 2:.1f}" fill="none" stroke="{bfl}" stroke-width="1.3"{stf}/>\n'
    # the torso: neck behind the collar, the top, the outer layer
    out += f'  <g transform="{head_tf}">\n{heads["neck"]}  </g>\n' if run else heads['neck']
    top, outer = c['top'], c.get('outer')
    g_tf = f' transform="{body_tf}"' if run else ''
    out += f'  <g{g_tf} {G}>\n'
    if top['kind'] != 'none':
        hem = top_hem(c, B)
        if top.get('hem') == 'crop' or c.get('midriff'):
            out += f'    <path d="M{205 - 36 * B["dp"]:.1f} {hem - 6:.1f} L{205 + 34 * B["dp"]:.1f} {hem - 6:.1f} L{205 + 36 * B["dp"]:.1f} {bt + 4:.1f} L{205 - 38 * B["dp"]:.1f} {bt + 4:.1f} Z" fill="{c["skin"]}" stroke="{c["skin_l"]}"/>\n'
        d = side_torso(B, top, hem, loose=top.get('loose', 6))
        out += f'    <path d="{d}" fill="{f}" stroke="{fl}"/>\n'
        out += f'    <path d="M{205 + 26 * B["dp"]:.1f} {B["sh"] + 10:.1f} C{205 + 40 * B["dp"]:.1f} {B["sh"] + 60:.1f} {205 + 36 * B["dp"]:.1f} {hem - 30:.1f} {205 + 34 * B["dp"]:.1f} {hem:.1f} L{205 + 44 * B["dp"]:.1f} {hem:.1f} C{205 + 44 * B["dp"]:.1f} {hem - 60:.1f} {205 + 46 * B["dp"]:.1f} {B["sh"] + 40:.1f} {205 + 34 * B["dp"]:.1f} {B["sh"] + 6:.1f} Z" fill="{fs}" stroke="none"/>\n'
        out += f'    <path d="M{205 - 20:.1f} {B["sh"] + 0.7 * H:.1f} C{205 - 22:.1f} {hem - 40:.1f} {205 - 20:.1f} {hem - 16:.1f} {205 - 22:.1f} {hem - 2:.1f}" fill="none" stroke="{fl}" stroke-width="1.4"/>\n' if hem - B['sh'] > 90 else ''
    if outer:
        og = outer; of, ofs, ofl = og['col']; ohem = top_hem(c, B, 'outer')
        d = side_torso(B, og, ohem, loose=og.get('loose', 10) + 4)
        out += f'    <path d="{d}" fill="{of}" stroke="{ofl}"/>\n'
        out += f'    <path d="M{205 + 30 * B["dp"]:.1f} {B["sh"] + 8:.1f} C{205 + 44 * B["dp"]:.1f} {B["sh"] + 60:.1f} {205 + 44 * B["dp"]:.1f} {ohem - 40:.1f} {205 + 44 * B["dp"]:.1f} {ohem:.1f} L{205 + 50 * B["dp"]:.1f} {ohem:.1f} C{205 + 50 * B["dp"]:.1f} {ohem - 60:.1f} {205 + 50 * B["dp"]:.1f} {B["sh"] + 40:.1f} {205 + 38 * B["dp"]:.1f} {B["sh"] + 6:.1f} Z" fill="{ofs}" stroke="none"/>\n'
        out += f'    <path d="M{205 + 40 * B["dp"]:.1f} {B["sh"] + 20:.1f} L{205 + 44 * B["dp"]:.1f} {ohem:.1f}" fill="none" stroke="{ofl}" stroke-width="1.6"/>\n'
    for fn in c.get('extras', []):
        out += fn('side', B, c)
    out += '  </g>\n'
    out += heads['behind_near']
    # the near arm
    UPn, FOn, _ = arms[-1]
    out += f'  <g {G}>\n' + skin_arm(UPn[0], UPn[1], FOn[1], c, B, 'right', c.get('gloves') if c.get('long_gloves', True) else None)
    so = outer if (outer and outer.get('sleeves', 'none') != 'none') else top
    if so.get('sleeves', 'none') != 'none':
        out += sleeve(UPn[0], UPn[1], FOn[1], so['sleeves'], so['col'], B, 'right')
    elif top['kind'] != 'none':
        g0 = outer or top; gf, gfs, gfl = g0['col']; S = UPn[0]
        out += f'    <path d="M{S[0] - 22:.1f} {S[1] - 14:.1f} C{S[0] - 4:.1f} {S[1] - 22:.1f} {S[0] + 16:.1f} {S[1] - 16:.1f} {S[0] + 22:.1f} {S[1] - 2:.1f} L{S[0] + 14:.1f} {S[1] + 4:.1f} C{S[0] + 6:.1f} {S[1] - 8:.1f} {S[0] - 8:.1f} {S[1] - 8:.1f} {S[0] - 18:.1f} {S[1] - 2:.1f} Z" fill="{gf}" stroke="{gfl}"{(" transform=" + chr(34) + body_tf + chr(34)) if False else ""}/>\n'
    out += '  </g>\n'
    W = FOn[1]; ang = math.degrees(math.atan2(FOn[1][1] - FOn[0][1], FOn[1][0] - FOn[0][0]))
    out += hand(W, ang, c, 'fist' if run else 'relaxed', c['gloves'][0] if c.get('gloves') else None, B['s'] ** 0.3)
    out += f'  <g transform="{head_tf}">\n{heads["head"]}  </g>\n' if run else heads['head']
    return out

def svg(body, note, wide=False):
    vb, w = ('-50 0 480 830', 480) if wide else ('0 0 400 830', 400)
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}" width="{w}" height="830">\n  <!-- {note} -->\n{body}</svg>\n'

def all_views(c):
    return {'front': svg(front_view(c), f'{c["name"]}, front view (cast generator)'),
            'side': svg(side_view(c), f'{c["name"]}, side view facing right'),
            'back': svg(front_view(c, back=True), f'{c["name"]}, back view'),
            'run': svg(side_view(c, run=True), f'{c["name"]}, running, side view', wide=True)}
