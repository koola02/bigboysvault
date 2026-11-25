# The male anime anatomy reference (owner, 25 Nov 2026: "Get a male anime anatomy reference first for the body eyes
# hair legs hands all - blank anatomy - we will use it as a reference"). Our own drawing: a blank teen figure 6.5 heads
# tall with its guide lines, and close-ups of the eyes, hands, hair locks and legs. Writes base_male.svg.
import pathlib
D = pathlib.Path(__file__).parent
H = 130                      # one head
TOP, CX = 60, 220            # top of the head, the middle
INK, SKIN, SHADE, GUIDE = '#1d1b22', '#f3d2b8', '#e2b496', '#3aa0c8'

def mirror(d, cx=CX):
    """Mirror a path's numbers (x only) around cx: pairs are x y."""
    out, nums, i = [], d.replace(',', ' ').split(), 0
    toks = []
    for t in nums:
        toks.append(t)
    res, xy = [], 0
    for t in toks:
        try:
            v = float(t)
            if xy == 0: v = 2 * cx - v
            res.append(f'{v:g}'); xy ^= 1
        except ValueError:
            res.append(t); xy = 0
    return ' '.join(res)

# ---- the body (left half, mirrored for the right): neck, shoulder, lat, waist, hip, thigh, knee, calf, ankle, foot
L = ('M 212 190 C 211 202 210 212 206 220 C 190 226 166 230 148 238 C 136 244 130 256 132 270 '
     'C 138 300 154 330 160 360 C 164 380 164 396 162 410 C 158 432 152 452 152 476 '
     'C 152 520 156 560 162 600 C 166 630 168 655 168 680 C 166 700 162 720 162 745 '
     'C 164 790 172 830 176 868 C 174 880 166 890 160 898 C 158 906 166 908 176 908 L 206 908 '
     'C 208 896 206 884 204 872 C 204 830 206 790 208 752 C 210 730 210 710 208 690 '
     'C 210 650 214 600 216 560 C 218 530 218 505 220 492')
R = mirror(L)
def rev_right():
    # the right half drawn back up from the crotch to the neck
    import re
    toks = re.findall(r'[MLC]|-?\d+\.?\d*', R)
    pts, cmds = [], []
    i = 0
    segs = []
    cur = None
    while i < len(toks):
        t = toks[i]
        if t in 'MLC':
            cmd = t; i += 1; continue
        n = 2 if cmd in 'ML' else 6
        vals = list(map(float, toks[i:i + n])); i += n
        segs.append((cmd, vals))
    # walk backwards
    pts = []
    start = segs[0][1]
    path = []
    prev = start
    allp = [(segs[0][0], segs[0][1])]
    pos = [tuple(start)]
    for cmd, v in segs[1:]:
        pos.append(tuple(v[-2:]))
    out = f'L {pos[-1][0]:g} {pos[-1][1]:g} '
    for k in range(len(segs) - 1, 0, -1):
        cmd, v = segs[k]
        p0 = pos[k - 1]
        if cmd == 'L':
            out += f'L {p0[0]:g} {p0[1]:g} '
        else:
            out += f'C {v[2]:g} {v[3]:g} {v[0]:g} {v[1]:g} {p0[0]:g} {p0[1]:g} '
    return out
BODY = L + ' ' + rev_right() + 'Z'

# arms in a relaxed A pose: deltoid, upper arm, elbow at the waist, forearm, wrist at the hips, a simple hand
ARM_L = ('M 150 236 C 128 238 116 252 114 272 C 112 300 108 330 104 356 C 100 380 96 400 94 420 '
         'C 90 446 86 466 84 486 C 80 500 76 512 78 528 C 80 548 92 556 104 552 C 112 548 116 536 112 522 '
         'C 110 512 110 500 112 488 C 116 466 120 446 124 424 C 128 402 132 382 138 360 C 142 340 148 320 152 300 Z')
ARM_R = mirror(ARM_L)
HEAD = ('M 168 110 C 166 80 186 62 220 60 C 254 62 274 80 272 110 C 272 140 266 160 252 174 '
        'C 242 184 232 190 220 192 C 208 190 198 184 188 174 C 174 160 168 140 168 110 Z')
EAR_L = 'M 170 120 C 160 116 156 130 160 142 C 163 150 170 152 173 147 Z'
EAR_R = mirror(EAR_L)
EYE_L = 'M 184 126 C 190 118 204 116 213 121 C 214 129 212 136 209 140 C 200 143 191 142 187 138 C 184 134 183 130 184 126 Z'
EYE_R = mirror(EYE_L)

def eye(path, cx, cy, s=1.0, clip='e'):
    rx, ry = 8 * s, 11 * s
    return (f'<clipPath id="{clip}"><path d="{path}"/></clipPath><path d="{path}" fill="#fff" stroke="none"/>'
            f'<g clip-path="url(#{clip})" stroke="none"><ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="#6a4a30"/>'
            f'<ellipse cx="{cx}" cy="{cy + 1 * s}" rx="{3.8 * s}" ry="{5.6 * s}" fill="#120a05"/><circle cx="{cx - 3 * s}" cy="{cy - 5 * s}" r="{3 * s}" fill="#fff"/></g>')

lines = []
# head-count guide lines
for k in range(8):
    y = TOP + k * H
    if y > 910: break
    lines.append(f'<line x1="20" y1="{y}" x2="420" y2="{y}" stroke="{GUIDE}" stroke-width="1" stroke-dasharray="4 4"/>')
    lines.append(f'<text x="26" y="{y + 18}" fill="{GUIDE}" font-size="14" font-family="sans-serif" font-weight="700">{k + 1 if y + H <= 910 else ""}</text>')
lines.append(f'<line x1="20" y1="905" x2="420" y2="905" stroke="{GUIDE}" stroke-width="1" stroke-dasharray="4 4"/><text x="26" y="900" fill="{GUIDE}" font-size="14" font-family="sans-serif" font-weight="700">6.5</text>')
lines.append(f'<line x1="{CX}" y1="40" x2="{CX}" y2="920" stroke="{GUIDE}" stroke-width="1" opacity=".5"/>')
notes = [(TOP + H * 0.5, 'Eyes: Half Way Down The Head'), (190, 'Chin: 1 Head'), (238, 'Shoulders: About 2 Head Widths'),
         (410, 'Waist And Elbows: Level'), (488, 'Crotch: Half The Height; Wrists Level'), (684, 'Knees'), (870, 'Ankles')]
for y, t in notes:
    lines.append(f'<line x1="300" y1="{y}" x2="430" y2="{y}" stroke="#c0392b" stroke-width="1.4"/><text x="434" y="{y + 5}" fill="#8a2a20" font-size="14" font-family="sans-serif" font-weight="700">{t}</text>')

fig = f'''<g stroke="{INK}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">
  <path d="{ARM_L}" fill="{SKIN}"/><path d="{ARM_R}" fill="{SKIN}"/>
  <path d="{BODY}" fill="{SKIN}"/>
  <path d="M 156 470 C 180 480 200 486 220 492 C 240 486 260 480 284 470 L 286 520 C 262 530 240 534 220 540 C 200 534 178 530 154 520 Z" fill="#b9c4d4"/>
  <path d="M 172 300 C 190 312 206 312 216 304 M 268 300 C 250 312 234 312 224 304" fill="none" stroke="{SHADE}" stroke-width="2"/>
  <path d="M 220 330 L 220 400 M 196 360 Q 220 366 244 360 M 198 390 Q 220 396 242 390" fill="none" stroke="{SHADE}" stroke-width="1.8"/>
  <path d="M 178 600 Q 190 640 186 680 M 262 600 Q 250 640 254 680" fill="none" stroke="{SHADE}" stroke-width="1.8"/>
  <path d="M 172 690 Q 186 698 200 690 M 268 690 Q 254 698 240 690" fill="none" stroke="{SHADE}" stroke-width="1.8"/>
  <path d="{EAR_L}" fill="{SKIN}"/><path d="{EAR_R}" fill="{SKIN}"/>
  <path d="{HEAD}" fill="{SKIN}"/>
  <path d="M 168 108 C 172 74 196 58 220 58 C 244 58 268 74 272 108 C 262 96 246 90 236 92 C 236 102 232 110 226 114 C 222 104 214 96 204 94 C 202 104 196 112 188 116 C 186 106 178 100 168 108 Z" fill="#3a3f52"/>
  <line x1="170" y1="{TOP + H / 2}" x2="270" y2="{TOP + H / 2}" stroke="{GUIDE}" stroke-width="1" stroke-dasharray="3 3"/>
  {eye(EYE_L, 199, 130, 1, 'bl')}{eye(EYE_R, 241, 130, 1, 'br')}
  <path d="M 180 128 C 188 115 204 112 216 120" fill="none" stroke-width="3.6"/><path d="{mirror('M 180 128 C 188 115 204 112 216 120')}" fill="none" stroke-width="3.6"/>
  <path d="M 186 112 Q 198 106 212 110" fill="none" stroke-width="2.6"/><path d="{mirror('M 186 112 Q 198 106 212 110')}" fill="none" stroke-width="2.6"/>
  <path d="M 221 146 Q 223 152 219 154" fill="none" stroke="#c98d68" stroke-width="1.8"/>
  <path d="M 210 166 Q 220 170 230 166" fill="none" stroke-width="2"/>
</g>'''

# ---- close-ups (right side of the sheet)
def panel(x, y, w, h, title):
    return (f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="14" fill="#fff" stroke="#c9d3de" stroke-width="2"/>'
            f'<text x="{x + 14}" y="{y + 26}" fill="#1d1b22" font-size="16" font-family="sans-serif" font-weight="800">{title}</text>')

BIG_EYE = 'M 0 12 C 14 -6 48 -10 70 2 C 72 22 68 40 62 50 C 42 58 20 56 10 48 C 4 38 -2 26 0 12 Z'
def big_eye(x, y, flip=False):
    tr = f'translate({x} {y})' + (' scale(-1 1)' if flip else '')
    return f'''<g transform="{tr}" stroke="{INK}" stroke-linejoin="round" stroke-linecap="round">
      <clipPath id="be{int(x)}"><path d="{BIG_EYE}"/></clipPath>
      <path d="{BIG_EYE}" fill="#fff" stroke="#b9c2cc" stroke-width="1.5"/>
      <g clip-path="url(#be{int(x)})" stroke="none"><ellipse cx="36" cy="26" rx="20" ry="27" fill="#7a5233"/><ellipse cx="36" cy="30" rx="12" ry="17" fill="#4a2e18"/>
        <ellipse cx="36" cy="30" rx="8" ry="12" fill="#120a05"/><ellipse cx="28" cy="14" rx="7" ry="8" fill="#fff"/><circle cx="45" cy="42" r="3" fill="#fff"/></g>
      <path d="M -8 16 C 8 -8 48 -14 76 2" fill="none" stroke-width="7"/><path d="M -8 16 L -16 22" fill="none" stroke-width="4"/>
      <path d="M 14 52 Q 36 58 60 50" fill="none" stroke-width="2"/>
      <path d="M 4 -20 Q 34 -32 70 -24" fill="none" stroke-width="6"/></g>'''

def hand_open(x, y):
    return f'''<g transform="translate({x} {y})" stroke="{INK}" stroke-width="2.2" stroke-linejoin="round" fill="{SKIN}">
      <path d="M 10 60 C 8 40 12 24 22 18 L 70 18 C 80 24 84 40 82 60 C 80 84 70 98 46 100 C 22 98 12 84 10 60 Z"/>
      <path d="M 22 20 C 20 4 22 -24 26 -40 C 30 -46 38 -44 38 -36 L 38 18"/>
      <path d="M 38 18 L 38 -46 C 40 -54 50 -54 52 -46 L 52 18"/>
      <path d="M 52 18 L 54 -40 C 56 -48 66 -48 66 -40 L 66 20"/>
      <path d="M 66 20 L 70 -20 C 72 -28 82 -26 82 -18 L 80 30"/>
      <path d="M 10 60 C -2 50 -14 34 -18 20 C -20 12 -12 8 -6 14 C 2 24 8 34 14 40"/>
      <path d="M 26 -14 L 36 -14 M 40 -20 L 50 -20 M 54 -14 L 64 -14 M 70 0 L 80 0" fill="none" stroke-width="1.4"/></g>'''

def fist(x, y):
    return f'''<g transform="translate({x} {y})" stroke="{INK}" stroke-width="2.2" stroke-linejoin="round" fill="{SKIN}">
      <path d="M 0 30 C 0 10 12 0 30 0 L 74 0 C 88 2 94 14 92 28 L 90 62 C 88 80 74 90 54 90 L 30 90 C 10 88 0 74 0 56 Z"/>
      <path d="M 18 0 C 16 16 18 26 22 32 M 40 0 C 38 16 40 26 44 32 M 62 0 C 60 16 62 26 66 32 M 22 32 L 88 32" fill="none"/>
      <path d="M 0 50 C 18 46 34 48 46 56 C 52 62 50 70 42 70 C 28 70 14 66 0 64" /></g>'''

def locks(x, y):
    return f'''<g transform="translate({x} {y})" stroke="{INK}" stroke-width="2.2" stroke-linejoin="round" fill="#3a3f52">
      <path d="M 0 0 C 10 20 14 50 6 90 C 20 70 30 40 26 0 Z"/>
      <path d="M 40 0 C 56 24 64 52 52 96 C 74 70 80 36 70 0 Z"/>
      <path d="M 92 0 C 120 10 140 34 150 66 C 132 52 116 46 100 48 C 108 34 104 16 92 0 Z"/>
      <path d="M 8 20 Q 14 40 12 60 M 54 20 Q 62 44 58 70" fill="none" stroke="#6a7290" stroke-width="2"/>
      <text x="0" y="128" fill="#1d1b22" stroke="none" font-size="13" font-family="sans-serif">A Lock: Wide At The Root,</text><text x="0" y="146" fill="#1d1b22" stroke="none" font-size="13" font-family="sans-serif">Curving, Ending In A Point.</text><text x="0" y="170" fill="#1d1b22" stroke="none" font-size="13" font-family="sans-serif">Spikes: Groups Of 3 To 5,</text><text x="0" y="188" fill="#1d1b22" stroke="none" font-size="13" font-family="sans-serif">Different Lengths.</text></g>'''

def leg_side(x, y):
    return f'''<g transform="translate({x} {y}) scale(.68)" stroke="{INK}" stroke-width="2.6" stroke-linejoin="round" fill="{SKIN}">
      <path d="M 20 0 C 4 40 0 90 8 130 C 12 150 14 166 12 180 C 6 210 10 250 22 290 L 26 330 C 30 340 60 344 84 340 C 90 334 86 326 70 322 L 46 314 C 44 290 46 250 50 220 C 54 196 50 176 48 160 C 56 120 58 60 54 0 Z"/>
      <path d="M 14 170 Q 30 176 46 170" fill="none" stroke="{SHADE}"/>
      <text x="90" y="120" fill="#1d1b22" stroke="none" font-size="19" font-family="sans-serif">From The Side:</text>
      <text x="90" y="148" fill="#1d1b22" stroke="none" font-size="19" font-family="sans-serif">Thigh Curves Forward,</text>
      <text x="90" y="176" fill="#1d1b22" stroke="none" font-size="19" font-family="sans-serif">Calf Curves Back,</text>
      <text x="90" y="204" fill="#1d1b22" stroke="none" font-size="19" font-family="sans-serif">Knee About Halfway</text>
      <text x="90" y="232" fill="#1d1b22" stroke="none" font-size="19" font-family="sans-serif">Down The Leg.</text></g>'''

sheet = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1300 960" width="1300" height="960" font-family="sans-serif">
<rect width="1300" height="960" fill="#f4f6f9"/>
<text x="30" y="34" fill="#1d1b22" font-size="22" font-weight="900">Male Anime Anatomy Reference · Teen, 6.5 Heads</text>
{''.join(lines)}
{fig}
{panel(690, 50, 590, 230, 'Eyes')}
{big_eye(740, 130)}{big_eye(1000, 130, True)}
<text x="1030" y="120" fill="#1d1b22" font-size="13">Heavy Upper Lid With A Flick</text>
<text x="1030" y="140" fill="#1d1b22" font-size="13">Tall Iris Touching The Lid</text>
<text x="1030" y="160" fill="#1d1b22" font-size="13">Big Highlight Up, Small One Down</text>
<text x="1030" y="180" fill="#1d1b22" font-size="13">Thin Lower Lid, Not Closed</text>
<text x="1030" y="200" fill="#1d1b22" font-size="13">One Eye Width Between The Eyes</text>
<text x="1030" y="220" fill="#1d1b22" font-size="13">Brows Straighter For Boys</text>
{panel(690, 300, 290, 300, 'Hands')}
{hand_open(720, 400)}{fist(850, 420)}
<text x="704" y="580" fill="#1d1b22" font-size="13">Palm About Square; Fingers As Long As The Palm</text>
{panel(1000, 300, 280, 300, 'Hair')}
{locks(1030, 350)}
{panel(690, 620, 300, 320, 'Legs')}
{leg_side(730, 680)}
{panel(1010, 620, 270, 320, 'Proportions')}
<text x="1026" y="670" fill="#1d1b22" font-size="13">Head Height: 1</text>
<text x="1026" y="694" fill="#1d1b22" font-size="13">Whole Body: 6.5 Heads (Teen)</text>
<text x="1026" y="718" fill="#1d1b22" font-size="13">Adult: 7 To 7.5 Heads</text>
<text x="1026" y="742" fill="#1d1b22" font-size="13">Shoulders: About 2 Head Widths</text>
<text x="1026" y="766" fill="#1d1b22" font-size="13">Waist: Narrower Than The Shoulders</text>
<text x="1026" y="790" fill="#1d1b22" font-size="13">Hips: A Little Narrower Than Shoulders</text>
<text x="1026" y="814" fill="#1d1b22" font-size="13">Elbows At The Waist</text>
<text x="1026" y="838" fill="#1d1b22" font-size="13">Wrists At The Crotch</text>
<text x="1026" y="862" fill="#1d1b22" font-size="13">Fingertips At Mid Thigh</text>
<text x="1026" y="886" fill="#1d1b22" font-size="13">Legs: Half The Height</text>
</svg>'''
(D / 'base_male.svg').write_text(sheet, encoding='utf-8')
print('ok')
