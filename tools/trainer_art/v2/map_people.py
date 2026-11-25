# The map's people in the new style (release 37b; the owner, 25 Nov 2026: "Apply the updated looks on characters and
# npc without changing their sizes"). Every look the map uses (static/wild.js LOOKS, read into map_looks.json) becomes
# a character for the cast generator: the named characters use their own designs (cast_more.py, cast_hair.py, Ash and
# Serena built here to match their reference art); everyone else is converted from their look (build, skin, hair and
# hat, clothes, gloves, boots, scarf, apron, tie, belt, the R) into the same style.
import json, pathlib, re
import cast_more, cast_hair
from anime_hair import L as LK, P, mirror_x
from cast_body import mirror
V2 = pathlib.Path(__file__).parent
LOOKS = json.loads((V2 / 'map_looks.json').read_text(encoding='utf-8'))

# ---------------------------------------------------------------- colour helpers
def rgb(h):
    h = h.lstrip('#'); h = ''.join(c * 2 for c in h) if len(h) == 3 else h
    return [int(h[i:i + 2], 16) for i in (0, 2, 4)]
def hx(c): return '#' + ''.join(f'{max(0, min(255, int(round(v)))):02x}' for v in c)
def dark(h, t): return hx([v * (1 - t) for v in rgb(h)])
def light(h, t): return hx([v + (255 - v) * t for v in rgb(h)])
def col3(h): return (h, dark(h, 0.22), dark(h, 0.62))
def hair4(h): return (h, dark(h, 0.25), dark(h, 0.6), light(h, 0.35))
def skin4(h): return (h, dark(h, 0.12), dark(h, 0.5), dark(h, 0.2))

# ---------------------------------------------------------------- generic hats (front/back head frame, side profile frame)
def hat_for(kind, a, b=None):
    A, AS, AL = col3(a); B_ = b or dark(a, 0.15)
    dome_f = 'M144 100 C138 58 168 32 200 30 C232 32 262 58 256 100 Z'
    dome_s = 'M118 236 C110 150 190 62 300 58 C394 56 448 118 458 206 C380 214 220 224 118 236 Z'
    shade_f = 'M228 40 C248 54 258 76 256 100 L240 100 C242 80 238 58 224 38 Z'
    out = {}
    if kind == 'cap':
        out['front'] = P(dome_f, A, AL, 2.4) + P(shade_f, AS) + P('M132 102 C160 86 240 86 268 102 C272 112 262 118 252 116 C228 106 172 106 148 116 C138 118 128 112 132 102 Z', B_, AL, 2.2)
        out['back'] = P('M144 104 C138 62 168 34 200 32 C232 34 262 62 256 104 Z', A, AL, 2.4) + P('M178 104 C178 90 188 82 200 82 C212 82 222 90 222 104 Z', dark(a, 0.4), AL, 2)
        out['side'] = P(dome_s, A, AL, 5) + P('M118 236 C112 170 150 104 216 76 C180 114 166 168 170 230 Z', AS) + P('M440 200 C490 196 540 202 576 216 C580 226 572 234 560 230 C520 220 480 216 440 216 Z', B_, AL, 4)
    elif kind in ('bucket', 'straw'):
        w = 86 if kind == 'straw' else 76
        brim_f = f'M{200 - w} 106 C{200 - w + 30} 92 {200 + w - 30} 92 {200 + w} 106 C{200 + w + 4} 118 {200 + w - 24} 126 200 126 C{200 - w + 24} 126 {200 - w - 4} 118 {200 - w} 106 Z'
        out['front'] = P('M148 102 C144 62 170 38 200 36 C230 38 256 62 252 102 Z', A, AL, 2.4) + P(shade_f, AS) + P(brim_f, B_, AL, 2.4) + P('M150 94 C176 100 224 100 250 94 L250 102 C224 108 176 108 150 102 Z', b or dark(a, 0.35))
        out['back'] = out['front']
        out['side'] = P(dome_s.replace('M118 236', 'M130 236'), A, AL, 5) + P(f'M{40 if kind == "straw" else 60} 250 C150 222 400 200 {560 if kind == "straw" else 530} 222 C520 246 380 246 260 250 C170 254 100 264 {40 if kind == "straw" else 60} 250 Z', B_, AL, 4)
    elif kind == 'beanie':
        out['front'] = P('M138 106 C132 60 162 30 200 30 C238 30 268 60 262 106 Z', A, AL, 2.4) + P(shade_f, AS) + P('M136 94 C170 102 230 102 264 94 L266 112 C232 120 168 120 134 112 Z', b or A, AL, 2.4)
        out['back'] = out['front']
        out['side'] = P('M116 246 C100 150 180 44 300 40 C404 38 458 112 462 222 C380 232 220 240 116 246 Z', A, AL, 5) + P('M112 216 C220 206 380 196 462 192 L466 236 C380 240 220 250 114 260 Z', b or A, AL, 5)
    elif kind == 'bandana':
        out['front'] = P('M140 104 C136 66 164 40 200 40 C236 40 264 66 260 104 C240 96 222 92 200 92 C178 92 160 96 140 104 Z', A, AL, 2.4) + P(shade_f, AS)
        out['back'] = P('M140 106 C136 66 164 40 200 40 C236 40 264 66 260 106 C240 112 160 112 140 106 Z', A, AL, 2.4) + P('M194 108 L184 150 L196 146 L200 108 Z M206 108 L216 150 L204 146 L200 108 Z', A, AL, 2.2)
        out['side'] = P('M120 238 C108 150 190 60 300 56 C396 54 450 118 460 214 C380 222 220 232 120 238 Z', A, AL, 5) + P('M120 232 L84 300 L110 300 L126 250 Z', A, AL, 4)
    elif kind == 'headband':
        out['front'] = P('M142 92 C170 82 230 82 258 92 L258 104 C230 96 170 96 142 104 Z', A, AL, 2.2)
        out['back'] = out['front']
        out['side'] = P('M116 196 C220 170 380 160 456 176 L460 210 C380 196 220 206 118 232 Z', A, AL, 4)
    return out

def winter_bits(Lk):
    """Earmuffs, goggles on the forehead, a beanie's pompom, a trapper's flaps (front/back/side)."""
    f = b = s = ''
    if Lk.get('pom') and Lk.get('beanie'):
        p = Lk['pom']; f += P('M188 30 C186 16 214 16 212 30 C214 40 186 40 188 30 Z', p, dark(p, 0.5), 2); b = f
        s += P('M280 50 C276 20 330 20 326 50 C330 70 276 70 280 50 Z', p, dark(p, 0.5), 4)
    if Lk.get('muffs'):
        m = Lk['muffs']; f += P('M132 128 C128 116 150 114 152 128 C154 144 134 146 132 128 Z', m, dark(m, 0.5), 2) + P(mirror('M132 128 C128 116 150 114 152 128 C154 144 134 146 132 128 Z'), m, dark(m, 0.5), 2); b = f
        s += P('M276 290 C270 260 330 256 332 296 C334 336 280 340 276 290 Z', m, dark(m, 0.5), 4)
    if Lk.get('goggles'):
        f += P('M146 86 L254 86 L254 96 L146 96 Z', '#2a2a33', '#101014', 2) + P('M160 80 C160 72 190 72 190 80 L190 100 C190 106 160 106 160 100 Z', '#7fd6ff', '#101014', 2) + P(mirror('M160 80 C160 72 190 72 190 80 L190 100 C190 106 160 106 160 100 Z'), '#7fd6ff', '#101014', 2)
        b += P('M146 86 L254 86 L254 96 L146 96 Z', '#2a2a33', '#101014', 2)
        s += P('M150 190 L456 170 L458 196 L152 216 Z', '#2a2a33', '#101014', 4) + P('M400 150 C400 130 456 130 456 150 L456 196 C456 210 400 210 400 196 Z', '#7fd6ff', '#101014', 4)
    if Lk.get('trapper'):
        t = Lk['trapper']; f += P('M136 100 L156 100 L156 150 C150 160 140 160 136 150 Z', t, dark(t, 0.5), 2) + P(mirror('M136 100 L156 100 L156 150 C150 160 140 160 136 150 Z'), t, dark(t, 0.5), 2); b = f
        s += P('M260 220 L340 226 L338 340 C320 360 280 360 262 340 Z', t, dark(t, 0.5), 4)
    return f, b, s

# ---------------------------------------------------------------- extras for converted looks
def ex_scarf(colr):
    def f(view, B, c):
        y = B['nb'] - 4; R, RS, RL = col3(colr)
        if view == 'side':
            return P(f'M{205 - 16:.1f} {y - 14:.1f} L{205 + 26:.1f} {y - 10:.1f} L{205 + 28:.1f} {y + 6:.1f} L{205 - 18:.1f} {y + 2:.1f} Z', R, RL, 2)
        o = P(f'M{200 - B["nw"] - 10:.1f} {y - 6:.1f} Q200 {y + 10:.1f} {200 + B["nw"] + 10:.1f} {y - 6:.1f} L{200 + B["nw"] + 12:.1f} {y + 8:.1f} Q200 {y + 22:.1f} {200 - B["nw"] - 12:.1f} {y + 8:.1f} Z', R, RL, 2)
        if view == 'front': o += P(f'M{190:.1f} {y + 10:.1f} L{182:.1f} {y + 56:.1f} L{198:.1f} {y + 58:.1f} L{202:.1f} {y + 12:.1f} Z', RS, RL, 2)
        return o
    return f
def ex_apron(colr):
    def f(view, B, c):
        if view != 'front': return ''
        top_y = B['sh'] + 0.25 * B['H']; hem = B['hip'] + 0.3 * B['H']
        return P(f'M{200 - B["ww"] * 0.75:.1f} {top_y:.1f} L{200 + B["ww"] * 0.75:.1f} {top_y:.1f} L{200 + B["ww"] * 0.8:.1f} {B["waist"]:.1f} L{200 + B["hw"]:.1f} {hem:.1f} L{200 - B["hw"]:.1f} {hem:.1f} L{200 - B["ww"] * 0.8:.1f} {B["waist"]:.1f} Z', colr, dark(colr, 0.55), 2)
    return f
def ex_tie(colr):
    def f(view, B, c):
        if view != 'front': return ''
        y = B['nb'] + 4
        return P(f'M196 {y:.1f} L204 {y:.1f} L207 {y + 46:.1f} L200 {y + 56:.1f} L193 {y + 46:.1f} Z', colr, dark(colr, 0.55), 1.6)
    return f
def ex_fur(colr):
    def f(view, B, c):
        y = B['nb'] - 4
        if view == 'side':
            return P(f'M{205 - 22:.1f} {y - 10:.1f} C{205:.1f} {y - 20:.1f} {205 + 30:.1f} {y - 14:.1f} {205 + 34:.1f} {y + 2:.1f} C{205 + 10:.1f} {y + 10:.1f} {205 - 14:.1f} {y + 8:.1f} {205 - 22:.1f} {y - 10:.1f} Z', colr, dark(colr, 0.45), 2)
        return P(f'M{200 - B["nw"] - 16:.1f} {y - 6:.1f} C{200 - 10:.1f} {y + 8:.1f} {200 + 10:.1f} {y + 8:.1f} {200 + B["nw"] + 16:.1f} {y - 6:.1f} L{200 + B["nw"] + 18:.1f} {y + 10:.1f} C{200 + 10:.1f} {y + 26:.1f} {200 - 10:.1f} {y + 26:.1f} {200 - B["nw"] - 18:.1f} {y + 10:.1f} Z', colr, dark(colr, 0.45), 2)
    return f

# ---------------------------------------------------------------- converting a look
KIDS = {'villager1', 'villager2', 'bugcatcher', 'snowkid', 'aiko', 'kai'}
OLD = {'elder', 'woodsman'}
def convert(key, Lk):
    fem = bool(Lk.get('f')) or bool(Lk.get('skirt')) or Lk.get('style') in ('long', 'pony') and key not in ('marina',) and False
    fem = bool(Lk.get('f')) or bool(Lk.get('skirt')) or key in ('hana', 'marina', 'aiko', 'vendor3', 'shopper1', 'trainerf', 'skierf', 'skater', 'caroler', 'sigrun', 'vesna', 'poacher2', 'wraith', 'wraith2', 'hexmaniac', 'jogger', 'miko', 'villager2', 'gruntf')
    build = ('girl' if fem else 'boy') if key in KIDS else 'old_m' if key in OLD else ('woman' if fem else 'man')
    c = dict(id=f'map_{key}', name=Lk.get('name', key), build=build, pose='relaxed', tilt=0,
             face='kid' if build in ('boy', 'girl') else 'adult',
             eyes='squint' if Lk.get('eyes') == 'line' else ('girl' if build == 'girl' else 'boy' if build == 'boy' else 'woman' if fem else 'old' if build == 'old_m' else 'man'),
             mouth='smile', eye=Lk.get('eye', '#4a3424'), eye_d='#1a1410', brow=dark(Lk.get('hair') if Lk.get('hair', 'none') != 'none' else '#888888', 0.3), blush=build in ('boy', 'girl') or fem)
    c['skin'], c['skin_s'], c['skin_l'], c['skin_d'] = skin4(Lk.get('skin', '#f0c49a'))
    top = Lk.get('top', '#888888'); top2 = Lk.get('top2', dark(top, 0.25))
    sleeves = 'none' if Lk.get('sleeve') == 'none' else 'long' if (Lk.get('parka') or Lk.get('coat')) else Lk.get('sleeve', 'short') if Lk.get('sleeve') in ('short', 'none') else 'short'
    c['top'] = dict(kind='tee', col=col3(top), sleeves=sleeves if not (Lk.get('coat') or Lk.get('parka')) else 'none', hem='crop' if Lk.get('crop') else 'hip', neck='collar' if Lk.get('collar') or Lk.get('tie') else 'crew', loose=6)
    if Lk.get('parka'):
        c['outer'] = dict(kind='coat', col=col3(top), sleeves='long', hem='hip', loose=18, gap=6, lapels=False)
        c['top']['col'] = col3(top2)
    elif Lk.get('coat'):
        cc = Lk.get('coatCol') or top
        c['outer'] = dict(kind='coat', col=col3(cc), sleeves='long', hem='knee', loose=16, gap=12, lapels=True)
        if not Lk.get('coatCol'): c['top']['col'] = col3(top2)
    elif Lk.get('vest'):
        vc = Lk['vest'] if isinstance(Lk['vest'], str) else top2
        c['outer'] = dict(kind='vest', col=col3(vc), sleeves='none', hem='hip', loose=14, gap=14, lapels=False)
    legs = Lk.get('legs', '#3a3f55')
    if Lk.get('skirt'):
        c.update(bottom_kind='skirt', bottom=col3(Lk.get('skirtCol') or legs), skirt_len=0.45, skirt_flare=1.25)
    elif Lk.get('shorts'):
        c.update(bottom_kind='shorts', bottom=col3(legs), shorts_len=0.28)
    else:
        c.update(bottom_kind='trousers', bottom=col3(legs))
    if Lk.get('socks'): c.update(legwear='knee', legwear_col=col3(Lk['socks']))
    if Lk.get('boots'):
        bc = Lk['boots']; c.update(shoes='boot_tall', boot_top=0.3 if Lk.get('bootsHigh') else 0.62, shoe=(bc, dark(bc, 0.2), dark(bc, 0.6), dark(bc, 0.5)))
    else:
        sc = Lk.get('shoes', '#2a2a2a'); c.update(shoes='shoe', shoe=(sc, dark(sc, 0.2), dark(sc, 0.6), dark(sc, 0.5)))
    g = Lk.get('gloves') or Lk.get('mitt')
    if g: c.update(gloves=col3(g), gl_line=dark(g, 0.6), long_gloves=bool(Lk.get('gloveLong')))
    ex = []
    if Lk.get('scarf'): ex.append(ex_scarf(Lk['scarf']))
    if Lk.get('fur'): ex.append(ex_fur(Lk['fur']))
    if Lk.get('apron'): ex.append(ex_apron(Lk['apron']))
    if Lk.get('tie'): ex.append(ex_tie(Lk['tie']))
    if Lk.get('mark') == 'R': ex.append(cast_more.logo_R)
    if Lk.get('belt'): ex.append(cast_more.belt(col3(Lk['belt'] if isinstance(Lk['belt'], str) else '#3a2a1e')))
    c['extras'] = ex
    # hair and hat
    hair = Lk.get('hair', '#3a2a20'); st = Lk.get('style', 'short')
    hat_kind = {'cap': 'cap', 'grunt': 'cap', 'bucket': 'bucket', 'straw': 'straw', 'bandana': 'bandana'}.get(st)
    if Lk.get('beanie'): hat_kind = 'beanie'
    if hair == 'none' or st == 'bald':
        c['skull'] = 'M146 110 C144 66 168 44 200 44 C232 44 256 66 254 110 Z'
        c['hair'] = {'front': '', 'back': '', 'side': ''}; c['fringe_shadow'] = False
    else:
        length = {'long': 'shoulder' if build in ('girl', 'boy') else 'long', 'pony': 'ear'}.get(st, 'short')
        spec = dict(part='l' if st != 'long' else 'c', length=length, bangs='swept' if st != 'long' else 'straight', bang_len=0.9)
        if st == 'spiky': spec.update(part='none', bangs='spiky', spikes=cast_hair.spikes_up(0.8), side_spikes=cast_hair.side_spikes(0.8))
        extras = {}
        H4 = hair4(hair)
        if st == 'pony':
            pl = [(200, 120, 92, 90, 30, 0.2), (192, 120, 98, 84, 26, -0.2), (208, 120, 86, 80, 26, 0.25)]
            extras['back+'] = LK(pl, H4[0], H4[2]) + P('M190 112 L210 112 L212 124 L188 124 Z', top2, dark(top2, 0.5), 2)
            extras['side_back'] = LK([(150, 260, 112, 240, 54, 0.25), (160, 256, 100, 220, 48, -0.2)], H4[0], H4[2], 4)
        c['hair'] = cast_hair.build(spec, H4, extras)
    hat = {}
    if hat_kind: hat = hat_for(hat_kind, Lk.get('hat') or Lk.get('beanie') or '#3a6fd1', Lk.get('hat2') if hat_kind != 'beanie' else None)
    if Lk.get('headband'): hat = hat_for('headband', Lk['headband'])
    wf, wb, ws = winter_bits(Lk)
    if wf or ws:
        hat = {k: hat.get(k, '') + v for k, v in (('front', wf), ('back', wb), ('side', ws))}
    if hat: c['hat'] = hat
    return c

# ---------------------------------------------------------------- the named characters
def ash():
    HR = ('#2a3044', '#1b1f2e', '#12141e', '#4b5a7e')
    c = dict(id='ash', name='Ash', build='boy', face='boy', eyes='boy', mouth='grin', pose='relaxed', tilt=0,
             eye='#6b3f22', eye_d='#2d170a', eye_l='#a8703f', brow='#2a3044', hair_l=HR[2],
             top=dict(kind='tee', col=('#26262e', '#18181e', '#0a0a0e'), sleeves='none', hem='hip', loose=4),
             outer=dict(kind='coat', col=('#2f6ad0', '#2447a8', '#142a66'), sleeves='short', hem='hip', loose=12, gap=8, lapels=False),
             bottom_kind='jeans', bottom=('#5a77a2', '#3f5284', '#26355a'),
             shoes='sneaker', shoe=('#e0353a', '#b2234a', '#6a1420', '#eef0f4'),
             gloves=('#2c2d36', '#15151b', '#15151b'), gl_line='#15151b', long_gloves=False, face_extra=
             '    <path d="M159 152 L164 151 L160 155 L165 154 M241 152 L236 151 L240 155 L235 154" fill="none" stroke="#d29a7e" stroke-width="1.3"/>\n')
    c['skin'], c['skin_s'], c['skin_l'], c['skin_d'] = '#f5c9a2', '#e3a07f', '#8a4f3c', '#cf8d6e'
    spec = dict(part='none', length='short', bangs='spiky', bang_len=1.1, side_spikes=[(130, 240, 196, 70, 40, -0.2), (126, 290, 182, 74, 40, -0.25), (140, 340, 166, 66, 38, -0.3)])
    c['hair'] = cast_hair.build(spec, HR, {'front-': LK([(146, 104, 200, 26, 16, 0.3), (144, 120, 186, 26, 15, -0.3), (146, 136, 172, 24, 14, 0.3)], HR[0], HR[2])
                                                 + LK(mirror_x([(146, 104, 200, 26, 16, 0.3), (144, 120, 186, 26, 15, -0.3), (146, 136, 172, 24, 14, 0.3)]), HR[0], HR[2])})
    cap_f = ('  <g transform="translate(200 102) scale(.86 .8) translate(-200 -102)" stroke="#6a1420" stroke-width="2.6" stroke-linejoin="round">\n'
             '    <path d="M144 100 C138 58 168 32 200 30 C232 32 262 58 256 100 Z" fill="#e2383a"/>\n'
             '    <path d="M228 40 C248 52 258 74 256 100 L240 100 C242 76 238 56 224 38 Z" fill="#b2234a" stroke="none"/>\n'
             '    <path d="M174 88 C174 62 186 48 200 48 C214 48 226 62 226 88 L214 88 C214 70 208 60 200 60 C192 60 186 70 186 88 Z" fill="#f3f3f6" stroke="#6a7390" stroke-width="2"/>\n'
             '    <path d="M188 88 C188 74 193 66 200 66 C207 66 212 74 212 88 Z" fill="#e2383a" stroke-width="2"/>\n'
             '    <path d="M132 102 C160 86 240 86 268 102 C272 112 262 118 252 116 C228 106 172 106 148 116 C138 118 128 112 132 102 Z" fill="#dfe3ea" stroke="#6a7390"/>\n'
             '    <path d="M148 116 C172 106 228 106 252 116 C248 120 242 122 236 120 C216 114 184 114 164 120 C158 122 152 120 148 116 Z" fill="#b9c0ce" stroke="#6a7390" stroke-width="1.6"/>\n  </g>\n')
    cap_b = ('  <g transform="translate(200 102) scale(.86 .8) translate(-200 -102)" stroke="#6a1420" stroke-width="2.6" stroke-linejoin="round">\n'
             '    <path d="M144 104 C138 62 168 34 200 32 C232 34 262 62 256 104 Z" fill="#e2383a"/>\n'
             '    <path d="M178 104 C178 90 188 82 200 82 C212 82 222 90 222 104 Z" fill="#2a3044" stroke="#12141e" stroke-width="2"/>\n'
             '    <path d="M176 98 L224 98 L224 106 L176 106 Z" fill="#a3181e" stroke-width="1.6"/>\n  </g>\n')
    import profile_ash as PA
    full = PA.head(k=1.9, neck=False, uid='mapash')
    side_cap = full[full.index('  <!-- the cap:'):]          # the approved profile's cap, exactly as drawn
    c['hat'] = {'front': cap_f, 'back': cap_b, 'side': side_cap}
    return c

def serena():
    c = cast_hair.apply(cast_more.serena())
    src = (V2 / 'serena_front.py').read_text(encoding='utf-8')
    HT, HTS, HTB, HTL = '#f29bb8', '#d9739a', '#c93a6c', '#8a2a4e'
    crown = 'M150 96 C146 66 164 40 200 38 C236 40 254 66 250 96 Z'
    c['hat']['front'] = (f'  <g transform="translate(0 -20) translate(200 96) scale(1.12 1.05) translate(-200 -96)" stroke="{HTL}" stroke-width="2.6" stroke-linejoin="round">\n'
                         f'    <path d="M124 96 C150 86 250 86 276 96 C252 102 232 104 200 104 C168 104 148 102 124 96 Z" fill="{HTS}"/>\n'
                         f'    <path d="{crown}" fill="{HT}"/>\n'
                         f'    <path d="M151 80 C170 86 230 86 249 80 L248 96 C230 100 170 100 152 96 Z" fill="{HTB}"/>\n'
                         f'    <path d="M124 96 C122 104 140 110 200 110 C260 110 278 104 276 96 C252 102 232 104 200 104 C168 104 148 102 124 96 Z" fill="{HT}"/>\n  </g>\n')
    return c

NAMED = {'ash': ash, 'serena': serena}
for mk in cast_more.CAST:
    cid = mk.__name__
    if cid not in NAMED: NAMED[cid] = (lambda mk=mk: cast_hair.apply(mk()))

def character(key):
    if key in NAMED: return NAMED[key]()
    return convert(key, LOOKS[key])

def all_keys():
    return list(LOOKS.keys())
