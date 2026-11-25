# Ash (Kalos): side, back and running views built on the anatomy rig (rig.py), with every rule in QC.md.
# Writes ash-kalos-side.svg, ash-kalos-back.svg, ash-kalos-run.svg.
import pathlib, re
from rig import *
from rig import _len, _sub, _add, _mul
D = pathlib.Path(__file__).parent
SK, SKS, SKL = '#f5c9a2', '#e3a07f', '#8a4f3c'
HR, HRS, HRL, HRH = '#2a3044', '#1b1f2e', '#12141e', '#4b5a7e'
JK, JKS, JKL, JKI, JKD = '#2f6ad0', '#2447a8', '#142a66', '#1e3f96', '#14306e'
WH, WHS, WHL = '#eef1f8', '#d7dbe6', '#6a7390'
SH, SHL = '#2b2b35', '#15151b'
JN, JNS, JND, JNL = '#5a77a2', '#3f5284', '#34466f', '#26355a'
CP, CPS, CPL, BL, BLS = '#e2383a', '#b2234a', '#6a1420', '#dfe3ea', '#b9c0ce'
GL, GLL, CF = '#2c2d36', '#15151b', '#d42a30'
SO, SOS, SOL, TG = '#e0353a', '#b2234a', '#eef0f4', '#f36a6e'
G = 'stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"'

def mirror(d):
    out, xy = [], 0
    for t in re.findall(r'[A-Za-z]|-?\d+\.?\d*', d):
        if t.isalpha(): out.append(t); xy = 0
        else:
            v = float(t)
            if xy == 0: v = 400 - v
            out.append(f'{v:g}'); xy ^= 1
    return ' '.join(out)

def svg(body, note, wide=False):
    vb, w = ('-50 0 480 830', 480) if wide else ('0 0 400 830', 400)
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}" width="{w}" height="830">\n  <!-- {note} -->\n{body}</svg>\n'

# ------------------------------------------------------------------ shared pieces
def fist_side(x, y, ang, scale=1.0):
    """A gloved fist seen from the side at a wrist (x, y), pointing along `ang` degrees; a red cuff at the wrist."""
    return f'''    <g transform="translate({x:.1f} {y:.1f}) rotate({ang:.1f}) scale({scale})">
      <path d="M-2 -11 L8 -11 L8 11 L-2 11 Z" fill="{CF}" stroke="{CPL}" stroke-width="2"/>
      <path d="M6 -14 C20 -17 34 -14 38 -2 C40 10 34 18 22 19 C12 20 6 16 6 6 Z" fill="{GL}" stroke="{GLL}" stroke-width="2.4"/>
      <path d="M28 -12 L30 16 M20 -14 L22 18" fill="none" stroke="#4a4b58" stroke-width="1.3"/>
      <path d="M10 -14 C14 -22 24 -22 26 -14" fill="{GL}" stroke="{GLL}" stroke-width="2"/>
    </g>
'''

def fist_back(x, y, s=1):
    return f'''    <path d="M{x-13} {y-6} L{x+13} {y-6} L{x+13} {y+6} L{x-13} {y+6} Z" fill="{CF}" stroke="{CPL}" stroke-width="2"/>
    <path d="M{x-15} {y+4} C{x-19} {y+22} {x-14} {y+38} {x} {y+40} C{x+14} {y+38} {x+19} {y+22} {x+15} {y+4} Z" fill="{GL}" stroke="{GLL}" stroke-width="2.4"/>
    <path d="M{x-10} {y+30} Q{x} {y+34} {x+10} {y+30}" fill="none" stroke="#4a4b58" stroke-width="1.3"/>
'''

def shoe_side(ax, ay, ang=0, dark=False):
    """The sneaker from the side, its ankle opening at (ax, ay), turned by ang."""
    f, sh = (SOS, '#8f1a3a') if dark else (SO, SOS)
    return f'''    <g transform="translate({ax - 212:.1f} {ay - 762:.1f}) rotate({ang:.1f} 212 762)" {G} stroke="{CPL}">
      <path d="M188 760 L234 756 C248 764 260 772 270 782 C276 790 272 800 262 802 L188 802 C180 800 178 790 180 780 Z" fill="{f}"/>
      <path d="M236 758 C250 766 262 774 270 782 C276 790 272 800 262 802 L246 802 C254 792 250 776 236 758 Z" fill="{sh}" stroke="none"/>
      <path d="M178 796 L272 796 C276 802 272 810 264 810 L184 810 C178 810 176 802 178 796 Z" fill="{SOL}" stroke="{WHL}"/>
      <path d="M250 782 C260 784 268 790 272 796 L248 796 Z" fill="{SOL}" stroke="{WHL}" stroke-width="1.6"/>
      <path d="M210 758 L234 754 L248 770 L226 774 Z" fill="{TG}" stroke="{CPL}" stroke-width="1.6"/>
      <path d="M216 760 L228 768 M222 757 L236 766 M229 759 L242 769" fill="none" stroke="{SOL}" stroke-width="1.6"/>
      <path d="M192 788 C208 780 226 778 242 782" fill="none" stroke="{GL}" stroke-width="4"/>
      <path d="M182 768 L192 766 L192 786 L182 788 Z" fill="{GL}" stroke="{GLL}" stroke-width="1.6"/>
    </g>
'''

def side_head():
    # the profile: forehead, a small upturned nose, a flat-topped open mouth, an angled chin and jaw; a big eye; thick
    # hair over the ear; the cap at the front view's real size
    return f'''  <g {G}>
    <path d="M214 96 C190 94 166 98 154 108 L126 110 L152 120 L122 130 L150 136 L126 150 L154 150 L144 166 L166 158 L170 174 L184 162 L192 170 L200 156 L206 150 Z" fill="{HR}" stroke="{HRL}"/>
    <path d="M154 108 L126 110 L152 120 L122 130 L150 136 L126 150 L154 150 L144 166 L162 156 C158 140 156 124 160 110 Z" fill="{HRS}" stroke="none"/>
    <path d="M166 116 L148 122 M168 132 L150 140" fill="none" stroke="{HRH}" stroke-width="1.4"/>
    <path d="M206 170 L230 174 C228 188 230 200 234 212 L206 214 C206 200 206 186 206 170 Z" fill="{SK}" stroke="{SKL}"/>
    <path d="M206 170 C216 180 226 186 232 186 L232 198 C222 198 212 192 206 184 Z" fill="{SKS}" stroke="none"/>
    <path d="M204 96 C226 90 246 96 252 110 C254 118 254 126 256 136 L263 150 L255 154 L256 160 L251 164 L254 169 L248 176 L240 184 L214 172 C208 166 204 160 204 150 Z" fill="{SK}" stroke="{SKL}"/>
    <path d="M208 158 L214 172 L240 184 L230 186 C222 184 214 178 208 170 Z" fill="{SKS}" stroke="none"/>
    <path d="M212 104 C226 100 240 102 250 108 L252 116 C238 110 224 110 212 114 Z" fill="{SKS}" stroke="none"/>
    <clipPath id="se"><path d="M232 124 C239 120 246 120 250 123 L249 150 C243 152 237 152 233 149 C231 140 231 132 232 124 Z"/></clipPath>
    <path d="M232 124 C239 120 246 120 250 123 L249 150 C243 152 237 152 233 149 C231 140 231 132 232 124 Z" fill="#fbfbff" stroke="none"/>
    <g clip-path="url(#se)" stroke="none"><ellipse cx="244" cy="138" rx="6.5" ry="14" fill="#6b3f22"/><ellipse cx="244" cy="144" rx="5" ry="6" fill="#a8703f"/><rect x="232" y="120" width="20" height="7" fill="#2d170a"/><ellipse cx="245.5" cy="139" rx="3" ry="8" fill="#1e0f06"/><ellipse cx="242" cy="131" rx="2.2" ry="3" fill="#fbfbff"/><circle cx="247" cy="146" r="1.2" fill="#fbfbff"/></g>
    <path d="M228 126 C234 117 244 116 252 120 L251 124 C244 121 236 122 231 129 Z M228 126 L222 130 L229 129 Z" fill="{HRL}" stroke="none"/>
    <path d="M235 151 Q241 153 247 151" fill="none" stroke="{SKL}" stroke-width="1.2"/>
    <path d="M230 114 L250 111 L250 115 L231 118 Z" fill="{HR}" stroke="{HRL}" stroke-width="1.2"/>
    <path d="M224 156 L229 155 L225 159 L230 158" fill="none" stroke="#d29a7e" stroke-width="1.3"/>
    <ellipse cx="230" cy="162" rx="6" ry="2.8" fill="#f4a3a0" opacity=".3" stroke="none"/>
    <path d="M249 163 L257 162 L254 168 Z" fill="#4e1416" stroke="#3d1012" stroke-width="1.2"/>
    <path d="M198 106 C188 120 188 140 192 156 L198 148 L202 162 L208 146 L212 156 L216 128 L218 110 Z" fill="{HR}" stroke="{HRL}"/>
    <path d="M212 100 C226 98 240 98 252 102 L246 110 L256 119 L240 116 L245 131 L230 118 L226 132 L220 112 L214 120 Z" fill="{HR}" stroke="{HRL}"/>
    <path d="M212 100 C226 98 240 98 252 102 L252 108 C240 104 226 104 212 106 Z" fill="{HRS}" stroke="none"/>
  </g>
  <g transform="translate(200 102) scale(.86 .8) translate(-200 -102)" {G} stroke="{CPL}">
    <path d="M150 106 C144 70 168 46 202 44 C234 46 252 64 254 102 Z" fill="{CP}"/>
    <path d="M150 106 C146 80 158 60 176 50 C164 66 160 86 162 106 Z" fill="{CPS}" stroke="none"/>
    <path d="M152 104 C152 96 158 92 166 92 L166 104 Z" fill="{HR}" stroke="{HRL}" stroke-width="1.6"/>
    <path d="M152 100 L170 100" fill="none" stroke="{CPL}" stroke-width="2"/>
    <path d="M236 100 C236 82 240 72 248 70 L251 77 C246 80 244 88 244 100 Z" fill="#f3f3f6" stroke="{WHL}" stroke-width="1.6"/>
    <path d="M200 46 C214 60 222 80 224 102" fill="none" stroke-width="1.4"/>
    <circle cx="202" cy="45" r="3.6" fill="{CP}"/>
    <path d="M238 100 C260 100 282 102 296 108 C298 113 294 117 288 115 C272 110 256 108 238 108 Z" fill="{BL}" stroke="{WHL}"/>
    <path d="M238 108 C256 108 272 110 288 115 C284 118 278 118 272 117 C260 114 250 112 238 112 Z" fill="{BLS}" stroke="{WHL}" stroke-width="1.6"/>
  </g>
'''

def jeans_leg(bones, outer_left=True, dark=False, back_view=False, bend_side=None):
    """A loose jeans leg round its bones; shadow on the side away from the light; knee folds; bunching at the hem."""
    fill = JND if dark else JN
    L = R = JEANS
    out = f'    <path d="{limb(bones, L, R, cap_start=0.3, cap_end=0)}" fill="{fill}"/>\n'
    # shadow: the side whose normal points right (away from the upper-left light)
    p, tg = point_on(bones, 0.5); left_normal_x = -tg[1]
    side = 'left' if left_normal_x > 0 else 'right'
    out += f'    <path d="{strip(bones, L, R, side, 0.36)}" fill="{JNS if not dark else "#2c3a5c"}" stroke="none"/>\n'
    # folds: across the knee (two, bowed), a drape line, bunching above the hem
    kt = _len(_sub(bones[1], bones[0])) / (_len(_sub(bones[1], bones[0])) + _len(_sub(bones[2], bones[1])))
    out += f'    <path d="{across(bones, kt - 0.03, L, R, 5, (0.8, 0.5) if side == "right" else (0.5, 0.8))} {across(bones, kt + 0.04, L, R, 5, (0.75, 0.45) if side == "right" else (0.45, 0.75))}" fill="none" stroke-width="1.4"/>\n'
    out += f'    <path d="{across(bones, 0.93, L, R, -3, (0.9, 0.9))} {across(bones, 0.97, L, R, 3, (0.9, 0.9))}" fill="none" stroke-width="1.3"/>\n'
    if bend_side:
        # pull folds from the top to the bent knee, on the inside of the bend
        a, _ = point_on(bones, 0.12); b, tgb = point_on(bones, kt - 0.06)
        nb = (-tgb[1], tgb[0]); sgn = 1 if bend_side == 'left' else -1
        b1 = _add(b, _mul(nb, sgn * 18)); a1 = _add(a, _mul(nb, sgn * 8))
        out += f'    <path d="M{a1[0]:.1f} {a1[1]:.1f} Q{(a1[0]+b1[0])/2 + nb[0]*sgn*10:.1f} {(a1[1]+b1[1])/2 + nb[1]*sgn*10:.1f} {b1[0]:.1f} {b1[1]:.1f}" fill="none" stroke-width="1.4"/>\n'
    return out

def arm(upper, fore, near=True, dark=False):
    """Upper arm and forearm round their bones (anime shapes), the wide sleeve over the upper arm, its white cuff and the
    dark inside at the opening."""
    sk, sks = (SKS, '#cf8d6e') if dark else (SK, SKS)
    jk, jks = (JKS, JKD) if dark else (JK, JKS)
    out = f'    <path d="{limb(fore, FOREARM_OUT, FOREARM_IN)}" fill="{sk}" stroke="{SKL}"/>\n'
    out += f'    <path d="{limb(upper, UPPER_ARM, UPPER_ARM, cap_start=0.05)}" fill="{sk}" stroke="{SKL}"/>\n'
    p, tg = point_on(upper, 0.5); side = 'left' if -tg[1] > 0 else 'right'
    out += f'    <path d="{strip(upper, UPPER_ARM, UPPER_ARM, side, 0.35, t0=0.6)}" fill="{sks}" stroke="none"/>\n'
    out += f'    <path d="{strip(fore, FOREARM_OUT, FOREARM_IN, "left" if -point_on(fore, .5)[1][1] > 0 else "right", 0.35)}" fill="{sks}" stroke="none"/>\n'
    # the sleeve: wide, over the top 70% of the upper arm
    s0 = upper[0]; s1 = _add(upper[0], _mul(_sub(upper[1], upper[0]), 0.72))
    sl = [s0, s1]
    out += f'    <path d="{limb(sl, SLEEVE, SLEEVE, cap_start=0.45, cap_end=0)}" fill="{jk}" stroke="{JKL}"/>\n'
    out += f'    <path d="{strip(sl, SLEEVE, SLEEVE, side, 0.4)}" fill="{jks}" stroke="none"/>\n'
    out += f'    <path d="{across(sl, 0.35, SLEEVE, SLEEVE, 4, (0.8, 0.5))} {across(sl, 0.62, SLEEVE, SLEEVE, 4, (0.7, 0.6))}" fill="none" stroke="{JKL}" stroke-width="1.4"/>\n'
    a = across(sl, 0.97, SLEEVE, SLEEVE, 0, (1, 1))
    out += f'    <path d="{a}" fill="none" stroke="{WHL}" stroke-width="9"/>\n    <path d="{a}" fill="none" stroke="{WH}" stroke-width="6"/>\n'
    return out

# ------------------------------------------------------------------ BACK: standing, legs apart, arms hanging a little out
LEG_L = [(178, 432), (166, 616), (156, 766)]
LEG_R = [(400 - x, y) for x, y in LEG_L]
ARM_L = ([(138, 238), (122, 336)], [(122, 336), (114, 442)])
ARM_R = ([(262, 238), (278, 336)], [(278, 336), (286, 442)])
def heel(cx, ang):
    return f'''    <g transform="rotate({ang} {cx} 780)" {G} stroke="{CPL}">
      <path d="M{cx-21} 756 L{cx+21} 756 C{cx+25} 772 {cx+25} 790 {cx+21} 802 C{cx+13} 812 {cx-13} 812 {cx-21} 802 C{cx-25} 790 {cx-25} 772 {cx-21} 756 Z" fill="{SO}"/>
      <path d="M{cx+6} 756 L{cx+21} 756 C{cx+25} 772 {cx+25} 790 {cx+21} 802 C{cx+17} 806 {cx+12} 808 {cx+6} 809 Z" fill="{SOS}" stroke="none"/>
      <path d="M{cx-23} 798 C{cx-13} 806 {cx+13} 806 {cx+23} 798 L{cx+23} 810 C{cx+13} 816 {cx-13} 816 {cx-23} 810 Z" fill="{SOL}" stroke="{WHL}"/>
      <path d="M{cx-6} 760 L{cx+6} 760 L{cx+6} 788 L{cx-6} 788 Z" fill="{GL}" stroke="{GLL}" stroke-width="1.6"/>
    </g>
'''
back = f'''  <!-- the hair's back spikes behind everything -->
  <g {G}>
    <path d="M146 96 C138 110 136 126 140 142 L120 146 L142 154 L126 166 L148 168 C152 172 156 174 160 174 L158 100 Z" fill="{HR}" stroke="{HRL}"/>
    <path d="{mirror('M146 96 C138 110 136 126 140 142 L120 146 L142 154 L126 166 L148 168 C152 172 156 174 160 174 L158 100 Z')}" fill="{HRS}" stroke="{HRL}"/>
  </g>
  <!-- shoes from behind (heels), feet turned a little out, then the jeans over them -->
{heel(156, 8)}{heel(244, -8)}  <g {G} stroke="{JNL}">
    <path d="M140 404 Q200 414 260 404 L262 452 C246 466 224 474 200 476 C176 474 154 466 138 452 Z" fill="{JN}"/>
{jeans_leg(LEG_L)}{jeans_leg(LEG_R)}    <path d="M200 414 L200 470" fill="none" stroke-width="1.6"/>
    <path d="M152 428 L188 430 L186 468 L170 474 L154 468 Z M248 428 L212 430 L214 468 L230 474 L246 468 Z" fill="{JN}" stroke-width="1.6"/>
    <path d="M154 434 L186 436 M246 434 L214 436" fill="none" stroke-width="1.2" stroke-dasharray="3 2"/>
    <path d="M152 480 Q170 490 192 486 M248 480 Q230 490 208 486" fill="none" stroke-width="1.4"/>
  </g>
  <!-- the jacket's back, hanging straight from the shoulders; the collar standing behind the neck -->
  <g {G} stroke="{JKL}">
    <path d="M130 396 Q200 408 270 396 L272 418 Q200 428 128 418 Z" fill="{SH}" stroke="{SHL}"/>
    <path d="M182 206 L130 222 C122 236 124 252 132 266 C131 302 129 350 128 398 Q200 410 272 398 C271 350 269 302 268 266 C276 252 278 236 270 222 L218 206 Z" fill="{JK}"/>
    <path d="M232 220 C248 260 254 320 254 404 L272 398 C271 350 269 302 268 266 C276 252 278 236 270 222 Z" fill="{JKS}" stroke="none"/>
    <path d="M182 206 L130 222 M218 206 L270 222" fill="none" stroke-width="1.4"/>
    <path d="M140 270 C140 312 138 356 138 400 M260 270 C260 312 262 356 262 400" fill="none" stroke="{WH}" stroke-width="5"/>
    <path d="M128 388 Q200 400 272 388 L272 398 Q200 410 128 398 Z" fill="{WH}" stroke="{WHL}"/>
    <path d="M160 236 C166 290 166 340 160 384 M240 236 C234 290 234 340 240 384 M180 300 Q200 310 220 300 M176 360 Q200 368 224 360" fill="none" stroke-width="1.4"/>
    <path d="M176 210 C174 198 176 186 182 178 C194 174 206 174 218 178 C224 186 226 198 224 210 C212 206 188 206 176 210 Z" fill="{JK}"/>
    <path d="M182 178 C194 174 206 174 218 178" fill="none" stroke="{WH}" stroke-width="2.4"/>
  </g>
  <!-- the arms hanging a little out, wide sleeves, gloved fists from behind -->
  <g {G}>
{arm(*ARM_L)}{arm(*ARM_R)}{fist_back(113, 446)}{fist_back(287, 446)}  </g>
  <!-- the neck, ears half under the hair, the back of the head, the cap from behind -->
  <g {G}>
    <path d="M184 160 L216 160 L218 206 C206 212 194 212 182 206 Z" fill="{SK}" stroke="{SKL}"/>
    <path d="M184 160 L216 160 L216 188 C204 192 196 192 184 188 Z" fill="{SKS}" stroke="none"/>
    <path d="M150 128 C140 124 136 138 139 148 C141 155 147 158 151 154 Z" fill="{SK}" stroke="{SKL}"/>
    <path d="{mirror('M150 128 C140 124 136 138 139 148 C141 155 147 158 151 154 Z')}" fill="{SK}" stroke="{SKL}"/>
    <path d="M146 100 C144 76 166 56 200 54 C234 56 256 76 254 100 C255 118 252 134 246 146 L264 154 L244 158 L254 172 L234 166 L234 180 L220 168 L212 182 L200 170 L188 182 L180 168 L166 180 L166 166 L146 172 L156 158 L136 154 L154 146 C148 134 145 118 146 100 Z" fill="{HR}" stroke="{HRL}"/>
    <path d="M142 108 C136 120 136 134 140 146 L146 140 L150 148 L156 130 Z M258 108 C264 120 264 134 260 146 L254 140 L250 148 L244 130 Z" fill="{HR}" stroke="{HRL}"/>
    <path d="M220 70 C244 86 254 116 246 146 L264 154 L244 158 L254 172 L234 166 L234 180 L220 168 L212 182 L200 170 C222 146 230 108 220 70 Z" fill="{HRS}" stroke="none"/>
    <path d="M178 124 L184 150 M200 118 L202 152 M222 124 L216 150" fill="none" stroke="{HRH}" stroke-width="1.4"/>
  </g>
  <g transform="translate(200 102) scale(.86 .8) translate(-200 -102)" {G} stroke="{CPL}">
    <path d="M144 104 C138 62 168 34 200 32 C232 34 262 62 256 104 Z" fill="{CP}"/>
    <path d="M228 40 C248 54 258 76 256 104 L240 104 C242 80 238 58 224 38 Z" fill="{CPS}" stroke="none"/>
    <path d="M178 104 C178 90 188 82 200 82 C212 82 222 90 222 104 Z" fill="{HR}" stroke="{HRL}" stroke-width="2"/>
    <path d="M176 98 L224 98 L224 106 L176 106 Z" fill="#a3181e" stroke-width="1.6"/>
    <circle cx="200" cy="102" r="3" fill="#c9ccd6" stroke="{WHL}" stroke-width="1.2"/>
    <path d="M200 34 L200 82 M170 42 L164 104 M230 42 L236 104" fill="none" stroke-width="1.4"/>
    <circle cx="200" cy="33" r="4" fill="{CP}"/>
  </g>
'''
(D / 'ash-kalos-back.svg').write_text(svg(back, 'Ash (Kalos), back view: standing, legs apart, arms hanging a little out; built on rig.py.'), encoding='utf-8')

# ------------------------------------------------------------------ SIDE: standing, facing right; the far leg a little back
FAR = [(200, 434), (190, 616), (178, 768)]
NEAR = [(212, 434), (218, 616), (210, 768)]
UP = [(212, 232), (206, 332)]; FO = [(206, 332), (220, 426)]
JEANS_SB = [(0, 40), (0.12, 43), (0.4, 32), (0.95, 29), (1, 30)]
JEANS_SF = [(0, 30), (0.4, 30), (0.95, 28), (1, 30)]
def side_leg(bones, dark):
    fill = JND if dark else JN
    out = f'    <path d="{limb(bones, JEANS_SB, JEANS_SF, cap_start=0.3, cap_end=0)}" fill="{fill}"/>\n'
    out += f'    <path d="{strip(bones, JEANS_SB, JEANS_SF, "right", 0.36)}" fill="{"#2c3a5c" if dark else JNS}" stroke="none"/>\n'
    if not dark:
        kt = 0.55
        out += f'    <path d="{across(bones, kt - 0.02, JEANS_SB, JEANS_SF, 4, (0.2, 0.85))} {across(bones, kt + 0.04, JEANS_SB, JEANS_SF, 4, (0.85, 0.2))}" fill="none" stroke-width="1.4"/>\n'
        out += f'    <path d="{across(bones, 0.93, JEANS_SB, JEANS_SF, -3, (0.9, 0.9))} {across(bones, 0.97, JEANS_SB, JEANS_SF, 3, (0.9, 0.9))}" fill="none" stroke-width="1.3"/>\n'
        out += f'    <path d="{across(bones, 0.16, JEANS_SB, JEANS_SF, 6, (0.95, 0.3))}" fill="none" stroke-width="1.4"/>\n'
    return out
side = f'''  <!-- the far leg a little back, darker; its shoe; then the near shoe and leg -->
{shoe_side(176, 762, 0, True)}  <g {G} stroke="{JNL}">
{side_leg(FAR, True)}  </g>
{shoe_side(210, 762)}  <g {G} stroke="{JNL}">
    <path d="M166 404 C160 430 162 456 178 470 C200 478 228 474 246 462 L250 404 Z" fill="{JN}"/>
{side_leg(NEAR, False)}  </g>
  <!-- the jacket in profile: hanging straight from the shoulder blades and the chest, hem level; the collar standing, its top rolling forward -->
  <g {G} stroke="{JKL}">
    <path d="M164 398 L250 400 L250 420 L164 418 Z" fill="{SH}" stroke="{SHL}"/>
    <path d="M188 210 C186 198 190 188 198 184 L210 186 C206 194 206 202 208 210 Z" fill="{JKI}"/>
    <path d="M190 206 C172 212 160 230 158 252 C156 300 160 352 162 404 L250 406 C250 360 252 320 254 290 C258 262 254 236 240 214 L226 204 Z" fill="{JK}"/>
    <path d="M236 214 C248 240 250 266 246 290 C244 320 244 360 244 406 L250 406 C250 360 252 320 254 290 C258 262 254 236 240 214 Z" fill="{JKS}" stroke="none"/>
    <path d="M162 392 L250 394 L250 406 L162 404 Z" fill="{WH}" stroke="{WHL}"/>
    <path d="M249 232 C253 262 251 300 249 330 C249 360 249 380 249 393" fill="none" stroke="{WH}" stroke-width="3"/>
    <path d="M222 210 C230 200 236 192 244 184 C234 186 226 190 218 196 Z" fill="{JK}"/>
    <path d="M222 210 C232 218 238 228 240 238 L236 240 C232 230 228 220 220 214 Z" fill="{WH}" stroke="{WHL}" stroke-width="1.8"/>
    <path d="M244 184 C234 186 226 190 218 196" fill="none" stroke="{WH}" stroke-width="2.2"/>
    <path d="M232 262 C236 300 234 340 236 380 M176 300 C176 340 174 370 176 392 M190 370 C194 380 194 388 190 394" fill="none" stroke-width="1.4"/>
  </g>
  <!-- the near arm, hanging with a slight bend; wide sleeve; a gloved fist -->
  <g {G}>
{arm(UP, FO)}{fist_side(220, 426, 82)}  </g>
{side_head()}'''
(D / 'ash-kalos-side.svg').write_text(svg(side, 'Ash (Kalos), side view facing right, standing; built on rig.py.'), encoding='utf-8')

# ------------------------------------------------------------------ RUN: side, facing right; body leaning 15 degrees in
P = (170, 440)
H1 = (174, 444); K1 = angle_pt(H1, 24, 176); A1 = angle_pt(K1, 98, 150)          # the near leg drives forward
H2 = (166, 440); K2 = angle_pt(H2, 102, 180); A2 = angle_pt(K2, 138, 140)         # the far leg pushes off behind
def rot(pt, deg, c=P):
    r = math.radians(deg); x, y = pt[0] - c[0], pt[1] - c[1]
    return (c[0] + x * math.cos(r) - y * math.sin(r), c[1] + x * math.sin(r) + y * math.cos(r))
S1 = rot((196, 234), 15); E1 = angle_pt(S1, 122, 104); W1 = angle_pt(E1, 168, 92)   # near arm swings back
S2 = rot((204, 238), 15); E2 = angle_pt(S2, 68, 104); W2 = angle_pt(E2, -62, 92)    # far arm swings forward
neck = rot((216, 210), 15)
run = f'''  <!-- the far arm, forward (behind the body), darker -->
  <g {G}>
{arm([S2, E2], [E2, W2], dark=True)}{fist_side(W2[0], W2[1], -62)}  </g>
  <!-- the far leg pushing off behind, darker, its foot on its toes -->
{shoe_side(A2[0], A2[1], 48, True)}  <g {G} stroke="{JNL}">
    <path d="{limb([H2, K2, A2], JEANS, JEANS, cap_start=0.3, cap_end=0)}" fill="{JND}"/>
    <path d="{strip([H2, K2, A2], JEANS, JEANS, 'left', 0.34)}" fill="#2c3a5c" stroke="none"/>
  </g>
  <!-- the near leg driving forward, the knee high, the foot about to land -->
{shoe_side(A1[0], A1[1], -6)}  <g {G} stroke="{JNL}">
{jeans_leg([H1, K1, A1], bend_side='left')}  </g>
  <!-- the seat, joining both legs to the body -->
  <g {G} stroke="{JNL}">
    <path d="M140 412 C134 440 140 468 160 480 C182 488 206 482 222 468 L226 418 Z" fill="{JN}"/>
  </g>
  <!-- the body leaning into the run; the jacket hem trailing a little behind -->
  <g transform="rotate(15 {P[0]} {P[1]}) translate(-22 6)" {G} stroke="{JKL}">
    <path d="M164 398 L250 400 L250 420 L164 418 Z" fill="{SH}" stroke="{SHL}"/>
    <path d="M188 210 C186 198 190 188 198 184 L210 186 C206 194 206 202 208 210 Z" fill="{JKI}"/>
    <path d="M190 206 C172 212 160 230 158 252 C156 300 156 352 150 406 L250 406 C250 360 252 320 254 290 C258 262 254 236 240 214 L226 204 Z" fill="{JK}"/>
    <path d="M150 392 L158 410 L142 416 Z" fill="{JK}"/>
    <path d="M236 214 C248 240 250 266 246 290 C244 320 244 360 244 406 L250 406 C250 360 252 320 254 290 C258 262 254 236 240 214 Z" fill="{JKS}" stroke="none"/>
    <path d="M150 392 L250 394 L250 406 L148 406 Z" fill="{WH}" stroke="{WHL}"/>
    <path d="M249 232 C253 262 251 300 249 330 C249 360 249 380 249 393" fill="none" stroke="{WH}" stroke-width="3"/>
    <path d="M222 210 C230 200 236 192 244 184 C234 186 226 190 218 196 Z" fill="{JK}"/>
    <path d="M222 210 C232 218 238 228 240 238 L236 240 C232 230 228 220 220 214 Z" fill="{WH}" stroke="{WHL}" stroke-width="1.8"/>
    <path d="M244 184 C234 186 226 190 218 196" fill="none" stroke="{WH}" stroke-width="2.2"/>
    <path d="M232 262 C236 300 234 340 236 380 M172 300 C170 340 164 370 160 392" fill="none" stroke-width="1.4"/>
  </g>
  <!-- the near arm swinging back -->
  <g {G}>
{arm([S1, E1], [E1, W1])}{fist_side(W1[0], W1[1], 168)}  </g>
  <!-- the head forward with the body -->
  <g transform="translate({neck[0] - 216 - 6:.1f} {neck[1] - 210 + 4:.1f}) rotate(8 216 210)">
{side_head().replace('id="se"', 'id="re"').replace('url(#se)', 'url(#re)')}  </g>
'''
(D / 'ash-kalos-run.svg').write_text(svg(run, 'Ash (Kalos), running, side view facing right; built on rig.py.', wide=True), encoding='utf-8')
print('ok', [round(v) for v in (*K1, *A1, *K2, *A2, *W1, *W2)])
