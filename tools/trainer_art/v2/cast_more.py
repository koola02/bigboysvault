# The rest of the cast (designs from data/wild_characters.json; the eight characters that had no design entry are
# drawn from their well-known anime looks and marked for checking). Frames: see cast_chars.py.
from cast_chars import skin, locks, mlocks, pth, shade, mass, FRONT_CAP, BACK_CAP, SIDE_CAP, gary
from cast_body import mirror

WH = ('#f4f5f8', '#d3d8e2', '#6a7390')
BLK = ('#25252d', '#17171d', '#0a0a0e')

# ---------------------------------------------------------------- shared details
def logo_R(view, B, c, x=None):
    if view == 'back': return ''
    if view == 'side':
        y = B['sh'] + 0.3 * B['H']
        return f'    <path d="M{226 + 4:.1f} {y:.1f} l0 14 m0 -14 l6 0 q5 0 5 4 q0 4 -5 4 l-6 0 m5 0 l6 6" fill="none" stroke="#d6262e" stroke-width="2.6"/>\n'
    x = 200 - B['sw'] * 0.45 if x is None else x; y = B['sh'] + 0.22 * B['H']
    return (f'    <path d="M{x - 9:.1f} {y - 11:.1f} L{x + 9:.1f} {y - 11:.1f} L{x + 9:.1f} {y + 11:.1f} L{x - 9:.1f} {y + 11:.1f} Z" fill="#f4f5f8" stroke="#d6262e" stroke-width="1.4"/>\n'
            f'    <path d="M{x - 4:.1f} {y + 7:.1f} L{x - 4:.1f} {y - 7:.1f} L{x + 2:.1f} {y - 7:.1f} Q{x + 6:.1f} {y - 7:.1f} {x + 6:.1f} {y - 3:.1f} Q{x + 6:.1f} {y + 1:.1f} {x + 1:.1f} {y + 1:.1f} L{x - 4:.1f} {y + 1:.1f} M{x + 1:.1f} {y + 1:.1f} L{x + 6:.1f} {y + 7:.1f}" fill="none" stroke="#d6262e" stroke-width="2.6" stroke-linejoin="round"/>\n')

def belt(col, y_of=lambda B: B['hip'] - 0.3 * B['H'], buckle='#d8c070', pouches=0):
    def f(view, B, c):
        y = y_of(B); hw = B['hw'] + 4; f_, fs, fl = col
        if view == 'side':
            return (f'    <path d="M{205 - 40 * B["dp"] - 4:.1f} {y - 5:.1f} L{205 + 38 * B["dp"] + 4:.1f} {y - 5:.1f} L{205 + 38 * B["dp"] + 4:.1f} {y + 5:.1f} L{205 - 40 * B["dp"] - 4:.1f} {y + 5:.1f} Z" fill="{f_}" stroke="{fl}" stroke-width="1.8"/>\n'
                    + (f'    <path d="M{205 - 8:.1f} {y - 2:.1f} L{205 + 12:.1f} {y - 2:.1f} L{205 + 14:.1f} {y + 22:.1f} L{205 - 10:.1f} {y + 22:.1f} Z" fill="{fs}" stroke="{fl}" stroke-width="1.8"/>\n' if pouches else ''))
        o = f'    <path d="M{200 - hw:.1f} {y - 5:.1f} Q200 {y + 1:.1f} {200 + hw:.1f} {y - 5:.1f} L{200 + hw:.1f} {y + 5:.1f} Q200 {y + 11:.1f} {200 - hw:.1f} {y + 5:.1f} Z" fill="{f_}" stroke="{fl}" stroke-width="1.8"/>\n'
        if view == 'front':
            o += f'    <path d="M193 {y - 4:.1f} L207 {y - 4:.1f} L207 {y + 9:.1f} L193 {y + 9:.1f} Z" fill="{buckle}" stroke="{fl}" stroke-width="1.6"/>\n'
        for k in range(pouches):
            x = 200 + (-1) ** k * (hw * 0.65)
            o += f'    <path d="M{x - 10:.1f} {y + 2:.1f} L{x + 10:.1f} {y + 2:.1f} L{x + 11:.1f} {y + 24:.1f} L{x - 11:.1f} {y + 24:.1f} Z" fill="{fs}" stroke="{fl}" stroke-width="1.8"/><path d="M{x - 10:.1f} {y + 9:.1f} L{x + 10:.1f} {y + 9:.1f}" stroke="{fl}" stroke-width="1.4"/>\n'
        return o
    return f

# ---------------------------------------------------------------- Misty
def misty():
    HR, HRS, HRL = '#f38a2b', '#cc6a1c', '#7a3a0c'
    c = dict(id='misty', name='Misty (Kanto)', build='girl', face='kid', eyes='girl', mouth='smile', pose='hip', tilt=-4,
             eye='#1f8a8a', eye_d='#0c4a4a', eye_l='#62c4c0', brow='#c8621c', hair_l=HRL,
             top=dict(kind='tank', col=('#ffd23d', '#e8b020', '#8a6410'), sleeves='none', hem='crop', loose=4),
             bottom_kind='shorts', bottom=('#4fb3a0', '#358a7a', '#1a4a40'), shorts_len=0.2,
             shoes='sneaker', shoe=('#e23b3b', '#b2234a', '#6a1420', '#f4f4f4'))
    skin(c, 'fair')
    bang = [(164, 92, 104, 22, 18, 0.15), (178, 92, 96, 24, 18, -0.15), (194, 92, 90, 22, 18, 0.15), (210, 92, 86, 24, 18, -0.15),
            (226, 92, 80, 22, 18, 0.15), (152, 98, 108, 40, 16, 0.15), (248, 98, 72, 40, 16, -0.15)]
    pony = [(238, 70, -38, 46, 22, 0.25), (240, 72, -20, 50, 22, 0.1), (240, 74, -2, 44, 20, -0.2), (236, 68, -56, 38, 18, 0.3)]
    band = '    <path d="M228 62 L246 58 L250 76 L232 80 Z" fill="#d6262e" stroke="#6a1420" stroke-width="2"/>\n'
    c['hair'] = {
        'front': locks(pony, HR, HRL) + band + pth(FRONT_CAP, HR, HRL) + shade('M222 50 C244 62 256 86 256 116 L246 104 C242 84 234 66 220 56 Z', HRS) + locks(bang, HR, HRL),
        'back': locks(mlocks(pony), HR, HRL) + mirror(band).join(['', '']) if False else locks(mlocks(pony), HR, HRL) + f'    <path d="{mirror("M228 62 L246 58 L250 76 L232 80 Z")}" fill="#d6262e" stroke="#6a1420" stroke-width="2"/>\n'
                + pth(BACK_CAP, HR, HRL) + locks([(160, 160, 110, 22, 18, 0.2), (180, 166, 96, 20, 18, -0.2), (200, 168, 90, 20, 18, 0.2), (220, 166, 84, 20, 18, -0.2), (240, 160, 70, 22, 18, 0.2)], HR, HRL),
        'side_back': locks([(250, 90, -70, 120, 50, 0.2), (256, 92, -50, 126, 50, 0.1), (258, 96, -30, 110, 46, -0.15)], HRS, HRL, 4)
                     + '    <path d="M232 70 L268 62 L276 104 L240 110 Z" fill="#a81e22" stroke="#6a1420" stroke-width="4"/>\n',
        'side': mass(SIDE_CAP, HR, HRL, 5) + locks([(140, 240, 190, 50, 40, -0.2), (150, 300, 172, 50, 38, -0.3), (190, 370, 140, 40, 34, -0.3)], HR, HRL, 4)
                + locks([(410, 206, 74, 56, 34, 0.15), (430, 206, 64, 46, 28, -0.1), (446, 210, 52, 36, 22, 0.1), (360, 230, 96, 80, 30, 0.1)], HR, HRL, 4),
    }
    def suspenders(view, B, c):
        y0 = B['nb'] + 4; y1 = B['hip'] - 0.3 * B['H']; r = '#d6262e'; rl = '#6a1420'
        if view == 'front':
            return (f'    <path d="M{200 - B["sw"] * 0.55:.1f} {B["sh"] - 4:.1f} L{200 - B["hw"] * 0.5:.1f} {y1 + 4:.1f} M{200 + B["sw"] * 0.55:.1f} {B["sh"] - 4:.1f} L{200 + B["hw"] * 0.5:.1f} {y1 + 4:.1f}" fill="none" stroke="{rl}" stroke-width="9" stroke-linecap="round"/>\n'
                    f'    <path d="M{200 - B["sw"] * 0.55:.1f} {B["sh"] - 4:.1f} L{200 - B["hw"] * 0.5:.1f} {y1 + 4:.1f} M{200 + B["sw"] * 0.55:.1f} {B["sh"] - 4:.1f} L{200 + B["hw"] * 0.5:.1f} {y1 + 4:.1f}" fill="none" stroke="{r}" stroke-width="5.5" stroke-linecap="round"/>\n')
        if view == 'back':
            return (f'    <path d="M{200 - B["sw"] * 0.55:.1f} {B["sh"] - 4:.1f} L{200 + B["hw"] * 0.5:.1f} {y1 + 4:.1f} M{200 + B["sw"] * 0.55:.1f} {B["sh"] - 4:.1f} L{200 - B["hw"] * 0.5:.1f} {y1 + 4:.1f}" fill="none" stroke="{rl}" stroke-width="9" stroke-linecap="round"/>\n'
                    f'    <path d="M{200 - B["sw"] * 0.55:.1f} {B["sh"] - 4:.1f} L{200 + B["hw"] * 0.5:.1f} {y1 + 4:.1f} M{200 + B["sw"] * 0.55:.1f} {B["sh"] - 4:.1f} L{200 - B["hw"] * 0.5:.1f} {y1 + 4:.1f}" fill="none" stroke="{r}" stroke-width="5.5" stroke-linecap="round"/>\n')
        return f'    <path d="M{205 + 6:.1f} {B["sh"] - 6:.1f} L{205 + 2:.1f} {y1 + 4:.1f}" fill="none" stroke="{rl}" stroke-width="9" stroke-linecap="round"/><path d="M{205 + 6:.1f} {B["sh"] - 6:.1f} L{205 + 2:.1f} {y1 + 4:.1f}" fill="none" stroke="{r}" stroke-width="5.5" stroke-linecap="round"/>\n'
    c['extras'] = [suspenders]
    return c

# ---------------------------------------------------------------- Brock
def brock():
    HR, HRS, HRL = '#6b3f22', '#4e2c16', '#2a160a'
    c = dict(id='brock', name='Brock (Kanto)', build='teen_m', face='square', eyes='squint', mouth='smile', pose='hip', tilt=0,
             eye='#1c1a1f', brow=HRL, hair_l=HRL, blush=False,
             top=dict(kind='tee', col=('#f08a2a', '#cc6a14', '#7a3a08'), sleeves='short', hem='hip', neck='crew', loose=8),
             outer=dict(kind='vest', col=('#5d8a2e', '#466a1e', '#24380c'), sleeves='none', hem='hip', loose=14, gap=14, lapels=False),
             bottom_kind='trousers', bottom=('#8a5a34', '#6a4224', '#3a2210'),
             shoes='shoe', shoe=('#3a2a1e', '#261a12', '#120c08', '#1c140e'))
    skin(c, 'tan')
    up = [(160, 70, -120, 56, 26, 0.1), (176, 60, -104, 66, 28, 0.08), (192, 56, -94, 72, 28, 0.05), (208, 56, -86, 72, 28, -0.05),
          (224, 60, -76, 66, 28, -0.08), (240, 70, -60, 56, 26, -0.1), (150, 88, -150, 34, 22, 0.1), (250, 88, -30, 34, 22, -0.1)]
    bang = [(168, 96, 96, 16, 16, 0.1), (186, 94, 90, 18, 16, -0.1), (204, 94, 88, 18, 16, 0.1), (222, 96, 84, 16, 16, -0.1)]
    c['hair'] = {
        'front': locks(up, HR, HRL) + pth(FRONT_CAP, HR, HRL) + shade('M222 50 C244 62 256 86 256 116 L246 104 C242 84 234 66 220 56 Z', HRS) + locks(bang, HR, HRL),
        'back': locks(up, HR, HRL) + pth(BACK_CAP, HR, HRL) + shade('M220 46 C246 60 260 90 256 130 C254 150 246 160 232 168 C240 140 240 100 220 50 Z', HRS),
        'side': locks([(300, 84, -92, 130, 46, 0.1), (250, 90, -112, 130, 46, 0.1), (200, 112, -132, 120, 44, 0.1), (350, 90, -74, 116, 44, -0.05),
                       (400, 120, -56, 90, 40, -0.1), (160, 160, -156, 96, 42, 0.1), (130, 230, 184, 56, 38, -0.2)], HR, HRL, 4)
                + mass(SIDE_CAP, HR, HRL, 5) + locks([(420, 206, 70, 44, 30, 0.1), (440, 210, 56, 34, 24, -0.1)], HR, HRL, 4)
                + shade('M160 270 C164 324 196 372 252 396 C226 396 190 380 168 348 C150 320 148 292 160 270 Z', HRS),
    }
    c['extras'] = [belt(('#5a3a22', '#3e2614', '#1e120a'), pouches=2)]
    return c

# ---------------------------------------------------------------- May
def may():
    HR, HRS, HRL = '#8a4b25', '#663418', '#361a08'
    RD = ('#e0302f', '#b2203a', '#6a1020')
    c = dict(id='may', name='May (Hoenn)', build='girl', face='kid', eyes='girl', mouth='open', pose='wave', tilt=-4,
             eye='#2a6ac0', eye_d='#163a78', eye_l='#78a8e8', brow='#6a3618', hair_l=HRL, fringe_y=96,
             top=dict(kind='tee', col=RD, sleeves='short', hem='waist', neck='collar', loose=6),
             bottom_kind='skirt', bottom=('#f4f4f4', '#d3d8e2', '#6a7390'), skirt_len=0.42, skirt_flare=1.35,
             under=('#2a2a2e', '#1a1a1e', '#0a0a0e'),
             shoes='sneaker', shoe=('#e0302f', '#b2203a', '#6a1020', '#f2c12e'),
             gloves=('#2a2a2e', '#1a1a1e', '#0a0a0e'), gl_line='#0a0a0e', long_gloves=False)
    skin(c, 'fair')
    wings = [(150, 112, 112, 70, 24, 0.45), (146, 120, 120, 66, 22, 0.5), (156, 108, 104, 60, 20, 0.35)]
    bang = [(166, 92, 100, 22, 18, 0.15), (182, 92, 94, 24, 18, -0.15), (198, 92, 88, 22, 18, 0.15), (214, 92, 84, 24, 18, -0.15), (230, 92, 80, 22, 18, 0.15)]
    c['hair'] = {
        'front_behind': pth('M146 104 C132 140 130 176 140 206 L260 206 C270 176 268 140 254 104 Z', HRS, HRL),
        'front': locks(wings, HR, HRL) + locks(mlocks(wings), HR, HRL) + pth(FRONT_CAP, HR, HRL) + locks(bang, HR, HRL),
        'back': pth('M140 104 C130 140 130 180 140 208 C170 216 230 216 260 208 C270 180 270 140 260 104 C258 70 234 44 200 44 C166 44 142 70 140 104 Z', HR, HRL)
                + shade('M222 50 C248 64 262 96 262 140 C262 172 256 196 250 206 L232 208 C246 176 248 120 222 56 Z', HRS)
                + locks([(148, 196, 112, 22, 18, 0.2), (170, 206, 96, 18, 18, -0.2), (200, 208, 90, 18, 18, 0.2), (230, 206, 84, 18, 18, -0.2), (252, 196, 68, 22, 18, 0.2)], HR, HRL),
        'side_far': '',
        'side': mass(SIDE_CAP.replace('C240 412 268 412 290 404', 'C240 440 268 470 296 470'), HR, HRL, 5, 'soft')
                + locks([(150, 300, 150, 90, 50, -0.4), (190, 360, 130, 110, 56, -0.4), (240, 410, 120, 90, 48, -0.3)], HR, HRL, 4)
                + locks([(420, 206, 70, 50, 32, 0.15), (436, 208, 58, 40, 24, -0.1), (360, 236, 112, 130, 40, 0.4)], HR, HRL, 4),
    }
    # the red bandana: a cloth cap over the top of the head, knotted into a bow standing up on top; a white Poké Ball mark
    bow = ('M176 50 C160 24 150 6 168 4 C184 4 196 30 198 48 Z M224 50 C240 24 250 6 232 4 C216 4 204 30 202 48 Z')
    c['hat'] = {
        'front': pth(bow, RD[0], RD[2], 2.4) + shade('M224 50 C240 24 250 6 232 4 C244 18 236 34 222 50 Z', RD[1])
                 + pth('M140 104 C136 66 164 40 200 40 C236 40 264 66 260 104 C240 96 222 92 200 92 C178 92 160 96 140 104 Z', RD[0], RD[2], 2.4)
                 + shade('M226 46 C250 60 262 80 260 104 C252 100 246 98 240 97 C242 80 236 62 222 48 Z', RD[1])
                 + '    <circle cx="200" cy="66" r="9" fill="#f4f4f4" stroke="#6a1020" stroke-width="1.8"/><path d="M191 66 L209 66" stroke="#6a1020" stroke-width="1.8"/><path d="M193 92 C196 84 204 84 207 92" fill="none" stroke="#6a1020" stroke-width="1.4"/>\n'
                 + pth('M192 44 L208 44 L208 56 L192 56 Z', RD[1], RD[2], 2.2),
        'back': pth(mirror(bow), RD[0], RD[2], 2.4) + pth('M140 106 C136 66 164 40 200 40 C236 40 264 66 260 106 C240 112 160 112 140 106 Z', RD[0], RD[2], 2.4)
                + pth('M192 44 L208 44 L208 56 L192 56 Z', RD[1], RD[2], 2.2) + pth('M194 108 L184 150 L196 146 L200 108 Z M206 108 L216 150 L204 146 L200 108 Z', RD[0], RD[2], 2.2),
        'side': pth('M120 238 C108 150 190 60 300 56 C396 54 450 118 460 214 C380 222 220 232 120 238 Z', RD[0], RD[2], 5)
                + shade('M120 238 C112 170 150 104 216 76 C180 114 166 168 170 232 Z', RD[1])
                + pth('M270 66 C240 10 220 -30 250 -36 C280 -40 300 10 300 56 Z M300 56 C320 6 340 -30 366 -20 C390 -10 360 30 320 62 Z', RD[0], RD[2], 5)
                + pth('M120 232 L84 300 L110 300 L126 250 Z', RD[0], RD[2], 4)
                + '    <circle cx="410" cy="160" r="22" fill="#f4f4f4" stroke="#6a1020" stroke-width="4"/><path d="M388 160 L432 160" stroke="#6a1020" stroke-width="4"/>\n',
    }
    def pouch(view, B, c):
        y = B['hip'] - 0.28 * B['H']
        if view == 'front':
            return f'    <path d="M{200 + B["hw"] * 0.3:.1f} {y:.1f} L{200 + B["hw"] + 6:.1f} {y - 4:.1f} L{200 + B["hw"] + 8:.1f} {y + 20:.1f} L{200 + B["hw"] * 0.3:.1f} {y + 24:.1f} Z" fill="#f2c12e" stroke="#7a5a08" stroke-width="2"/><path d="M{200 + B["hw"] * 0.3:.1f} {y + 8:.1f} L{200 + B["hw"] + 7:.1f} {y + 5:.1f}" stroke="#7a5a08" stroke-width="1.4"/>\n'
        if view == 'side':
            return f'    <path d="M{205 - 4:.1f} {y:.1f} L{205 + 24:.1f} {y - 2:.1f} L{205 + 26:.1f} {y + 22:.1f} L{205 - 4:.1f} {y + 24:.1f} Z" fill="#f2c12e" stroke="#7a5a08" stroke-width="2"/>\n'
        return f'    <path d="M{200 - B["hw"] - 8:.1f} {y - 4:.1f} L{200 - B["hw"] * 0.3:.1f} {y:.1f} L{200 - B["hw"] * 0.3:.1f} {y + 24:.1f} L{200 - B["hw"] - 8:.1f} {y + 20:.1f} Z" fill="#f2c12e" stroke="#7a5a08" stroke-width="2"/>\n'
    def zip_(view, B, c):
        if view != 'front': return ''
        return f'    <path d="M200 {B["nb"] + 8:.1f} L200 {B["waist"] + 4:.1f}" stroke="#f4f4f4" stroke-width="4"/><path d="M200 {B["nb"] + 8:.1f} L200 {B["waist"] + 4:.1f}" stroke="#6a7390" stroke-width="1"/>\n'
    c['extras'] = [zip_, pouch]
    return c

# ---------------------------------------------------------------- Dawn
def dawn():
    HR, HRS, HRL, HRH = '#25306e', '#1a2250', '#0c1230', '#4a5aa8'
    c = dict(id='dawn', name='Dawn (Sinnoh)', build='girl', face='kid', eyes='girl', mouth='smile', pose='relaxed', tilt=-3,
             eye='#2a5ac8', eye_d='#142e78', eye_l='#78a0e8', brow='#2a3270', hair_l=HRL, fringe_y=96,
             top=dict(kind='tank', col=BLK, sleeves='none', hem='hip', loose=4),
             bottom_kind='skirt', bottom=('#f27fb0', '#d65a92', '#7a2050'), skirt_len=0.4, skirt_flare=1.35,
             legwear='over_knee', legwear_col=('#1f1f27', '#14141a', '#060608'),
             shoes='boot_tall', boot_top=0.66, shoe=('#f27fb0', '#d65a92', '#7a2050', '#7a2050'))
    skin(c, 'light')
    bang = [(160, 94, 100, 26, 18, 0.1), (176, 94, 94, 28, 18, -0.1), (192, 94, 90, 26, 18, 0.1), (208, 94, 88, 26, 18, -0.1),
            (224, 94, 84, 28, 18, 0.1), (240, 94, 80, 26, 18, -0.1)]
    side_l = 'M150 100 C140 140 138 200 142 262 C146 270 154 272 158 264 C156 210 158 150 166 104 Z'
    clip = '    <path d="M140 150 L160 148 L161 158 L141 160 Z" fill="#f2c12e" stroke="#7a5a08" stroke-width="1.8"/>\n'
    c['hair'] = {
        'front_behind': pth('M140 100 C120 200 116 300 122 400 C150 410 250 410 278 400 C284 300 280 200 260 100 Z', HRS, HRL)
                        + locks([(130, 396, 96, 22, 22, 0.2), (160, 404, 90, 20, 22, -0.2), (240, 404, 90, 20, 22, 0.2), (270, 396, 84, 22, 22, -0.2)], HRS, HRL),
        'front': pth(side_l, HR, HRL) + pth(mirror(side_l), HR, HRL) + clip + mirror(clip).join(['', '']) if False else
                 pth(side_l, HR, HRL) + pth(mirror(side_l), HR, HRL) + clip + f'    <path d="{mirror("M140 150 L160 148 L161 158 L141 160 Z")}" fill="#f2c12e" stroke="#7a5a08" stroke-width="1.8"/>\n'
                 + pth(FRONT_CAP, HR, HRL) + locks(bang, HR, HRL),
        'back': pth('M138 100 C120 200 116 300 122 400 C150 412 250 412 278 400 C284 300 280 200 262 100 C258 64 232 42 200 42 C168 42 142 64 138 100 Z', HR, HRL)
                + shade('M224 48 C252 62 268 100 270 160 C274 260 276 340 278 400 L250 406 C254 300 256 180 222 56 Z', HRS)
                + '    <path d="M170 120 C166 220 164 320 166 400 M200 120 L200 404 M230 120 C234 220 236 320 234 400" fill="none" stroke="' + HRL + '" stroke-width="1.4"/>\n'
                + locks([(130, 396, 96, 22, 22, 0.2), (160, 404, 90, 20, 22, -0.2), (200, 406, 90, 20, 22, 0.2), (240, 404, 90, 20, 22, 0.2), (270, 396, 84, 22, 22, -0.2)], HR, HRL),
        'side_behind': pth('M150 300 C120 520 110 760 130 920 C170 940 250 940 290 920 C300 760 300 560 290 410 Z', HR, HRL, 5)
                       + '    <path d="M180 420 C170 600 168 780 176 920 M232 430 C230 600 236 780 244 920" fill="none" stroke="' + HRL + '" stroke-width="3"/>\n',
        'side': mass(SIDE_CAP, HR, HRL, 5, 'soft') + pth('M340 230 C330 300 330 420 340 520 C356 540 372 536 376 516 C368 420 366 320 372 240 Z', HR, HRL, 4)
                + '    <path d="M336 300 L376 296 L378 320 L338 324 Z" fill="#f2c12e" stroke="#7a5a08" stroke-width="4"/>\n'
                + locks([(420, 214, 76, 50, 30, 0.1), (436, 214, 66, 44, 26, -0.1), (448, 216, 56, 34, 20, 0.1)], HR, HRL, 4),
    }
    # the white beanie (ribbed band, a pink Poké Ball clip on the side)
    c['hat'] = {
        'front': pth('M138 104 C132 60 162 30 200 30 C238 30 268 60 262 104 Z', '#f4f5f8', '#6a7390', 2.4)
                 + shade('M226 36 C252 50 266 76 262 104 L246 104 C248 80 240 56 222 40 Z', '#d3d8e2')
                 + pth('M136 92 C170 100 230 100 264 92 L266 110 C232 118 168 118 134 110 Z', '#f4f5f8', '#6a7390', 2.4)
                 + '    <path d="M150 96 L149 113 M166 98 L165 116 M182 99 L182 117 M198 99 L198 118 M214 99 L214 117 M230 98 L231 116 M246 96 L247 113" stroke="#b9c0ce" stroke-width="1.4"/>\n'
                 + '    <circle cx="246" cy="78" r="9" fill="#f27fb0" stroke="#7a2050" stroke-width="1.8"/><path d="M237 78 L255 78" stroke="#7a2050" stroke-width="1.6"/><circle cx="246" cy="78" r="3" fill="#f4f4f4" stroke="#7a2050" stroke-width="1.2"/>\n',
        'back': pth('M138 104 C132 60 162 30 200 30 C238 30 268 60 262 104 Z', '#f4f5f8', '#6a7390', 2.4)
                + pth('M136 92 C170 100 230 100 264 92 L266 110 C232 118 168 118 134 110 Z', '#f4f5f8', '#6a7390', 2.4),
        'side': pth('M116 246 C100 150 180 44 300 40 C404 38 458 112 462 222 C380 232 220 240 116 246 Z', '#f4f5f8', '#6a7390', 5)
                + pth('M112 216 C220 206 380 196 462 192 L466 236 C380 240 220 250 114 260 Z', '#f4f5f8', '#6a7390', 5)
                + '    <circle cx="330" cy="150" r="22" fill="#f27fb0" stroke="#7a2050" stroke-width="4"/><path d="M308 150 L352 150" stroke="#7a2050" stroke-width="4"/>\n',
    }
    def scarf(view, B, c):
        y = B['nb'] - 4; R, RS, RL = '#d6262e', '#a8183a', '#5a0c18'
        if view == 'front':
            return (f'    <path d="M{200 - B["nw"] - 10:.1f} {y - 6:.1f} Q200 {y + 10:.1f} {200 + B["nw"] + 10:.1f} {y - 6:.1f} L{200 + B["nw"] + 12:.1f} {y + 8:.1f} Q200 {y + 22:.1f} {200 - B["nw"] - 12:.1f} {y + 8:.1f} Z" fill="{R}" stroke="{RL}" stroke-width="2"/>\n'
                    f'    <path d="M{200 - 10:.1f} {y + 10:.1f} L{200 - 18:.1f} {y + 56:.1f} L{200 - 2:.1f} {y + 58:.1f} L{200 + 2:.1f} {y + 12:.1f} Z" fill="{RS}" stroke="{RL}" stroke-width="2"/>\n')
        if view == 'back':
            return f'    <path d="M{200 - B["nw"] - 10:.1f} {y - 4:.1f} Q200 {y + 6:.1f} {200 + B["nw"] + 10:.1f} {y - 4:.1f} L{200 + B["nw"] + 12:.1f} {y + 10:.1f} Q200 {y + 20:.1f} {200 - B["nw"] - 12:.1f} {y + 10:.1f} Z" fill="{R}" stroke="{RL}" stroke-width="2"/>\n'
        return (f'    <path d="M{205 - 16:.1f} {y - 14:.1f} L{205 + 26:.1f} {y - 10:.1f} L{205 + 28:.1f} {y + 6:.1f} L{205 - 18:.1f} {y + 2:.1f} Z" fill="{R}" stroke="{RL}" stroke-width="2"/>'
                f'<path d="M{205 + 22:.1f} {y + 2:.1f} L{205 + 34:.1f} {y + 44:.1f} L{205 + 20:.1f} {y + 46:.1f} L{205 + 14:.1f} {y + 4:.1f} Z" fill="{RS}" stroke="{RL}" stroke-width="2"/>\n')
    c['extras'] = [scarf]
    return c

# ---------------------------------------------------------------- Team Rocket: Jessie, James, Butch, Cassidy
def rocket(c, skirt=True, boots='boot_tall', top_hem='crop'):
    c.update(top=dict(kind='tee', col=BLK, sleeves='none', hem=top_hem, loose=4),
             outer=dict(kind='crop_jacket', col=WH, sleeves='long', hem='waist' if skirt else 'hip', loose=10, gap=16, lapels=True),
             gloves=BLK, gl_line=BLK[2],
             shoes=boots, boot_top=0.3 if skirt else 0.58, shoe=('#25252d', '#17171d', '#0a0a0e', '#0a0a0e'))
    if skirt:
        c.update(bottom_kind='skirt', bottom=WH, skirt_len=0.38, skirt_flare=1.2)
    else:
        c.update(bottom_kind='trousers', bottom=WH)
    c['extras'] = [logo_R]
    return c

def jessie():
    HR, HRS, HRL = '#d6336c', '#a81e50', '#5a0c28'
    c = dict(id='jessie', name='Jessie (Team Rocket)', build='woman', face='adult', eyes='woman', mouth='smirk', pose='hip', tilt=-4,
             eye='#2a5ac0', eye_d='#142e78', eye_l='#78a0e8', brow='#a81e50', hair_l=HRL, fringe_y=92, midriff=True)
    skin(c, 'light'); rocket(c)
    sweep = [(160, 92, 160, 40, 20, -0.4), (176, 88, 168, 52, 22, -0.4), (196, 86, 176, 60, 22, -0.4), (218, 86, 184, 66, 22, -0.4)]
    curl = ('M150 120 C110 220 80 360 92 500 C100 600 150 660 220 660 C290 660 330 600 320 540 C312 490 270 480 250 510 '
            'C236 534 252 566 276 560 C262 590 220 596 196 570 C150 520 170 380 240 120 Z')
    c['hair'] = {
        'front_behind': pth('M146 100 C110 200 90 340 100 480 C140 520 260 520 300 480 C310 340 290 200 254 100 Z', HRS, HRL)
                        + pth('M100 470 C90 560 130 620 200 624 C260 626 300 600 300 560 C298 520 262 508 246 530 C234 548 250 572 270 566 C256 590 216 592 196 570 C176 546 190 500 220 480 Z', HR, HRL),
        'front': pth(FRONT_CAP, HR, HRL) + locks(sweep, HR, HRL) + locks([(150, 100, 104, 70, 20, 0.2), (250, 100, 76, 70, 20, -0.2)], HR, HRL)
                 + shade('M222 50 C244 62 256 86 256 116 L246 104 C242 84 234 66 220 56 Z', HRS),
        'back': pth('M142 100 C110 200 90 340 100 480 C140 520 260 520 300 480 C310 340 290 200 258 100 C256 66 232 42 200 42 C168 42 144 66 142 100 Z', HR, HRL)
                + shade('M226 48 C262 70 290 160 298 300 C302 380 302 440 300 480 L270 500 C282 380 280 200 224 56 Z', HRS)
                + pth('M100 470 C90 560 130 620 200 624 C260 626 300 600 300 560 C298 520 262 508 246 530 C234 548 250 572 270 566 C256 590 216 592 196 570 C176 546 190 500 220 480 Z', HR, HRL)
                + '    <path d="M170 120 C150 240 146 360 150 460 M230 120 C250 240 256 360 254 460" fill="none" stroke="' + HRL + '" stroke-width="1.4"/>\n',
        'side_behind': pth('M200 120 C80 260 20 500 40 800 C60 1000 200 1100 340 1060 C440 1030 460 920 400 880 C350 850 300 880 310 930 C318 970 370 970 380 940 C380 1000 300 1030 250 1000 C150 940 150 700 240 400 Z', HR, HRL, 5)
                       + shade('M200 160 C120 300 80 520 96 780 C110 900 170 980 240 1000 C160 900 160 680 240 400 Z', HRS),
        'side': pth('M452 214 C452 150 400 68 300 66 C190 64 110 140 110 250 C110 330 150 390 214 410 L290 404 C284 380 280 352 282 330 L298 290 L326 300 C336 280 346 252 356 230 L400 226 Z', HR, HRL, 5)
                + locks([(430, 190, 160, 120, 40, -0.3), (440, 210, 150, 100, 36, -0.3), (360, 236, 100, 130, 34, 0.2)], HR, HRL, 4),
    }
    c['face_extra'] = '    <circle cx="140" cy="160" r="4" fill="#3ab060" stroke="#1a5a30" stroke-width="1.4"/><circle cx="260" cy="160" r="4" fill="#3ab060" stroke="#1a5a30" stroke-width="1.4"/>\n'
    return c

def james():
    HR, HRS, HRL = '#7b86d8', '#5a64b0', '#2a3070'
    c = dict(id='james', name='James (Team Rocket)', build='man', face='adult', eyes='man', mouth='smirk', pose='relaxed', tilt=3,
             eye='#2a9a5a', eye_d='#14502e', eye_l='#78c898', brow='#5a64b0', hair_l=HRL, fringe_y=92)
    skin(c, 'light'); rocket(c, skirt=False, top_hem='hip')
    c['outer']['hem'] = 'hip'
    bang = [(170, 92, 98, 46, 20, 0.15), (186, 90, 92, 52, 20, -0.15), (200, 90, 90, 56, 18, 0.1), (214, 90, 88, 52, 20, 0.15), (230, 92, 82, 46, 20, -0.15)]
    side_l = 'M146 100 C138 130 136 160 140 190 C146 196 154 196 158 188 C156 160 158 130 166 104 Z'
    c['hair'] = {
        'front': pth(side_l, HR, HRL) + pth(mirror(side_l), HR, HRL) + pth(FRONT_CAP, HR, HRL) + locks(bang, HR, HRL)
                 + shade('M222 50 C244 62 256 86 256 116 L246 104 C242 84 234 66 220 56 Z', HRS),
        'back': pth('M140 100 C136 140 138 176 146 196 C170 206 230 206 254 196 C262 176 264 140 260 100 C258 64 232 42 200 42 C168 42 142 64 140 100 Z', HR, HRL)
                + shade('M224 48 C252 64 264 100 262 150 C260 176 256 190 250 196 L234 200 C244 160 244 100 222 56 Z', HRS)
                + locks([(156, 192, 104, 18, 18, 0.2), (180, 200, 94, 16, 18, -0.2), (204, 202, 90, 16, 18, 0.2), (228, 200, 86, 16, 18, -0.2), (250, 192, 76, 18, 18, 0.2)], HR, HRL),
        'side': mass(SIDE_CAP.replace('C240 412 268 412 290 404', 'C240 440 268 450 296 446'), HR, HRL, 5, 'soft')
                + locks([(150, 300, 160, 70, 44, -0.3), (200, 370, 130, 80, 44, -0.3), (250, 420, 110, 50, 40, -0.2)], HR, HRL, 4)
                + locks([(420, 200, 80, 110, 40, 0.15), (440, 206, 72, 90, 30, -0.1), (380, 220, 94, 120, 36, 0.1)], HR, HRL, 4),
    }
    return c

def butch():
    HR, HRS, HRL = '#3aa890', '#2a806c', '#104038'
    c = dict(id='butch', name='Butch (Team Rocket)', build='man', face='adult', eyes='man', mouth='smirk', pose='hip', tilt=2,
             eye='#3a3a44', eye_d='#141418', brow=HRS, hair_l=HRL, fringe_y=92)
    skin(c, 'fair'); rocket(c, skirt=False, top_hem='hip')
    c['outer']['hem'] = 'hip'
    bang = [(166, 94, 100, 26, 20, 0.15), (182, 92, 94, 30, 20, -0.15), (198, 92, 88, 30, 20, 0.15), (214, 92, 84, 28, 20, -0.15), (232, 94, 78, 26, 20, 0.15)]
    c['hair'] = {
        'front': pth(FRONT_CAP, HR, HRL) + locks(bang, HR, HRL) + shade('M222 50 C244 62 256 86 256 116 L246 104 C242 84 234 66 220 56 Z', HRS)
                 + locks([(148, 104, 108, 40, 16, 0.15), (252, 104, 72, 40, 16, -0.15)], HR, HRL),
        'back': pth(BACK_CAP, HR, HRL) + shade('M220 46 C246 60 260 90 256 130 C254 150 246 160 232 168 C240 140 240 100 220 50 Z', HRS),
        'side': mass(SIDE_CAP, HR, HRL, 5) + locks([(150, 300, 170, 60, 40, -0.3), (190, 370, 140, 50, 36, -0.3)], HR, HRL, 4)
                + locks([(420, 204, 70, 70, 36, 0.15), (440, 208, 60, 56, 28, -0.1)], HR, HRL, 4),
    }
    return c

def cassidy():
    HR, HRS, HRL = '#f2d36a', '#d6aa3a', '#7a5a10'
    c = dict(id='cassidy', name='Cassidy (Team Rocket)', build='woman', face='adult', eyes='woman', mouth='smirk', pose='relaxed', tilt=-3,
             eye='#7a3a8a', eye_d='#3e1a48', eye_l='#b080c0', brow=HRS, hair_l=HRL, fringe_y=92, midriff=True)
    skin(c, 'light'); rocket(c)
    curl = 'M150 110 C120 140 112 190 128 230 C140 262 170 270 180 250 C190 230 170 214 158 226 C150 210 150 170 168 140 Z'
    bang = [(164, 92, 104, 26, 20, 0.15), (182, 90, 96, 28, 20, -0.15), (200, 90, 90, 28, 20, 0.15), (218, 90, 84, 28, 20, -0.15), (236, 92, 78, 26, 20, 0.15)]
    c['hair'] = {
        'front_behind': pth(curl, HR, HRL) + pth(mirror(curl), HR, HRL),
        'front': pth(FRONT_CAP, HR, HRL) + locks(bang, HR, HRL) + shade('M222 50 C244 62 256 86 256 116 L246 104 C242 84 234 66 220 56 Z', HRS),
        'back': pth(curl, HR, HRL) + pth(mirror(curl), HR, HRL) + pth(BACK_CAP, HR, HRL)
                + shade('M220 46 C246 60 260 90 256 130 C254 150 246 160 232 168 C240 140 240 100 220 50 Z', HRS),
        'side_back': pth('M210 300 C130 340 100 470 150 560 C190 630 270 610 270 560 C270 520 230 510 214 530 C204 550 222 570 240 562 C220 590 180 580 166 540 C150 480 180 400 250 380 Z', HR, HRL, 5),
        'side': mass(SIDE_CAP, HR, HRL, 5, 'soft') + locks([(420, 204, 74, 60, 34, 0.15), (440, 208, 62, 50, 28, -0.1), (390, 210, 90, 70, 34, 0.1)], HR, HRL, 4),
    }
    return c

# ---------------------------------------------------------------- Professor Oak and Blaine (lab coats)
def oak():
    HR, HRS, HRL = '#c9c9cf', '#a2a2aa', '#5a5a62'
    c = dict(id='oak', name='Professor Oak', build='old_m', face='adult', eyes='old', mouth='smile', pose='relaxed', tilt=0,
             eye='#4a3424', eye_d='#1e140c', brow='#9a9aa4', hair_l=HRL, blush=False, fringe_y=88,
             top=dict(kind='long', col=('#a8384a', '#86243a', '#48101c'), sleeves='none', hem='hip', neck='collar', loose=8),
             outer=dict(kind='coat', col=WH, sleeves='long', hem='knee', loose=16, gap=12, lapels=True),
             bottom_kind='trousers', bottom=('#8a7050', '#6a5438', '#3a2c1a'),
             shoes='shoe', shoe=('#5a3a22', '#3e2614', '#1e120a', '#1e120a'))
    skin(c, 'fair')
    spikes = [(170, 74, -120, 34, 26, 0.2), (190, 66, -100, 38, 28, 0.15), (212, 66, -80, 38, 28, -0.15), (232, 74, -60, 34, 26, -0.2),
              (148, 104, -170, 26, 24, 0.1), (252, 104, -10, 26, 24, -0.1)]
    c['hair'] = {
        'front': locks(spikes, HR, HRL) + pth('M142 118 C136 84 160 56 200 54 C240 56 264 84 258 118 C250 106 232 96 214 98 C204 84 190 84 182 96 C168 96 152 104 142 118 Z', HR, HRL),
        'back': locks(spikes, HR, HRL) + pth(BACK_CAP, HR, HRL) + shade('M220 46 C246 60 260 90 256 130 C254 150 246 160 232 168 C240 140 240 100 220 50 Z', HRS),
        'side': locks([(300, 92, -96, 70, 44, 0.2), (240, 100, -130, 80, 44, 0.2), (180, 140, -160, 70, 42, 0.2), (360, 100, -70, 60, 40, -0.1)], HR, HRL, 4)
                + mass(SIDE_CAP, HR, HRL, 5) + locks([(430, 200, 30, 46, 34, 0.2)], HR, HRL, 4),
    }
    return c

def blaine():
    c = dict(id='blaine', name='Blaine (Cinnabar)', build='old_m', face='adult', eyes='shades', mouth='mustache', pose='relaxed', tilt=0,
             eye='#2a2a2e', brow='#f0f0f2', hair_l='#8a8a92', blush=False, fringe_shadow=False,
             skull='M146 110 C144 66 168 44 200 44 C232 44 256 66 254 110 Z',
             top=dict(kind='long', col=('#e0a030', '#b87c18', '#5a3a08'), sleeves='none', hem='hip', neck='collar', loose=8),
             outer=dict(kind='coat', col=WH, sleeves='long', hem='knee', loose=16, gap=12, lapels=True),
             bottom_kind='trousers', bottom=('#6a5a4a', '#4e4234', '#2a221a'),
             shoes='shoe', shoe=('#3a2a1e', '#261a12', '#120c08', '#120c08'))
    skin(c, 'fair')
    side_tuft = 'M140 116 C136 132 138 150 146 160 L152 156 C148 144 148 130 150 118 Z'
    c['hair'] = {
        'front': pth(side_tuft, '#f0f0f2', '#8a8a92') + pth(mirror(side_tuft), '#f0f0f2', '#8a8a92') + '    <path d="M176 60 Q190 54 204 56" stroke="#ffffff" stroke-opacity=".5" stroke-width="5" stroke-linecap="round" fill="none"/>\n',
        'back': pth('M146 118 C146 136 152 150 162 158 L170 150 C162 142 158 132 156 120 Z', '#f0f0f2', '#8a8a92') + pth(mirror('M146 118 C146 136 152 150 162 158 L170 150 C162 142 158 132 156 120 Z'), '#f0f0f2', '#8a8a92'),
        'side': pth('M250 300 C240 340 250 380 280 396 L296 380 C280 360 276 330 282 300 Z', '#f0f0f2', '#8a8a92', 4)
                + '    <path d="M230 110 Q300 86 370 110" stroke="#ffffff" stroke-opacity=".5" stroke-width="12" stroke-linecap="round" fill="none"/>\n',
    }
    return c

# ---------------------------------------------------------------- Nurse Joy and Officer Jenny
def joy():
    HR, HRS, HRL = '#f28ab8', '#d6669a', '#7a2a50'
    PK = ('#f6a8c8', '#e080a8', '#7a2a50')
    c = dict(id='joy', name='Nurse Joy', build='woman', face='adult', eyes='woman', mouth='smile', pose='relaxed', tilt=-3,
             eye='#3a78d8', eye_d='#1d3a78', eye_l='#8cbcf2', brow=HRS, hair_l=HRL, fringe_y=90,
             top=dict(kind='tee', col=PK, sleeves='short', hem='waist', neck='crew', loose=6),
             bottom_kind='skirt', bottom=PK, skirt_len=0.9, skirt_flare=1.25,
             legwear='tights', legwear_col=('#f8eee6', '#e8d8cc', '#9a8a7a'),
             shoes='shoe', shoe=('#f4f5f8', '#d3d8e2', '#6a7390', '#6a7390'))
    skin(c, 'light')
    loop = 'M146 110 C124 116 112 150 122 178 C130 200 156 204 166 186 C174 170 162 154 150 160 C144 150 146 130 156 116 Z'
    bang = [(166, 90, 104, 30, 20, 0.2), (184, 88, 96, 34, 20, -0.15), (202, 88, 90, 32, 20, 0.15), (220, 88, 84, 32, 20, -0.15), (236, 90, 78, 30, 20, 0.15)]
    c['hair'] = {
        'front_behind': pth(loop, HR, HRL) + pth(mirror(loop), HR, HRL),
        'front': pth(FRONT_CAP, HR, HRL) + locks(bang, HR, HRL),
        'back': pth(loop, HR, HRL) + pth(mirror(loop), HR, HRL) + pth(BACK_CAP, HR, HRL) + shade('M220 46 C246 60 260 90 256 130 C254 150 246 160 232 168 C240 140 240 100 220 50 Z', HRS),
        'side_back': pth('M230 330 C170 330 150 400 176 450 C200 496 270 480 270 440 C270 410 240 400 226 416 C216 430 230 446 246 440 C236 460 200 458 196 430 C190 390 220 360 270 360 Z', HR, HRL, 5),
        'side': mass(SIDE_CAP, HR, HRL, 5, 'soft') + locks([(420, 200, 74, 70, 34, 0.15), (440, 206, 62, 56, 28, -0.1), (380, 210, 96, 90, 34, 0.1)], HR, HRL, 4),
    }
    c['hat'] = {
        'front': pth('M162 66 C164 46 180 36 200 36 C220 36 236 46 238 66 L232 86 L168 86 Z', '#f4f5f8', '#6a7390', 2.2)
                 + '    <path d="M196 50 L204 50 L204 56 L210 56 L210 64 L204 64 L204 70 L196 70 L196 64 L190 64 L190 56 L196 56 Z" fill="#e0302f"/>\n',
        'back': pth('M162 66 C164 46 180 36 200 36 C220 36 236 46 238 66 L232 86 L168 86 Z', '#f4f5f8', '#6a7390', 2.2),
        'side': pth('M250 70 C260 20 320 4 370 20 C400 32 410 60 400 100 L270 110 Z', '#f4f5f8', '#6a7390', 4)
                + '    <path d="M326 40 L346 40 L346 56 L362 56 L362 76 L346 76 L346 92 L326 92 L326 76 L310 76 L310 56 L326 56 Z" fill="#e0302f"/>\n',
    }
    def apron(view, B, c):
        if view == 'back':
            y = B['waist']
            return f'    <path d="M186 {y - 4:.1f} L214 {y - 4:.1f} L222 {y + 26:.1f} L210 {y + 28:.1f} L200 {y + 8:.1f} L190 {y + 28:.1f} L178 {y + 26:.1f} Z" fill="#f4f5f8" stroke="#6a7390" stroke-width="1.8"/>\n'
        if view == 'side':
            # the apron lies along the front of the body: over the bust, in at the waist, out over the skirt
            fr = 43 * B['dp']; cx = 205; sh = B['sh']; H = B['H']; wa = B['waist']; hem = B['hip'] + 0.8 * H
            outer = [(cx + fr + 2, sh + 0.22 * H), (cx + fr + 15, sh + 0.46 * H), (cx + fr, sh + 0.66 * H), (cx + fr - 10, wa), (cx + fr + 18, hem)]
            inner = [(cx + fr + 4, hem + 1), (cx + fr - 18, wa), (cx + fr - 8, sh + 0.64 * H), (cx + fr + 6, sh + 0.46 * H), (cx + fr - 6, sh + 0.24 * H)]
            from rig import smooth
            return (f'    <path d="{smooth(outer + inner)}" fill="#f4f5f8" stroke="#6a7390" stroke-width="1.8"/>\n'
                    f'    <path d="M{cx - 30:.1f} {wa:.1f} L{cx + fr - 16:.1f} {wa:.1f}" stroke="#f4f5f8" stroke-width="4"/>\n')
        top_y = B['sh'] + 0.18 * B['H']; hem = B['hip'] + 0.8 * B['H']
        return (f'    <path d="M{200 - B["ww"] * 0.7:.1f} {top_y:.1f} L{200 + B["ww"] * 0.7:.1f} {top_y:.1f} L{200 + B["ww"] * 0.75:.1f} {B["waist"]:.1f} '
                f'L{200 + B["hw"] * 1.05:.1f} {hem:.1f} Q200 {hem + 8:.1f} {200 - B["hw"] * 1.05:.1f} {hem:.1f} L{200 - B["ww"] * 0.75:.1f} {B["waist"]:.1f} Z" fill="#f4f5f8" stroke="#6a7390" stroke-width="2"/>\n'
                f'    <path d="M{200 + B["ww"] * 0.2:.1f} {B["waist"]:.1f} L{200 + B["hw"] * 0.6:.1f} {hem:.1f} L{200 + B["hw"] * 1.05:.1f} {hem:.1f} L{200 + B["ww"] * 0.75:.1f} {B["waist"]:.1f} Z" fill="#d3d8e2" stroke="none"/>\n'
                f'    <path d="M{200 - B["ww"] * 0.75:.1f} {B["waist"]:.1f} L{200 + B["ww"] * 0.75:.1f} {B["waist"]:.1f}" stroke="#6a7390" stroke-width="2"/>\n')
    c['extras'] = [apron]
    return c

def jenny():
    HR, HRS, HRL = '#3a9aa8', '#287480', '#0e3a42'
    BL = ('#2f5ab8', '#22438a', '#0e1e48')
    c = dict(id='jenny', name='Officer Jenny', build='woman', face='adult', eyes='woman', mouth='smile', pose='hip', tilt=-3,
             eye='#2a7a6a', eye_d='#103a32', eye_l='#68b8a8', brow=HRS, hair_l=HRL, fringe_y=90,
             top=dict(kind='tee', col=BL, sleeves='short', hem='waist', neck='collar', loose=6),
             bottom_kind='skirt', bottom=BL, skirt_len=0.4, skirt_flare=1.1,
             shoes='boot_tall', boot_top=0.6, shoe=('#25252d', '#17171d', '#0a0a0e', '#0a0a0e'),
             gloves=('#f4f5f8', '#d3d8e2', '#6a7390'), gl_line='#6a7390', long_gloves=False)
    skin(c, 'light')
    side_l = 'M146 100 C136 140 134 180 140 214 C146 222 154 222 158 212 C156 180 158 140 166 104 Z'
    bang = [(166, 92, 104, 28, 20, 0.15), (184, 90, 96, 30, 20, -0.15), (202, 90, 90, 30, 20, 0.15), (220, 90, 84, 30, 20, -0.15), (236, 92, 78, 28, 20, 0.15)]
    c['hair'] = {
        'front_behind': pth('M146 104 C132 150 130 200 140 240 L260 240 C270 200 268 150 254 104 Z', HRS, HRL),
        'front': pth(side_l, HR, HRL) + pth(mirror(side_l), HR, HRL) + pth(FRONT_CAP, HR, HRL) + locks(bang, HR, HRL),
        'back': pth('M140 100 C130 150 130 200 140 240 C170 250 230 250 260 240 C270 200 270 150 260 100 C258 64 232 42 200 42 C168 42 142 64 140 100 Z', HR, HRL)
                + shade('M224 48 C254 64 268 110 266 170 C266 210 262 232 258 240 L236 244 C250 200 250 110 222 56 Z', HRS)
                + locks([(150, 236, 104, 20, 18, 0.2), (176, 246, 94, 18, 18, -0.2), (204, 248, 90, 18, 18, 0.2), (230, 246, 86, 18, 18, -0.2), (252, 236, 76, 20, 18, 0.2)], HR, HRL),
        'side_behind': pth('M200 380 C180 480 180 560 200 620 C230 640 270 630 290 610 C296 540 296 470 290 400 Z', HR, HRL, 5),
        'side': mass(SIDE_CAP, HR, HRL, 5, 'soft') + locks([(420, 214, 76, 60, 32, 0.15), (440, 214, 64, 46, 26, -0.1), (360, 236, 98, 140, 36, 0.15)], HR, HRL, 4),
    }
    cap_f = ('M146 92 C140 58 166 34 200 32 C234 34 260 58 254 92 Z')
    c['hat'] = {
        'front': pth(cap_f, BL[0], BL[2], 2.4) + shade('M226 38 C248 50 258 70 254 92 L240 92 C242 72 236 54 222 40 Z', BL[1])
                 + pth('M144 86 C170 94 230 94 256 86 L256 98 C230 106 170 106 144 98 Z', '#1e2230', '#0a0c14', 2.2)
                 + pth('M146 96 C170 104 230 104 254 96 C246 110 232 116 200 116 C168 116 154 110 146 96 Z', '#1e2230', '#0a0c14', 2.2)
                 + '    <path d="M200 50 L208 60 L204 74 L196 74 L192 60 Z" fill="#f2c12e" stroke="#7a5a08" stroke-width="1.6"/>\n',
        'back': pth(cap_f, BL[0], BL[2], 2.4) + pth('M144 86 C170 94 230 94 256 86 L256 100 C230 108 170 108 144 100 Z', '#1e2230', '#0a0c14', 2.2),
        'side': pth('M118 240 C108 150 190 56 300 52 C396 50 452 116 460 212 C380 220 220 230 118 240 Z', BL[0], BL[2], 5)
                + pth('M118 222 C220 212 380 200 460 196 L462 236 C380 240 220 250 120 258 Z', '#1e2230', '#0a0c14', 5)
                + pth('M440 214 C490 210 540 216 572 232 C566 246 540 248 500 240 C470 236 450 234 440 236 Z', '#1e2230', '#0a0c14', 4)
                + '    <path d="M400 110 L418 130 L410 156 L392 156 L384 130 Z" fill="#f2c12e" stroke="#7a5a08" stroke-width="3"/>\n',
    }
    def tie(view, B, c):
        if view == 'front':
            y = B['nb'] + 4
            return f'    <path d="M196 {y:.1f} L204 {y:.1f} L207 {y + 46:.1f} L200 {y + 56:.1f} L193 {y + 46:.1f} Z" fill="#f2c12e" stroke="#7a5a08" stroke-width="1.6"/>\n'
        return ''
    c['extras'] = [tie, belt(('#25252d', '#17171d', '#0a0a0e'), y_of=lambda B: B['waist'] + 4)]
    return c

# ---------------------------------------------------------------- Tracey and Flannery (marked for checking)
def tracey():
    HR, HRS, HRL = '#3a3040', '#26202a', '#100c12'
    c = dict(id='tracey', name='Tracey (Orange Islands)', build='boy', face='boy', eyes='boy', mouth='smile', pose='relaxed', tilt=-2,
             eye='#3a3040', eye_d='#141016', brow=HRL, hair_l=HRL,
             top=dict(kind='tee', col=('#4a9a5a', '#367a44', '#163a1e'), sleeves='short', hem='hip', neck='collar', loose=8),
             bottom_kind='shorts', bottom=('#d8b25a', '#b08a3a', '#5a4410'), shorts_len=0.32,
             legwear='socks', legwear_col=('#f4f5f8', '#d3d8e2', '#6a7390'),
             shoes='sneaker', shoe=('#e0302f', '#b2203a', '#6a1020', '#f4f4f4'))
    skin(c, 'fair')
    up = [(168, 66, -120, 40, 26, 0.2), (186, 58, -100, 46, 28, 0.15), (206, 58, -84, 46, 28, -0.15), (226, 62, -66, 42, 26, -0.2),
          (150, 84, -150, 30, 22, 0.2), (250, 84, -30, 30, 22, -0.2)]
    c['hair'] = {
        'front': locks(up, HR, HRL) + pth(FRONT_CAP, HR, HRL) + locks([(170, 98, 100, 16, 16, 0.1), (190, 98, 92, 18, 16, -0.1), (210, 98, 86, 18, 16, 0.1), (230, 98, 80, 16, 16, -0.1)], HR, HRL),
        'back': locks(up, HR, HRL) + pth(BACK_CAP, HR, HRL),
        'side': locks([(300, 84, -100, 80, 44, 0.2), (250, 92, -125, 86, 44, 0.2), (196, 120, -150, 80, 42, 0.2), (350, 92, -78, 64, 40, 0.1), (150, 180, -176, 60, 40, 0.1)], HR, HRL, 4)
                + mass(SIDE_CAP, HR, HRL, 5) + locks([(420, 200, 70, 44, 30, 0.1)], HR, HRL, 4),
    }
    band = ('#d6262e', '#a8183a', '#5a0c18')
    c['hat'] = {
        'front': pth('M142 92 C170 82 230 82 258 92 L258 104 C230 96 170 96 142 104 Z', *band[::2]) ,
        'back': pth('M142 92 C170 82 230 82 258 92 L258 104 C230 96 170 96 142 104 Z', band[0], band[2]) + pth('M196 96 L184 128 L196 124 L200 98 Z M204 96 L214 128 L202 124 L200 98 Z', band[0], band[2]),
        'side': pth('M116 196 C220 170 380 160 456 176 L460 210 C380 196 220 206 118 232 Z', band[0], band[2], 4),
    }
    return c

def flannery():
    HR, HRS, HRL = '#d6342a', '#a81e1c', '#5a0c0a'
    c = dict(id='flannery', name='Flannery (Hoenn)', build='woman', face='adult', eyes='woman', mouth='grin', pose='hip', tilt=-3,
             eye='#c8402a', eye_d='#6a1a10', eye_l='#f08a6a', brow=HRS, hair_l=HRL, fringe_y=90, midriff=True,
             top=dict(kind='tank', col=BLK, sleeves='none', hem='crop', loose=4),
             bottom_kind='jeans', bottom=('#7aa0d0', '#5a7eb0', '#2a4470'),
             shoes='sneaker', shoe=('#25252d', '#17171d', '#0a0a0e', '#f4f4f4'))
    skin(c, 'fair')
    pony = [(196, 40, -100, 70, 34, 0.2), (204, 40, -76, 74, 34, -0.2), (210, 42, -50, 66, 30, -0.3), (190, 42, -126, 60, 30, 0.3),
            (214, 46, -24, 54, 26, -0.3), (184, 46, -150, 50, 26, 0.3)]
    bang = [(166, 92, 104, 30, 20, 0.15), (184, 90, 96, 32, 20, -0.15), (202, 90, 90, 32, 20, 0.15), (220, 90, 84, 30, 20, -0.15), (236, 92, 78, 28, 20, 0.15)]
    c['hair'] = {
        'front': locks(pony, HR, HRL) + '    <path d="M188 36 L212 36 L214 48 L186 48 Z" fill="#f2c12e" stroke="#7a5a08" stroke-width="2"/>\n'
                 + pth(FRONT_CAP, HR, HRL) + locks(bang, HR, HRL) + locks([(148, 104, 108, 50, 16, 0.15), (252, 104, 72, 50, 16, -0.15)], HR, HRL),
        'back': locks(pony, HR, HRL) + '    <path d="M188 36 L212 36 L214 48 L186 48 Z" fill="#f2c12e" stroke="#7a5a08" stroke-width="2"/>\n' + pth(BACK_CAP, HR, HRL),
        'side_back': locks([(280, 70, -110, 180, 70, 0.3), (270, 74, -140, 170, 66, 0.3), (290, 70, -80, 150, 60, -0.1), (264, 80, -170, 130, 56, 0.2)], HR, HRL, 4)
                     + '    <path d="M250 56 L300 46 L308 90 L258 100 Z" fill="#f2c12e" stroke="#7a5a08" stroke-width="4"/>\n',
        'side': mass(SIDE_CAP, HR, HRL, 5, 'soft') + locks([(420, 204, 74, 64, 34, 0.15), (440, 208, 62, 50, 28, -0.1), (360, 236, 98, 110, 34, 0.15)], HR, HRL, 4),
    }
    c['extras'] = [belt(('#d6262e', '#a8183a', '#5a0c18'), buckle='#f2c12e')]
    return c

# ---------------------------------------------------------------- Serena's other views (her front view is serena_front.py)
def serena():
    HR, HRS, HRL, HRH = '#e0b25e', '#c48e40', '#7a5226', '#f6d792'
    HT, HTS, HTB, HTL = '#f29bb8', '#d9739a', '#c93a6c', '#8a2a4e'
    c = dict(id='serena', name='Serena (XYZ)', build='girl', face='kid', eyes='girl', mouth='smile', pose='wave', tilt=-4,
             eye='#3a78d8', eye_d='#1d3a78', eye_l='#8cbcf2', brow='#9a6a34', hair_l=HRL, lash='#2a1a14', mouth_l='#8a3a3a',
             top=dict(kind='tee', col=('#f7c9d6', '#e6a0b8', '#9a4a64'), sleeves='none', hem='hip', loose=6),
             outer=dict(kind='coat', col=('#d6262e', '#a8183a', '#6a1020'), sleeves='none', hem='knee', loose=6, gap=10, lapels=False, flare=26),
             bottom_kind='skirt', bottom=('#f7c9d6', '#e6a0b8', '#9a4a64'), skirt_len=0.55, skirt_flare=1.1,
             legwear='thigh', legwear_col=('#4a4a52', '#35353d', '#202026'),
             shoes='boot', shoe=('#7a4a2a', '#5a3420', '#3a2010', '#4a2c18'))
    skin(c, 'light')
    c['hair'] = {
        'back': pth('M138 96 C126 130 126 170 134 196 C160 206 240 206 266 196 C274 170 274 130 262 96 C258 62 232 42 200 42 C168 42 142 62 138 96 Z', HR, HRL)
                + shade('M222 48 C250 62 266 96 268 140 C270 170 268 188 264 196 L244 200 C254 160 254 100 222 56 Z', HRS)
                + locks([(142, 190, 120, 20, 18, 0.4), (164, 200, 100, 16, 18, -0.2), (200, 204, 90, 16, 18, 0.2), (236, 200, 80, 16, 18, -0.2), (258, 190, 60, 20, 18, -0.4)], HR, HRL),
        'side': mass(SIDE_CAP.replace('C240 412 268 412 290 404', 'C240 440 268 452 296 448'), HR, HRL, 5, 'soft')
                + locks([(150, 300, 168, 70, 46, -0.4), (200, 380, 140, 70, 46, -0.4), (250, 430, 120, 56, 40, -0.3)], HR, HRL, 4)
                + pth('M340 232 C332 300 334 380 344 450 C352 470 366 470 372 452 L376 300 L386 240 Z', HR, HRL, 4)
                + locks([(420, 206, 84, 60, 32, 0.25), (436, 208, 72, 54, 28, 0.2), (448, 212, 60, 40, 22, 0.1)], HR, HRL, 4),
    }
    c['hat'] = {
        'back': pth('M124 98 C150 112 250 112 276 98 C268 88 250 84 200 84 C150 84 132 88 124 98 Z', HTS, HTL, 2.4)
                + pth('M150 96 C146 66 164 40 200 38 C236 40 254 66 250 96 C230 102 170 102 150 96 Z', HT, HTL, 2.4)
                + pth('M151 80 C170 86 230 86 249 80 L248 96 C230 100 170 100 152 96 Z', HTB, HTL, 2.4),
        'side': pth('M60 230 C140 212 380 200 560 214 C540 236 400 240 260 244 C160 246 90 246 60 230 Z', HT, HTL, 4)
                + pth('M140 222 C130 140 200 50 300 46 C392 44 444 112 452 208 C380 214 220 220 140 222 Z', HT, HTL, 5)
                + shade('M140 222 C134 160 170 96 228 68 C196 110 186 166 190 218 Z', HTS)
                + pth('M144 180 C240 170 380 162 450 168 L452 206 C380 212 240 218 142 222 Z', HTB, HTL, 4),
    }
    def bow(view, B, c):
        if view == 'back':
            y = B['waist'] - 8
            return f'    <path d="M{200 - B["ww"] - 8:.1f} {y:.1f} Q200 {y + 5:.1f} {200 + B["ww"] + 8:.1f} {y:.1f}" fill="none" stroke="#6a1020" stroke-width="1.8"/><path d="M182 {y + 6:.1f} L170 {B["knee"] - 30:.1f} M218 {y + 6:.1f} L230 {B["knee"] - 30:.1f}" fill="none" stroke="#6a1020" stroke-width="1.4"/>\n'
        if view != 'side': return ''
        y = B['nb'] + 2
        return f'    <path d="M{205 + 16:.1f} {y:.1f} L{205 + 34:.1f} {y - 10:.1f} L{205 + 34:.1f} {y + 12:.1f} Z M{205 + 20:.1f} {y + 2:.1f} L{205 + 30:.1f} {y + 30:.1f} L{205 + 22:.1f} {y + 28:.1f} Z" fill="#3a78d8" stroke="#1d3a78" stroke-width="2"/>\n'
    c['extras'] = [bow]
    return c

CAST = [gary, misty, brock, may, dawn, jessie, james, butch, cassidy, oak, blaine, joy, jenny, tracey, flannery, serena]
