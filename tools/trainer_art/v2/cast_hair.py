# Each character's hair, built with anime_hair.py (hair anatomy: locks, clumps, flow from the part, shine band, one
# shadow) plus the character's own extras (ponytails, loops, curls, flares, clips, spikes), also made of locks.
import anime_hair as AH
from anime_hair import L, P, mirror_x

def mirror_d(d):
    from cast_body import mirror
    return mirror(d)

def spikes_up(n_scale=1.0, lean=0.0, h=1.0):
    """Spikes standing up from the crown (front/back frame), in clumps, leaning by `lean` degrees."""
    base = [(160, 72, -128, 44, 26, 0.12), (172, 62, -112, 56, 28, 0.08), (186, 56, -100, 66, 28, 0.05), (200, 54, -90, 70, 28, 0.0),
            (214, 56, -80, 66, 28, -0.05), (228, 62, -68, 56, 28, -0.08), (240, 72, -52, 44, 26, -0.12), (150, 90, -150, 32, 22, 0.1), (250, 90, -30, 32, 22, -0.1)]
    return [(x, y, a + lean, Lg * h * n_scale, w, b) for x, y, a, Lg, w, b in base]

def side_spikes(h=1.0, lean=0.0):
    base = [(300, 84, -92, 120, 46, 0.1), (250, 90, -112, 120, 46, 0.1), (200, 112, -132, 110, 44, 0.1), (350, 90, -74, 104, 44, -0.05),
            (400, 120, -56, 80, 40, -0.1), (160, 160, -156, 86, 42, 0.1)]
    return [(x, y, a + lean, Lg * h, w, b) for x, y, a, Lg, w, b in base]

def build(spec, col, extras=None):
    h = {}
    h.update(AH.front(spec, col)); h.update(AH.back(spec, col)); h.update(AH.side(spec, col))
    for k, v in (extras or {}).items():
        if k.endswith('+'): h[k[:-1]] = h.get(k[:-1], '') + v        # drawn after
        elif k.endswith('-'): h[k[:-1]] = v + h.get(k[:-1], '')       # drawn before
        else: h[k] = v
    return h

def apply(c):
    cid = c['id']; HRL = c.get('hair_l')
    cols = {
        'gary': ('#a35a2c', '#7e3f1c', '#4a2410', '#d08c56'), 'brock': ('#6b3f22', '#4e2c16', '#2a160a', '#946040'),
        'tracey': ('#3a3040', '#26202a', '#100c12', '#6a5a74'), 'oak': ('#c9c9cf', '#a2a2aa', '#5a5a62', '#f0f0f4'),
        'misty': ('#f38a2b', '#cc6a1c', '#7a3a0c', '#ffc070'), 'may': ('#8a4b25', '#663418', '#361a08', '#b87a48'),
        'dawn': ('#25306e', '#1a2250', '#0c1230', '#4a5aa8'), 'serena': ('#e0b25e', '#c48e40', '#7a5226', '#f6d792'),
        'jessie': ('#d6336c', '#a81e50', '#5a0c28', '#f07aa0'), 'james': ('#7b86d8', '#5a64b0', '#2a3070', '#aab2f0'),
        'butch': ('#3aa890', '#2a806c', '#104038', '#70d0b8'), 'cassidy': ('#f2d36a', '#d6aa3a', '#7a5a10', '#fff0b0'),
        'joy': ('#f28ab8', '#d6669a', '#7a2a50', '#ffc0dc'), 'jenny': ('#3a9aa8', '#287480', '#0e3a42', '#78d0dc'),
        'flannery': ('#d6342a', '#a81e1c', '#5a0c0a', '#ff7a5a'),
    }
    if cid not in cols: return c
    col = cols[cid]; HR, HRS, HRL, HRH = col
    S = {
        'gary': (dict(part='none', length='short', bangs='spiky', bang_len=0.8, spikes=spikes_up(0.8, 14), side_spikes=side_spikes(0.8, -10)), {}),
        'brock': (dict(part='none', length='short', bangs='spiky', bang_len=0.6, spikes=spikes_up(1.1), side_spikes=side_spikes(1.1)), {}),
        'tracey': (dict(part='none', length='short', bangs='spiky', bang_len=0.7, spikes=spikes_up(0.75), side_spikes=side_spikes(0.7)), {}),
        'oak': (dict(part='l', length='short', bangs='swept', bang_len=0.5, spikes=spikes_up(0.5, -8), side_spikes=side_spikes(0.5, 10)), {}),
        'misty': (dict(part='l', length='ear', bangs='spiky', bang_len=1.0), {
            'front-': L([(238, 70, -38, 46, 22, 0.25), (240, 72, -20, 52, 22, 0.1), (240, 74, -2, 44, 20, -0.2), (236, 68, -56, 38, 18, 0.3)], HR, HRL),
            'front+': '    <path d="M228 62 L246 58 L250 76 L232 80 Z" fill="#d6262e" stroke="#6a1420" stroke-width="2"/>\n',
            'back-': L(mirror_x([(238, 70, -38, 46, 22, 0.25), (240, 72, -20, 52, 22, 0.1), (240, 74, -2, 44, 20, -0.2), (236, 68, -56, 38, 18, 0.3)]), HR, HRL),
            'back+': f'    <path d="{mirror_d("M228 62 L246 58 L250 76 L232 80 Z")}" fill="#d6262e" stroke="#6a1420" stroke-width="2"/>\n',
            'side_back': L([(250, 90, -70, 120, 50, 0.2), (256, 92, -50, 126, 50, 0.1), (258, 96, -30, 110, 46, -0.15)], HRS, HRL, 4)
                         + '    <path d="M232 70 L268 62 L276 104 L240 110 Z" fill="#a81e22" stroke="#6a1420" stroke-width="4"/>\n'}),
        'may': (dict(part='c', length='chin', bangs='swept', bang_len=1.0, flick=0.6), {
            'front+': L([(150, 112, 112, 70, 24, 0.45), (146, 120, 120, 66, 22, 0.5), (156, 108, 104, 60, 20, 0.35)], HR, HRL)
                      + L(mirror_x([(150, 112, 112, 70, 24, 0.45), (146, 120, 120, 66, 22, 0.5), (156, 108, 104, 60, 20, 0.35)]), HR, HRL),
            'side+': L([(150, 300, 150, 90, 50, -0.4), (190, 360, 130, 110, 56, -0.4), (360, 236, 112, 130, 40, 0.4)], HR, HRL, 4)}),
        'dawn': (dict(part='c', length='waist', bangs='straight', bang_len=1.1, side_len=262), {
            'front+': '    <path d="M140 150 L160 148 L161 158 L141 160 Z M260 150 L240 148 L239 158 L259 160 Z" fill="#f2c12e" stroke="#7a5a08" stroke-width="1.8"/>\n',
            'side+': L([(340, 236, 96, 260, 34, 0.08)], HR, HRL, 4) + '    <path d="M336 300 L376 296 L378 320 L338 324 Z" fill="#f2c12e" stroke="#7a5a08" stroke-width="4"/>\n'}),
        'serena': (dict(part='r', length='chin', bangs='swept', bang_len=1.0, flick=1.0), {}),
        'jessie': (dict(part='r', length='long', bangs='swept', bang_len=0.8, sides='none'), {
            'front_behind+': P('M100 300 C90 400 130 470 200 474 C260 476 300 450 300 410 C298 370 262 358 246 380 C234 398 250 422 270 416 C256 440 216 442 196 420 C176 396 190 350 220 330 Z', HR, HRL, 2.2),
            'back+': P('M100 300 C90 400 130 470 200 474 C260 476 300 450 300 410 C298 370 262 358 246 380 C234 398 250 422 270 416 C256 440 216 442 196 420 C176 396 190 350 220 330 Z', HR, HRL, 2.2),
            'side_behind+': P('M140 700 C60 900 160 1080 300 1060 C420 1040 440 940 390 900 C340 860 290 890 300 940 C308 980 360 980 370 950 C370 1010 290 1030 240 1000 C170 950 180 820 260 760 Z', HR, HRL, 5)}),
        'james': (dict(part='c', length='chin', bangs='swept', bang_len=1.15), {}),
        'butch': (dict(part='l', length='short', bangs='swept', bang_len=0.9), {}),
        'cassidy': (dict(part='c', length='ear', bangs='swept', bang_len=1.0), {
            'front_behind': P('M148 112 C116 140 108 190 124 230 C136 262 168 270 178 250 C188 230 168 214 156 226 C148 210 148 170 166 140 Z', HR, HRL, 2.2)
                            + P(mirror_d('M148 112 C116 140 108 190 124 230 C136 262 168 270 178 250 C188 230 168 214 156 226 C148 210 148 170 166 140 Z'), HR, HRL, 2.2),
            'back-': P('M148 112 C116 140 108 190 124 230 C136 262 168 270 178 250 C188 230 168 214 156 226 C148 210 148 170 166 140 Z', HR, HRL, 2.2)
                     + P(mirror_d('M148 112 C116 140 108 190 124 230 C136 262 168 270 178 250 C188 230 168 214 156 226 C148 210 148 170 166 140 Z'), HR, HRL, 2.2),
            'side_back': P('M210 300 C130 340 100 470 150 560 C190 630 270 610 270 560 C270 520 230 510 214 530 C204 550 222 570 240 562 C220 590 180 580 166 540 C150 480 180 400 250 380 Z', HR, HRL, 5)}),
        'joy': (dict(part='c', length='ear', bangs='straight', bang_len=1.0), {
            'front_behind': P('M146 110 C124 116 112 150 122 178 C130 200 156 204 166 186 C174 170 162 154 150 160 C144 150 146 130 156 116 Z', HR, HRL, 2.2)
                            + P(mirror_d('M146 110 C124 116 112 150 122 178 C130 200 156 204 166 186 C174 170 162 154 150 160 C144 150 146 130 156 116 Z'), HR, HRL, 2.2),
            'back-': P('M146 110 C124 116 112 150 122 178 C130 200 156 204 166 186 C174 170 162 154 150 160 C144 150 146 130 156 116 Z', HR, HRL, 2.2)
                     + P(mirror_d('M146 110 C124 116 112 150 122 178 C130 200 156 204 166 186 C174 170 162 154 150 160 C144 150 146 130 156 116 Z'), HR, HRL, 2.2),
            'side_back': P('M230 330 C170 330 150 400 176 450 C200 496 270 480 270 440 C270 410 240 400 226 416 C216 430 230 446 246 440 C236 460 200 458 196 430 C190 390 220 360 270 360 Z', HR, HRL, 5)}),
        'jenny': (dict(part='l', length='shoulder', bangs='swept', bang_len=1.0, side_len=232), {}),
        'flannery': (dict(part='c', length='ear', bangs='spiky', bang_len=1.0), {
            'front-': L([(196, 40, -100, 70, 34, 0.2), (204, 40, -76, 74, 34, -0.2), (210, 42, -50, 66, 30, -0.3), (190, 42, -126, 60, 30, 0.3), (214, 46, -24, 54, 26, -0.3), (184, 46, -150, 50, 26, 0.3)], HR, HRL),
            'front+': '    <path d="M188 36 L212 36 L214 48 L186 48 Z" fill="#f2c12e" stroke="#7a5a08" stroke-width="2"/>\n',
            'back-': L([(196, 40, -100, 70, 34, 0.2), (204, 40, -76, 74, 34, -0.2), (210, 42, -50, 66, 30, -0.3), (190, 42, -126, 60, 30, 0.3)], HR, HRL),
            'side_back': L([(280, 70, -110, 180, 70, 0.3), (270, 74, -140, 170, 66, 0.3), (290, 70, -80, 150, 60, -0.1), (264, 80, -170, 130, 56, 0.2)], HR, HRL, 4)
                         + '    <path d="M250 56 L300 46 L308 90 L258 100 Z" fill="#f2c12e" stroke="#7a5a08" stroke-width="4"/>\n'}),
    }
    spec, extras = S[cid]
    c['hair'] = build(spec, col, extras)
    return c
