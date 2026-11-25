# The cast generator, part 4: the characters (designs from data/wild_characters.json). Hair and hats are drawn per
# character in the head frames described in cast_heads.py: front/back in the kid head frame (crown 52, chin 182,
# face x 148-252, ears at y 128-158), side in the profile frame (crown (300, 85), forehead x 444-458, back of the
# skull x 125, ear centre (300, 317), nape (276, 412)). Hair is locks round a mass (hair.py's lock), never a smooth
# bowl; hats are bigger than the skull.
from hair import lock
from cast_body import mirror

SKIN = {'light': ('#fbd9bd', '#f0b29a', '#9a5a46', '#d99880'), 'fair': ('#f5c9a2', '#e3a07f', '#8a4f3c', '#cf8d6e'),
        'tan': ('#d9a074', '#b87a52', '#6a3c24', '#9c6440'), 'pale': ('#fbe0cc', '#f0bca6', '#9a5e4c', '#dca290')}

def skin(c, k):
    c['skin'], c['skin_s'], c['skin_l'], c['skin_d'] = SKIN[k]
    return c

def locks(ls, fill, line, w=2.0):
    return ''.join(f'    <path d="{lock(*k)}" fill="{fill}" stroke="{line}" stroke-width="{w}" stroke-linejoin="round"/>\n' for k in ls)
def mlocks(ls):
    return [(400 - k[0], k[1], 180 - k[2], k[3], k[4], -k[5]) for k in ls]
def pth(d, fill, line, w=2.2, extra=''):
    return f'    <path d="{d}" fill="{fill}" stroke="{line}" stroke-width="{w}" stroke-linejoin="round" stroke-linecap="round"{extra}/>\n'
def shade(d, fill):
    return f'    <path d="{d}" fill="{fill}" stroke="none"/>\n'

# ---------------------------------------------------------------- shared hair masses
# the side mass is drawn like Ash's: its outline behind, a ring of locks round the back edge, then the fill, so the
# outline is made of locks all the way round
SIDE_EDGE = [(130, 236, 200, 44, 34, -0.2), (124, 262, 192, 54, 38, -0.25), (124, 290, 184, 60, 38, -0.3), (130, 318, 172, 58, 38, -0.3),
             (142, 344, 160, 54, 36, -0.3), (160, 366, 146, 50, 34, -0.3), (184, 384, 130, 44, 32, -0.28), (212, 396, 116, 38, 30, -0.22),
             (244, 402, 104, 30, 26, -0.18), (150, 186, 214, 40, 34, -0.15), (190, 130, 234, 36, 34, -0.1)]
SIDE_EDGE_SOFT = [(x, y, a, L * 0.5, w * 1.25, b * 1.2) for x, y, a, L, w, b in SIDE_EDGE]
def mass(d, fill, line, w=5, edge=True):
    ring = SIDE_EDGE_SOFT if edge == 'soft' else SIDE_EDGE
    return (f'    <path d="{d}" fill="none" stroke="{line}" stroke-width="{w * 2}" stroke-linejoin="round"/>\n'
            + (locks(ring, fill, line, 4) if edge else '') + f'    <path d="{d}" fill="{fill}" stroke="none"/>\n')
FRONT_CAP = 'M143 120 C136 80 160 44 200 42 C240 44 264 80 257 120 C252 104 238 94 220 92 C200 90 176 92 158 100 C150 106 146 112 143 120 Z'
BACK_CAP = 'M140 112 C136 66 166 40 200 40 C234 40 264 66 260 112 C262 140 250 160 232 168 C214 172 186 172 168 168 C150 160 138 140 140 112 Z'
SIDE_CAP = ('M452 214 C452 150 400 68 300 66 C190 64 110 140 110 250 C110 322 150 382 214 404 C240 412 268 412 290 404 '
            'C284 380 280 352 282 330 L298 290 L326 300 C336 280 346 252 356 230 L400 226 Z')

# ---------------------------------------------------------------- the characters
def gary():
    HR, HRS, HRL, HRH = '#a35a2c', '#7e3f1c', '#4a2410', '#c9844e'
    c = dict(id='gary', name='Gary (Kanto)', build='boy', face='boy', eyes='boy', mouth='smirk', pose='pockets', tilt=2,
             eye='#4a3424', eye_d='#1e140c', brow=HRL, hair_l=HRL,
             top=dict(kind='long', col=('#6b3fa0', '#4e2a7e', '#2a1648'), sleeves='long', hem='hip', neck='crew', loose=6),
             bottom_kind='trousers', bottom=('#2a2a3a', '#1c1c28', '#0e0e16'),
             shoes='shoe', shoe=('#6b4a2e', '#4e3420', '#2a1a0e', '#3a2414'))
    skin(c, 'fair')
    up = [(176, 62, -110, 44, 26, 0.2), (196, 56, -96, 52, 28, 0.15), (216, 58, -80, 50, 28, -0.15), (234, 66, -62, 44, 26, -0.2),
          (156, 76, -140, 36, 24, 0.2), (248, 80, -40, 34, 24, -0.2)]
    bang = [(170, 96, 100, 18, 16, 0.1), (186, 94, 92, 20, 16, -0.1), (204, 94, 86, 18, 16, 0.1), (222, 96, 80, 18, 16, -0.1),
            (148, 104, 110, 34, 16, 0.15), (252, 104, 70, 34, 16, -0.15)]
    c['hair'] = {
        'front': locks(up, HR, HRL) + pth(FRONT_CAP, HR, HRL) + shade('M220 60 C240 70 252 90 254 116 L244 104 C240 88 232 74 220 64 Z', HRS)
                 + locks(bang, HR, HRL) + '    <path d="M180 60 L186 80 M208 54 L206 76" stroke="' + HRH + '" stroke-width="2" stroke-linecap="round"/>\n',
        'back': locks(up, HR, HRL) + pth(BACK_CAP, HR, HRL) + shade('M220 46 C246 60 260 90 256 130 C254 150 246 160 232 168 C240 140 240 100 220 50 Z', HRS)
                + locks([(160, 160, 110, 22, 18, 0.2), (180, 166, 96, 20, 18, -0.2), (200, 168, 90, 20, 18, 0.2), (220, 166, 84, 20, 18, -0.2), (240, 160, 70, 22, 18, 0.2)], HR, HRL),
        'side': locks([(300, 84, -100, 90, 44, 0.25), (250, 92, -125, 96, 44, 0.25), (196, 120, -150, 92, 44, 0.25), (150, 170, -175, 80, 42, 0.2),
                       (350, 92, -80, 70, 40, 0.2), (130, 240, 190, 60, 40, -0.2), (150, 300, 170, 56, 38, -0.3)], HR, HRL, 4)
                + mass(SIDE_CAP, HR, HRL, 5) + locks([(420, 206, 60, 52, 34, 0.2), (440, 210, 50, 40, 26, 0.1), (400, 204, 80, 56, 32, -0.15)], HR, HRL, 4)
                + shade('M160 270 C164 324 196 372 252 396 C226 396 190 380 168 348 C150 320 148 292 160 270 Z', HRS),
    }
    # the pendant
    def pendant(view, B, c):
        if view != 'front': return ''
        y = B['nb'] + 14
        return (f'    <path d="M{200 - B["nw"] - 2:.1f} {B["nb"] - 4:.1f} Q200 {y + 4:.1f} {200 + B["nw"] + 2:.1f} {B["nb"] - 4:.1f}" fill="none" stroke="#2a2a2e" stroke-width="1.6"/>\n'
                f'    <circle cx="200" cy="{y + 10:.1f}" r="7" fill="#f4f4f4" stroke="#2a2a2e" stroke-width="1.8"/><path d="M200 {y + 3:.1f} A3.5 3.5 0 0 1 200 {y + 10:.1f} A3.5 3.5 0 0 0 200 {y + 17:.1f} A7 7 0 0 1 200 {y + 3:.1f} Z" fill="#2a2a2e"/>\n')
    c['extras'] = [pendant]
    return c

CAST = [gary]
