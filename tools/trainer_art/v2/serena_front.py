# Serena (XYZ look, data/wild_characters.json), front view, built like Ash's: to the anatomy rulebook
# (reports/Free anime anatomy drawing references.md) and QC.md. A 10-year-old girl about 5.75 heads tall (head 130:
# crown 52, chin 182; soles 800), slim, long legs; a soft kid face with big round blue eyes and a lash flick; a short
# honey-blonde bob to the chin with side-swept bangs and the ends flicking out; the pink hat with a darker band; a red
# sleeveless long coat open at the front over a light pink dress; Ash's blue ribbon at the collar; dark grey thigh-high
# socks; brown boots. Pose: weight on her right leg (that hip up), shoulders the other way, head tilted, waving.
# Flat colours, one hard hue-shifted shadow away from the light (upper left), lines a dark shade of their colour.
# Writes serena-xyz2.svg.
import pathlib, re
from rig import limb, strip, across, point_on, angle_pt
from hair import lock, shine, mirror_locks
D = pathlib.Path(__file__).parent

SK, SKS, SKL = '#fbd9bd', '#f0b29a', '#9a5a46'
HR, HRS, HRL, HRH = '#e0b25e', '#c48e40', '#7a5226', '#f6d792'
HT, HTS, HTB, HTL = '#f29bb8', '#d9739a', '#c93a6c', '#8a2a4e'
CT, CTS, CTI, CTL = '#d6262e', '#a8183a', '#8e1630', '#6a1020'
DR, DRS, DRL = '#f7c9d6', '#e6a0b8', '#9a4a64'
RB, RBS, RBL = '#3a78d8', '#2a56a8', '#1d3a78'
SO, SOS, SOL = '#4a4a52', '#35353d', '#202026'
BT, BTS, BTL, BTD = '#7a4a2a', '#5a3420', '#3a2010', '#4a2c18'
EY, EYD, EYL = '#3a78d8', '#1d3a78', '#8cbcf2'

def mirror(d):
    out, xy = [], 0
    for t in re.findall(r'[A-Za-z]|-?\d+\.?\d*', d):
        if t.isalpha(): out.append(t); xy = 0
        else:
            v = float(t)
            if xy == 0: v = 400 - v
            out.append(f'{v:g}'); xy ^= 1
    return ' '.join(out)

def locks(ls, fill, line, w=1.6, hi=None):
    out = ''.join(f'    <path d="{lock(*k)}" fill="{fill}" stroke="{line}" stroke-width="{w}" stroke-linejoin="round"/>\n' for k in ls)
    if hi:
        out += ''.join(f'    <path d="{shine(k[0], k[1], k[2], k[3], k[5])}" fill="none" stroke="{hi}" stroke-width="1.4" stroke-linecap="round"/>\n' for k in ls[::2])
    return out

# ---------------------------------------------------------------- legs (girl, slim): outer / inner profiles, t 0 hip .. 1 ankle
LEG_OUT = [(0, 23), (0.2, 20), (0.47, 13), (0.53, 13), (0.63, 15), (0.82, 10.5), (0.95, 8.2), (1, 8)]
LEG_IN = [(0, 21), (0.2, 17), (0.47, 12), (0.53, 12), (0.65, 13.5), (0.83, 9.5), (1, 7.5)]
SOCK_OUT = [(t, r + 1.4) for t, r in LEG_OUT]; SOCK_IN = [(t, r + 1.4) for t, r in LEG_IN]
LL = [(182, 448), (180, 606), (182, 760)]           # her right leg: the weight leg, straight under the body
LR = [(218, 452), (228, 600), (248, 750)]           # her left leg: relaxed, the knee in a little, the foot turned out

def leg(bones, outer_left, sock_top):
    L, R = (LEG_OUT, LEG_IN) if outer_left else (LEG_IN, LEG_OUT)
    SL, SR = (SOCK_OUT, SOCK_IN) if outer_left else (SOCK_IN, SOCK_OUT)
    cid = f'sock{bones[0][0]}'
    out = f'    <path d="{limb(bones, L, R, cap_start=0.2, cap_end=0)}" fill="{SK}" stroke="{SKL}"/>\n'
    out += f'    <path d="{strip(bones, L, R, "right", 0.34, t0=0, t1=0.3)}" fill="{SKS}" stroke="none"/>\n'
    out += f'    <clipPath id="{cid}"><rect x="100" y="{sock_top}" width="200" height="300"/></clipPath>\n'
    out += f'    <g clip-path="url(#{cid})">\n'
    out += f'    <path d="{limb(bones, SL, SR, cap_start=0.2, cap_end=0)}" fill="{SO}" stroke="{SOL}"/>\n'
    out += f'    <path d="{strip(bones, SL, SR, "right", 0.36)}" fill="{SOS}" stroke="none"/>\n'
    kt = 0.5
    out += f'    <path d="{across(bones, kt + 0.02, SL, SR, 3, (0.7, 0.4) if outer_left else (0.4, 0.7))}" fill="none" stroke="{SOL}" stroke-width="1.3"/>\n'
    out += '    </g>\n'
    # the sock's top: a band round the thigh
    p, tg = point_on(bones, (sock_top - bones[0][1]) / (bones[2][1] - bones[0][1]))
    out += f'    <path d="{across(bones, (sock_top - bones[0][1]) / (bones[2][1] - bones[0][1]) + 0.012, SL, SR, 2, (1.02, 1.02))}" fill="none" stroke="{SOL}" stroke-width="5"/>\n'
    out += f'    <path d="{across(bones, (sock_top - bones[0][1]) / (bones[2][1] - bones[0][1]) + 0.012, SL, SR, 2, (0.98, 0.98))}" fill="none" stroke="#5c5c66" stroke-width="2.4"/>\n'
    return out

def boot(ax, ay, turn=0):
    """An ankle boot seen from the front: the shaft round the ankle, a rounded toe, a low heel, a dark sole; the
    shadow on the side away from the light."""
    return f'''    <g transform="rotate({turn} {ax} {ay})" stroke="{BTL}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">
      <path d="M{ax-14} {ay-28} C{ax-15} {ay-10} {ax-17} {ay+8} {ax-20} {ay+22} C{ax-22} {ay+34} {ax-15} {ay+38} {ax} {ay+38} C{ax+15} {ay+38} {ax+22} {ay+34} {ax+20} {ay+22} C{ax+17} {ay+8} {ax+15} {ay-10} {ax+14} {ay-28} Z" fill="{BT}"/>
      <path d="M{ax+6} {ay-26} C{ax+9} {ay-6} {ax+12} {ay+12} {ax+12} {ay+24} C{ax+12} {ay+32} {ax+8} {ay+36} {ax+2} {ay+38} C{ax+15} {ay+38} {ax+22} {ay+34} {ax+20} {ay+22} C{ax+17} {ay+8} {ax+15} {ay-10} {ax+14} {ay-28} Z" fill="{BTS}" stroke="none"/>
      <path d="M{ax-20} {ay+33} C{ax-12} {ay+40} {ax+12} {ay+40} {ax+20} {ay+33} L{ax+21} {ay+39} C{ax+12} {ay+46} {ax-12} {ay+46} {ax-21} {ay+39} Z" fill="{BTD}"/>
      <path d="M{ax-14} {ay-28} C{ax-6} {ay-24} {ax+6} {ay-24} {ax+14} {ay-28} L{ax+14} {ay-22} C{ax+6} {ay-18} {ax-6} {ay-18} {ax-14} {ay-22} Z" fill="{BTS}"/>
      <path d="M{ax-8} {ay+16} C{ax-4} {ay+12} {ax+2} {ay+12} {ax+6} {ay+16}" fill="none" stroke-width="1.4"/>
      <path d="M{ax-10} {ay+22} Q{ax-8} {ay+28} {ax-3} {ay+31}" fill="none" stroke="#a87048" stroke-width="2"/>
    </g>
'''

# ---------------------------------------------------------------- arms (girl, slim)
UPPER = [(0, 13.5), (0.2, 13), (0.6, 11.5), (1, 10)]
FORE_OUT = [(0, 10.5), (0.28, 11.5), (0.8, 8.6), (1, 7.8)]
FORE_IN = [(0, 10), (0.28, 11), (0.8, 8.2), (1, 7.4)]
S1 = (150, 228); E1 = angle_pt(S1, 116, 94); W1 = angle_pt(E1, -98, 86)       # her right arm: waving, the hand up by her head
S2 = (250, 226); E2 = angle_pt(S2, 80, 94); W2 = angle_pt(E2, 88, 86)          # her left arm: hanging relaxed, a little off the coat

def arm(S, E, W, shade_side):
    out = f'    <path d="{limb([S, E], UPPER, UPPER, cap_start=0.6, cap_end=0.5)}" fill="{SK}" stroke="{SKL}"/>\n'
    out += f'    <path d="{limb([E, W], FORE_OUT, FORE_IN, cap_start=0.5, cap_end=0.2)}" fill="{SK}" stroke="{SKL}"/>\n'
    out += f'    <path d="{strip([S, E], UPPER, UPPER, shade_side, 0.34)}" fill="{SKS}" stroke="none"/>\n'
    out += f'    <path d="{strip([E, W], FORE_OUT, FORE_IN, shade_side, 0.34)}" fill="{SKS}" stroke="none"/>\n'
    # the elbow: a small crease on the inside
    out += f'    <path d="{across([S, E, W], 0.5, UPPER, UPPER, 2, (0.2, 0.5))}" fill="none" stroke="{SKL}" stroke-width="1.2"/>\n'
    return out

def hand(W, deg, open_=True):
    """A hand at the wrist W; `deg` the forearm's direction. Local frame: the fingers point along -y, the thumb on +x.
    Open: palm to us, fingers a little apart (a wave). Relaxed: fingers together, softly curled."""
    rot = deg + 90
    if open_:
        fingers = ''.join(f'<path d="M{x - 2.6} -21 L{x - 2.6} {-21 - L + 2.6} A2.6 2.6 0 0 1 {x + 2.6} {-21 - L + 2.6} L{x + 2.6} -21 Z"/>'
                          for x, L in ((-7.4, 15), (-2.4, 18), (2.6, 19), (7.6, 16)))
        palm = 'M-9.5 0 C-11 -7 -11 -15 -10 -22 L10.5 -22 C11.5 -15 11 -7 9.5 0 Z'
        thumb = '<path d="M8 -6 C12 -9 16 -14 18 -19 C19.5 -22 16.5 -24 14.5 -21 C12.5 -17 10 -14 7 -13 Z"/>'
        lines = '<path d="M-4.8 -23 L-4.8 -27 M0.1 -23 L0.1 -28 M5.1 -23 L5.1 -28" fill="none" stroke-width="1"/><path d="M-6 -6 Q0 -2 6 -7" fill="none" stroke-width="1"/>'
    else:
        fingers = '<path d="M-9.5 -20 C-10 -28 -8 -34 -2 -35 C6 -36 10 -30 9.5 -20 Z"/>'
        palm = 'M-9.5 0 C-11 -7 -11 -14 -10 -21 L10 -21 C11 -14 11 -7 9.5 0 Z'
        thumb = '<path d="M8 -5 C12 -8 14 -13 13 -18 C12 -21 9 -20 8.5 -17 C8 -13 7 -11 5 -10 Z"/>'
        lines = '<path d="M-4 -24 C-4 -28 -3 -31 -1 -33 M2 -24 C2 -28 3 -31 5 -32" fill="none" stroke-width="1"/>'
    return (f'    <g transform="translate({W[0]:.1f} {W[1]:.1f}) rotate({rot:.1f}) scale(1.3)" fill="{SK}" stroke="{SKL}" stroke-width="1.8" stroke-linejoin="round">'
            f'{fingers}<path d="{palm}"/>{thumb}{lines}</g>\n')

# ---------------------------------------------------------------- the head (its own frame; tilted as a group)
FACE = 'M148 100 C147 120 148 134 152 147 L173 171 Q187 181 200 184 Q213 181 227 171 L248 147 C252 134 253 120 252 100 Z'
EYE_L = 'M159 124 C163 112 177 107 188 112 C191 123 191 138 187 148 C181 154 169 154 164 149 C159 141 157 132 159 124 Z'
EYE_R = mirror(EYE_L)
def eye(path, cid, cx, flip):
    s = -1 if flip else 1
    lash = 'M154 124 C159 108 178 103 193 110 L192 115 C179 109 166 111 160 127 Z'
    flick = 'M156 121 L146 116 L157 126 Z M158 114 L150 107 L161 118 Z'
    if flip: lash, flick = mirror(lash), mirror(flick)
    lower = 'M165 150 Q175 154 185 149' if not flip else mirror('M165 150 Q175 154 185 149')
    return f'''    <clipPath id="{cid}"><path d="{path}"/></clipPath>
    <path d="{path}" fill="#fbfbff"/>
    <clipPath id="{cid}i"><ellipse cx="{cx}" cy="134" rx="10.5" ry="16"/></clipPath>
    <g clip-path="url(#{cid})"><rect x="{cx - 20}" y="104" width="40" height="8" fill="#dbe2f2"/><ellipse cx="{cx}" cy="134" rx="10.5" ry="16" fill="{EY}"/><ellipse cx="{cx}" cy="119" rx="13" ry="9" fill="{EYD}" clip-path="url(#{cid}i)"/><ellipse cx="{cx}" cy="143" rx="8" ry="7" fill="{EYL}"/><ellipse cx="{cx}" cy="134" rx="5" ry="8.5" fill="#0f2350"/><ellipse cx="{cx - 4 * s}" cy="126" rx="3.6" ry="4.6" fill="#fbfbff"/><circle cx="{cx + 4.5 * s}" cy="143" r="1.8" fill="#fbfbff"/></g>
    <path d="{lash}" fill="#2a1a14"/>
    <path d="{flick}" fill="#2a1a14"/>
    <path d="{lower}" fill="none" stroke="{SKL}" stroke-width="1.4" stroke-linecap="round"/>
'''

# the hair: a back mass behind the head; side locks framing the face down to the chin, ends flicking out; bangs swept
# from a part on her left (our right) across the forehead, stopping above the eyes, longer at the outer edges
HAIR_BACK = 'M142 82 C128 120 128 166 134 194 C140 200 148 198 152 192 C176 182 224 182 248 192 C252 198 260 200 266 194 C272 166 272 120 258 82 Z'
# a soft bob: smooth side panels over the ears down to the chin, the ends flicking out; no spikes
SIDE_L = ('M152 86 C142 112 138 150 140 176 C141 184 138 190 131 195 C140 198 148 194 152 188 '
          'C154 194 158 198 164 199 C159 190 158 178 160 166 C161 142 161 112 166 88 Z')
SIDE_R = mirror(SIDE_L)
SIDE_SHADE = mirror('M146 116 C141 144 141 168 143 184 L150 184 C148 166 148 142 152 114 Z')
# side-swept bangs from a part on her left (our right): leaf-shaped locks leaning to our left, stopping at the eyelashes
# over the eyes, longer past the outer corners; a darker base under them so no skin shows between locks
BANGS = [(154, 82, 104, 46, 18, 0.1), (166, 82, 116, 38, 22, 0.2), (182, 82, 126, 27, 24, 0.2), (198, 82, 124, 30, 26, 0.2),
         (214, 82, 120, 31, 26, 0.2), (230, 82, 114, 30, 26, 0.2), (244, 82, 98, 32, 22, 0.15)]
BANGS_BASE = 'M150 78 L250 78 L249 100 C222 105 178 105 151 100 Z'
HAT_CROWN = 'M150 96 C146 66 164 40 200 38 C236 40 254 66 250 96 Z'
HAT_BRIM_BACK = 'M124 96 C150 86 250 86 276 96 C252 102 232 104 200 104 C168 104 148 102 124 96 Z'
HAT_BRIM_FRONT = 'M124 96 C122 104 140 110 200 110 C260 110 278 104 276 96 C252 102 232 104 200 104 C168 104 148 102 124 96 Z'

head = f'''  <g transform="rotate(-4 200 176)">
  <!-- the hair behind the head -->
  <path d="{HAIR_BACK}" fill="{HRS}" stroke="{HRL}" stroke-width="2.4" stroke-linejoin="round"/>
  <!-- neck; the head's shadow on it -->
  <g stroke="{SKL}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">
    <path d="M188 168 C190 182 190 196 186 210 L214 210 C210 196 210 182 212 168 Z" fill="{SK}"/>
    <path d="M188 168 C196 178 204 180 212 172 L212 188 C204 192 194 190 189 182 Z" fill="{SKS}" stroke="none"/>
    <!-- the face: a soft kid face, the chin a little rounder than Ash's -->
    <path d="{FACE}" fill="{SK}"/>
    <path d="M246 126 L248 147 L227 171 Q216 179 204 183 C218 174 230 160 239 146 Z" fill="{SKS}" stroke="none"/>
    <path d="M150 100 C176 106 224 106 250 100 L250 109 C224 115 176 115 150 109 Z" fill="{SKS}" stroke="none"/>
  </g>
  <!-- the face: big round blue eyes with a lash flick, thin arched brows (over the bangs), a tiny nose, a small smile -->
  <g stroke-linejoin="round" stroke-linecap="round">
{eye(EYE_L, 'sEL', 175, False)}{eye(EYE_R, 'sER', 225, True)}    <ellipse cx="166" cy="160" rx="8" ry="3.4" fill="#f59aa6" opacity=".38"/>
    <ellipse cx="234" cy="160" rx="8" ry="3.4" fill="#f59aa6" opacity=".38"/>
    <path d="M201 152 L203 155.5 L199.5 156.5" fill="none" stroke="#c98a72" stroke-width="1.4"/>
    <path d="M191 165 Q200 172 209 165" fill="none" stroke="#8a3a3a" stroke-width="2"/>
    <path d="M196 169.5 Q200 171.5 204 169.5" fill="none" stroke="#e98a96" stroke-width="1.6"/>
  </g>
  <!-- the side panels over the ears down to the chin, ends flicking out; then the bangs -->
  <g stroke="{HRL}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">
    <path d="{SIDE_L}" fill="{HR}"/>
    <path d="{SIDE_R}" fill="{HR}"/>
    <path d="{SIDE_SHADE}" fill="{HRS}" stroke="none"/>
    <path d="M150 112 C146 136 146 160 148 180 M{400-150} 112 C{400-146} 136 {400-146} 160 {400-148} 180" fill="none" stroke-width="1.2"/>
    <path d="M155 100 C152 114 151 126 151 138" fill="none" stroke="{HRH}" stroke-width="2"/>
    <path d="{BANGS_BASE}" fill="{HRS}" stroke="none"/>
  </g>
{locks(BANGS[::-1], HR, HRL, 2.2, hi=HRH)}
  <path d="M150 74 C176 80 224 80 250 74 L250 81 C224 85 176 85 150 81 Z" fill="{HRS}"/>
  <path d="M164 104 Q176 98 189 102 M236 104 Q224 98 211 102" fill="none" stroke="#9a6a34" stroke-width="2.2" stroke-linecap="round"/>
  <!-- the hat: pink, a rounded crown with a soft dent on top, a darker pink band, a short brim all round -->
  <g transform="translate(0 -20) translate(200 96) scale(1.12 1.05) translate(-200 -96)" stroke="{HTL}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">
    <clipPath id="sHat"><path d="{HAT_CROWN}"/></clipPath>
    <path d="{HAT_BRIM_BACK}" fill="{HTS}"/>
    <path d="{HAT_CROWN}" fill="{HT}"/>
    <path d="M226 36 C244 50 254 72 250 98 L234 98 C238 74 236 56 220 34 Z" fill="{HTS}" stroke="none" clip-path="url(#sHat)"/>
    <path d="M170 44 C186 50 214 50 230 44" fill="none" stroke-width="1.6"/>
    <path d="M151 80 C170 86 230 86 249 80 L248 96 C230 100 170 100 152 96 Z" fill="{HTB}"/>
    <path d="M236 84 L248 81 L248 96 L236 98 Z" fill="#a82a58" stroke="none"/>
    <path d="{HAT_BRIM_FRONT}" fill="{HT}"/>
    <path d="M232 104 C252 102 268 100 276 96 C278 104 262 108 238 110 Z" fill="{HTS}" stroke="none"/>
  </g>
  </g>
'''

# ---------------------------------------------------------------- the clothes
DRESS = ('M188 206 C172 208 156 214 148 224 L156 300 C156 360 152 420 148 472 C180 480 220 480 252 472 '
         'C248 420 244 360 244 300 L252 224 C244 214 228 208 212 206 Z')
COAT_L = ('M192 206 C172 208 154 212 142 222 C140 236 139 262 143 292 C148 314 152 330 152 340 '
          'C142 420 128 500 116 566 C124 572 134 568 142 574 C150 568 160 574 168 570 C174 574 178 572 180 570 '
          'C182 490 184 410 187 330 C188 280 190 240 194 214 Z')
COAT_R = mirror(COAT_L)
COAT_IN = 'M150 400 C138 470 126 530 118 568 L282 568 C274 530 262 470 250 400 Z'
BOW = ('<path d="M200 214 C192 205 181 205 181 213 C181 222 192 223 200 214 Z"/>'
       f'<path d="{mirror("M200 214 C192 205 181 205 181 213 C181 222 192 223 200 214 Z")}"/>'
       '<path d="M197.5 216 L189 236 L195 233.5 L199 238 L201 217 Z"/>'
       f'<path d="{mirror("M197.5 216 L189 236 L195 233.5 L199 238 L201 217 Z")}"/>')

body = f'''  <!-- the inside of the coat's back, seen in the opening below the dress -->
  <path d="{COAT_IN}" fill="{CTI}" stroke="{CTL}" stroke-width="2.4" stroke-linejoin="round"/>
  <!-- legs: slim kid legs (thigh full at the hip, narrowing to the knee, the calf bulging, a narrow ankle); dark grey
       thigh-high socks ending above the knee; brown ankle boots, the relaxed foot turned out -->
  <g stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">
{leg(LR, False, 538)}{leg(LL, True, 542)}  </g>
{boot(LR[2][0], LR[2][1], -18)}{boot(LL[2][0], LL[2][1], 2)}  <!-- the upper body leans a little over the weight leg (shoulders tilt against the hips) -->
  <g transform="rotate(-3.5 200 450)">
  <!-- the dress: light pink, a round neckline, an A-line skirt to mid-thigh with soft folds -->
  <g stroke="{DRL}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">
    <path d="{DRESS}" fill="{DR}"/>
    <path d="M214 230 C222 300 226 380 232 474 L250 472 C244 420 236 360 236 300 L238 222 Z" fill="{DRS}" stroke="none"/>
    <path d="M176 440 C176 452 174 464 172 476 M200 446 C200 458 200 468 200 479 M222 440 C224 452 226 464 228 476" fill="none" stroke-width="1.4"/>
    <path d="M188 206 C192 212 208 212 212 206" fill="none" stroke-width="2"/>
  </g>
  <!-- the coat: red, sleeveless, long, hanging straight from the shoulders and flaring a little to the hem; open
       at the front from the collar down; a soft turned collar; drape folds; the shadow on the side away from the light -->
  <g stroke="{CTL}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">
    <path d="{COAT_L}" fill="{CT}"/>
    <path d="{COAT_R}" fill="{CT}"/>
    <path d="M232 236 C236 290 238 320 240 342 C246 420 254 500 260 572 L284 566 C272 500 258 420 248 340 C248 330 252 314 257 292 C261 262 260 236 258 222 Z" fill="{CTS}" stroke="none"/>
    <path d="M194 214 C190 240 188 280 187 330 C184 410 182 490 180 570 L188 568 C190 490 192 410 194 330 C196 280 198 240 200 216 Z" fill="{CTS}" stroke="none"/>
    <path d="M152 340 C164 344 176 344 187 340 M248 340 C236 344 224 344 213 340" fill="none" stroke-width="1.8"/>
    <path d="M166 262 C166 292 165 320 164 340 M234 262 C234 292 235 320 236 340" fill="none" stroke-width="1.3"/>
    <path d="M162 346 C158 420 150 500 142 572 M176 346 C176 420 172 500 168 570 M224 346 C224 420 228 500 232 570 M238 346 C242 420 250 500 258 572" fill="none" stroke-width="1.4"/>
  </g>
  <!-- her arms, outside the coat; the coat's shoulders then go over their roots -->
  <g stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">
{arm(S1, E1, W1, 'left')}{arm(S2, E2, W2, 'right')}  </g>
{hand(W1, -100, True)}{hand(W2, 92, False)}  <!-- the coat's shoulders over the arm roots: the armhole edge -->
  <g stroke="{CTL}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">
    <path d="M192 207 C172 209 154 213 142 223 C140 232 139 244 140 256 L160 262 C164 240 174 224 194 214 Z" fill="{CT}" stroke="none"/>
    <path d="M208 207 C228 209 246 213 258 223 C260 232 261 244 260 256 L240 262 C236 240 226 224 206 214 Z" fill="{CT}" stroke="none"/>
    <path d="M232 216 C246 222 256 234 259 252 L248 260 C244 240 238 228 226 218 Z" fill="{CTS}" stroke="none"/>
    <path d="M192 207 C172 209 154 213 142 223 C140 232 139 244 140 256 M208 207 C228 209 246 213 258 223 C260 232 261 244 260 256" fill="none"/>
  </g>
  <!-- Ash's blue ribbon at the collar -->
  <g fill="{RB}" stroke="{RBL}" stroke-width="2" stroke-linejoin="round">{BOW}
    <rect x="195.5" y="209.5" width="9" height="9" rx="3"/>
    <path d="M203 211 C208 210 212 210 216 212 M187 216 L196 216" fill="none" stroke="{RBS}" stroke-width="1.6"/>
  </g>
{head}  </g>
'''

svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 830" width="400" height="830">
  <!-- Serena (XYZ), front view; built to the anatomy rulebook and QC.md (serena_front.py) -->
{body}</svg>
'''
(D / 'serena-xyz2.svg').write_text(svg, encoding='utf-8')
print('ok', [round(v) for v in (*E1, *W1, *E2, *W2)])
