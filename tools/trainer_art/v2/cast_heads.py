# The cast generator, part 3: heads. Front and back heads are drawn in the kid head frame (crown 52, chin 182,
# face x 148-252) and scaled to the build's head size; side heads use the approved profile frame (profile_ash.py),
# placed exactly as Ash's side view does, then scaled. Each character brings its own hair and hat (cast_chars.py)
# in these frames: hair['front_behind'|'front'|'back'|'side_behind'|'side'] and hat['front'|'side'|'back'].
import re
from profile_ash import FACE as KID_PROFILE, NECK as PROFILE_NECK, EYE as PROFILE_EYE
from cast_body import mirror

def tf_front(B):
    s = B['s']
    return f'translate(200 52) scale({s:.4f}) translate(-200 -52)'

# ---------------------------------------------------------------- front faces
FACES = {
    'kid': 'M148 100 C147 120 148 134 152 147 L173 171 Q187 181 200 184 Q213 181 227 171 L248 147 C252 134 253 120 252 100 Z',
    'boy': 'M148 102 C147 120 148 134 151 146 L172 172 Q186 182 200 186 Q214 182 228 172 L249 146 C252 134 253 120 252 102 Z',
    'square': 'M148 98 C147 120 148 136 152 150 L166 172 Q182 184 200 186 Q218 184 234 172 L248 150 C252 136 253 120 252 98 Z',
    'adult': 'M150 92 C148 118 149 138 153 152 L175 180 Q189 190 200 192 Q211 190 225 180 L247 152 C251 138 252 118 250 92 Z',
}
EARS = ('M150 128 C140 124 136 138 139 148 C141 155 147 158 151 154 Z', 'M250 128 C260 124 264 138 261 148 C259 155 253 158 249 154 Z')

def eye_pair(style, c):
    """Front eyes by style. Kid eyes are big (Ash/Serena); adults' smaller and narrower; Brock's closed lines."""
    ec = c['eye']; ed = c.get('eye_d', '#1a1a2a'); el = c.get('eye_l', ec)
    lash = c.get('lash', '#22161a')
    out = ''
    if style == 'squint':
        return (f'    <path d="M160 132 Q174 126 188 131 M212 131 Q226 126 240 132" fill="none" stroke="{lash}" stroke-width="3.2" stroke-linecap="round"/>\n'
                f'    <path d="M162 136 Q174 133 186 136 M214 136 Q226 133 238 136" fill="none" stroke="{c["skin_l"]}" stroke-width="1.2"/>\n')
    if style == 'shades':
        return (f'    <path d="M152 120 L196 120 L194 140 C190 150 168 152 160 146 C154 140 152 130 152 120 Z M248 120 L204 120 L206 140 C210 150 232 152 240 146 C246 140 248 130 248 120 Z" fill="#1d1f26" stroke="#0c0d10" stroke-width="2"/>\n'
                f'    <path d="M196 124 Q200 120 204 124" fill="none" stroke="#0c0d10" stroke-width="2.4"/>\n'
                f'    <path d="M160 124 L176 124 M212 124 L228 124" stroke="#5a6070" stroke-width="2" stroke-linecap="round"/>\n')
    geo = {'boy': ('M161 122 C165 114 178 112 187 116 C189 126 189 138 186 146 C180 151 170 151 165 147 C161 140 160 130 161 122 Z', 176, 133, 9, 14),
           'girl': ('M159 124 C163 112 177 107 188 112 C191 123 191 138 187 148 C181 154 169 154 164 149 C159 141 157 132 159 124 Z', 175, 134, 10.5, 16),
           'woman': ('M158 128 C164 118 180 116 190 122 C190 132 188 140 184 144 C176 147 166 146 161 141 C158 137 157 132 158 128 Z', 175, 132, 8, 11),
           'man': ('M158 130 C166 122 180 121 190 126 C190 133 187 138 182 140 C174 142 165 141 161 138 C158 136 157 133 158 130 Z', 176, 132, 6.5, 8),
           'old': ('M160 132 C168 126 180 126 188 130 C187 135 184 138 179 139 C172 140 165 139 162 137 C160 135 159 134 160 132 Z', 176, 133, 5, 5.5)}
    d, cx, cy, rx, ry = geo.get(style, geo['boy'])
    for side, dd, x in ((0, d, cx), (1, mirror(d), 400 - cx)):
        cid = f'fe{side}{c["id"]}{style}'
        s = -1 if side else 1
        out += f'    <clipPath id="{cid}"><path d="{dd}"/></clipPath><path d="{dd}" fill="#fbfbff"/>\n'
        out += (f'    <g clip-path="url(#{cid})"><rect x="{x - 20}" y="{cy - ry - 8}" width="40" height="8" fill="#dbe2f2"/>'
                f'<ellipse cx="{x}" cy="{cy}" rx="{rx}" ry="{ry}" fill="{ec}"/><ellipse cx="{x}" cy="{cy - ry * 0.5}" rx="{rx * 1.1}" ry="{ry * 0.55}" fill="{ed}" opacity=".75"/>'
                f'<ellipse cx="{x}" cy="{cy + ry * 0.5}" rx="{rx * 0.75}" ry="{ry * 0.4}" fill="{el}" opacity=".7"/>'
                f'<ellipse cx="{x}" cy="{cy}" rx="{rx * 0.48}" ry="{ry * 0.52}" fill="#120c10"/>'
                f'<ellipse cx="{x - rx * 0.38 * s}" cy="{cy - ry * 0.45}" rx="{max(2, rx * 0.34)}" ry="{max(2.4, ry * 0.3)}" fill="#fbfbff"/></g>\n')
    # upper lash lines (thick), the outer flick for girls/women; lower lid line
    lashes = {'boy': 'M157 122 C162 110 178 107 190 114 L189 118 C178 112 166 114 161 125 Z M157 122 L152 127 L159 125 Z',
              'girl': 'M154 124 C159 108 178 103 193 110 L192 115 C179 109 166 111 160 127 Z M156 121 L146 116 L157 126 Z M158 114 L150 107 L161 118 Z',
              'woman': 'M154 128 C162 114 182 112 194 120 L192 124 C180 118 166 120 159 131 Z M155 126 L145 121 L156 131 Z M157 120 L149 113 L160 124 Z',
              'man': 'M155 131 C164 120 182 119 193 125 L191 128 C180 124 166 125 159 133 Z',
              'old': 'M157 132 C166 125 182 124 191 129 L189 132 C180 129 167 130 160 135 Z'}[style if style in geo else 'boy']
    out += f'    <path d="{lashes} {mirror(lashes)}" fill="{lash}"/>\n'
    low = {'boy': 'M166 148 Q174 151 184 147', 'girl': 'M165 150 Q175 154 185 149', 'woman': 'M163 143 Q173 147 183 143',
           'man': 'M163 140 Q173 143 183 140', 'old': 'M164 139 Q173 141 182 139'}[style if style in geo else 'boy']
    out += f'    <path d="{low} {mirror(low)}" fill="none" stroke="{c["skin_l"]}" stroke-width="1.3" stroke-linecap="round"/>\n'
    return out

def brows(style, col):
    d = {'boy': 'M160 106 Q174 99 190 104 L189 108 Q174 104 161 110 Z',
         'girl': 'M164 104 Q176 98 189 102 L188 104.5 Q176 101 165 106.5 Z',
         'woman': 'M160 112 Q174 104 190 109 L189 111.5 Q174 107 161 114.5 Z',
         'man': 'M158 116 Q172 110 191 114 L190 118 Q172 114 159 120 Z',
         'old': 'M156 118 Q170 108 192 116 L190 121 Q172 115 158 124 Z',
         'squint': 'M158 116 Q172 108 191 114 L190 119 Q172 113 159 121 Z',
         'shades': 'M154 112 Q172 106 194 111 L193 115 Q172 111 155 116 Z'}.get(style, 'M160 106 Q174 99 190 104 L189 108 Q174 104 161 110 Z')
    return f'    <path d="{d} {mirror(d)}" fill="{col}" stroke="none"/>\n'

def mouth(kind, c):
    ml = c.get('mouth_l', '#7a3030')
    if kind == 'grin':
        return f'    <path d="M184 160 L216 160 C214 171 208 177 200 177 C192 177 186 171 184 160 Z" fill="#7a2a2c" stroke="{ml}" stroke-width="2"/><path d="M190 172 Q200 178 210 172 Q200 166 190 172 Z" fill="#e98a86"/>\n'
    if kind == 'open':
        return f'    <path d="M190 163 L210 163 C209 171 205 175 200 175 C195 175 191 171 190 163 Z" fill="#7a2a2c" stroke="{ml}" stroke-width="1.8"/><path d="M194 171 Q200 175 206 171 Q200 168 194 171 Z" fill="#e98a86"/>\n'
    if kind == 'smirk':
        return f'    <path d="M190 167 Q200 168 210 162" fill="none" stroke="{ml}" stroke-width="2.2" stroke-linecap="round"/>\n'
    if kind == 'mustache':
        return f'    <path d="M200 160 C190 156 176 160 168 172 C178 168 190 168 200 166 C210 168 222 168 232 172 C224 160 210 156 200 160 Z" fill="{c["brow"]}" stroke="{c.get("hair_l", "#555")}" stroke-width="1.6"/><path d="M193 174 Q200 176 207 174" fill="none" stroke="{ml}" stroke-width="2"/>\n'
    return f'    <path d="M191 165 Q200 172 209 165" fill="none" stroke="{ml}" stroke-width="2" stroke-linecap="round"/>\n'

def front(c, B):
    """{'behind', 'neck', 'head'} for the front view, in body coordinates."""
    h = c['hair']; hat = c.get('hat', {})
    tf = tf_front(B)
    nw = B['nw'] / B['s']
    sk, sks, skl = c['skin'], c['skin_s'], c['skin_l']
    neck = (f'  <g transform="{tf}" stroke="{skl}" stroke-width="{2.4 / B["s"]:.2f}" stroke-linejoin="round">\n'
            f'    <path d="M{200 - nw} 166 C{200 - nw + 1} 182 {200 - nw + 1} 200 {200 - nw - 3} 228 L{200 + nw + 3} 228 C{200 + nw - 1} 200 {200 + nw - 1} 182 {200 + nw} 166 Z" fill="{sk}"/>\n'
            f'    <path d="M{200 - nw} 168 C196 180 204 182 {200 + nw} 172 L{200 + nw} 190 C204 194 194 192 {200 - nw + 1} 184 Z" fill="{sks}" stroke="none"/>\n  </g>\n')
    face = FACES[c.get('face', 'kid')]
    w = 2.4 / B['s']
    head = f'  <g transform="{tf} rotate({c.get("tilt", -3)} 200 176)">\n'
    head += h.get('front_back', '')
    head += f'  <g stroke="{skl}" stroke-width="{w:.2f}" stroke-linejoin="round" stroke-linecap="round">\n'
    if c.get('ears', True):
        head += f'    <path d="{EARS[0]}" fill="{sk}"/><path d="{EARS[1]}" fill="{sk}"/><path d="M146 136 Q142 142 146 148 M254 136 Q258 142 254 148" fill="none" stroke-width="1.3"/>\n'
    head += f'    <path d="{c.get("skull", "")}" fill="{sk}"/>\n' if c.get('skull') else ''
    head += f'    <path d="{face}" fill="{sk}"/>\n'
    head += f'    <path d="M246 126 L248 147 L227 171 Q216 179 204 183 C218 174 230 160 239 146 Z" fill="{sks}" stroke="none"/>\n'
    head += f'    <path d="M150 {c.get("fringe_y", 100)} C176 {c.get("fringe_y", 100) + 6} 224 {c.get("fringe_y", 100) + 6} 250 {c.get("fringe_y", 100)} L250 {c.get("fringe_y", 100) + 9} C224 {c.get("fringe_y", 100) + 15} 176 {c.get("fringe_y", 100) + 15} 150 {c.get("fringe_y", 100) + 9} Z" fill="{sks}" stroke="none"/>\n' if c.get('fringe_shadow', True) else ''
    head += '  </g>\n  <g stroke-linejoin="round" stroke-linecap="round">\n'
    es = c.get('eyes', 'boy')
    if (c.get('_f') or {}).get('blink') and es not in ('shades',):
        cy = {'girl': 134, 'boy': 133, 'woman': 132, 'man': 132, 'old': 133, 'squint': 132}.get(es, 133)
        head += f'    <path d="M158 {cy} Q174 {cy + 6} 190 {cy} M210 {cy} Q226 {cy + 6} 242 {cy}" fill="none" stroke="{c.get("lash", "#22161a")}" stroke-width="3.4" stroke-linecap="round"/>\n'
    else:
        head += eye_pair(es, c)
    head += f'    <ellipse cx="166" cy="160" rx="8" ry="3.4" fill="#f59aa6" opacity=".3"/><ellipse cx="234" cy="160" rx="8" ry="3.4" fill="#f59aa6" opacity=".3"/>\n' if c.get('blush', True) else ''
    head += f'    <path d="M201 151 L203.5 155 L199.5 156" fill="none" stroke="{skl}" stroke-width="1.4"/>\n'
    head += c.get('face_extra', '')
    head += mouth(c.get('mouth', 'smile'), c)
    head += '  </g>\n'
    head += h.get('front', '')
    if c.get('brows_over', True) and es not in ('shades',):
        head += brows(es if es != 'squint' else 'squint', c['brow'])
    head += hat.get('front', '')
    head += '  </g>\n'
    behind = f'  <g transform="{tf}">\n{h.get("front_behind", "")}  </g>\n' if h.get('front_behind') else ''
    return {'behind': behind, 'neck': neck, 'head': head}

def back(c, B):
    h = c['hair']; hat = c.get('hat', {})
    tf = tf_front(B); nw = B['nw'] / B['s']
    sk, sks, skl = c['skin'], c['skin_s'], c['skin_l']
    neck = (f'  <g transform="{tf}" stroke="{skl}" stroke-width="{2.4 / B["s"]:.2f}" stroke-linejoin="round">\n'
            f'    <path d="M{200 - nw} 150 C{200 - nw + 1} 176 {200 - nw + 1} 200 {200 - nw - 3} 228 L{200 + nw + 3} 228 C{200 + nw - 1} 200 {200 + nw - 1} 176 {200 + nw} 150 Z" fill="{sk}"/>\n'
            f'    <path d="M{200 - nw} 150 L{200 + nw} 150 L{200 + nw} 176 C204 180 196 180 {200 - nw} 176 Z" fill="{sks}" stroke="none"/>\n'
            f'    <path d="M200 176 L200 200" fill="none" stroke-width="1.1"/>\n  </g>\n')
    head = f'  <g transform="{tf}">\n'
    head += f'  <g stroke="{skl}" stroke-width="{2.4 / B["s"]:.2f}" stroke-linejoin="round">\n'
    if c.get('ears', True):
        head += f'    <path d="{EARS[0]}" fill="{sk}"/><path d="{EARS[1]}" fill="{sk}"/>\n'
    head += f'    <path d="M146 108 C144 68 168 48 200 48 C232 48 256 68 254 108 C254 140 240 162 200 166 C160 162 146 140 146 108 Z" fill="{sk}"/>\n'
    head += '  </g>\n'
    head += h.get('back', '') + hat.get('back', '') + '  </g>\n'
    return {'behind': '', 'neck': neck, 'head': head}

# ---------------------------------------------------------------- side faces (profile frame)
ADULT_PROFILE = ('M300 85 C372 85 426 128 444 196 C450 218 456 238 458 254 C459 266 457 276 458 286 '
                 'C462 304 471 324 478 340 C481 347 479 353 472 355 C467 357 462 358 459 360 C460 367 461 373 459 379 '
                 'C457 382 455 384 453 385 C455 389 456 394 455 399 C454 410 452 420 448 430 C442 444 432 452 418 454 '
                 'C398 456 374 448 354 434 C340 424 330 410 326 396 C318 410 300 418 276 418 C190 418 125 356 125 250 C125 150 200 85 300 85 Z')
SIDE_NECK = 'M296 390 C302 440 303 486 299 524 L400 524 C396 500 392 472 392 452 C392 440 393 430 394 420 L356 400 L326 384 Z'

def side_eye(style, c, uid):
    ec = c['eye']; lash = c.get('lash', '#12141e'); skl = c['skin_l']
    if style == 'squint':
        return f'  <path d="M404 292 Q426 284 450 290" fill="none" stroke="{lash}" stroke-width="5" stroke-linecap="round"/>\n'
    if style == 'shades':
        return (f'  <path d="M398 270 L462 266 C462 290 458 306 446 312 C428 316 408 312 400 300 Z" fill="#1d1f26" stroke="#0c0d10" stroke-width="3"/>\n'
                f'  <path d="M398 278 L318 290" fill="none" stroke="#0c0d10" stroke-width="5"/>\n')
    sy = {'boy': 1, 'girl': 1, 'woman': 0.8, 'man': 0.62, 'old': 0.5}.get(style, 1)
    eye = f'<g transform="translate(0 294) scale(1 {sy}) translate(0 -294)">'
    out = (f'  {eye}<clipPath id="{uid}e"><path d="{PROFILE_EYE}"/></clipPath><path d="{PROFILE_EYE}" fill="#fbfbff"/>'
           f'<g clip-path="url(#{uid}e)"><ellipse cx="441" cy="295" rx="9" ry="19" fill="{ec}"/><ellipse cx="441" cy="286" rx="10" ry="9" fill="{c.get("eye_d", "#1a1a2a")}" opacity=".7"/>'
           f'<ellipse cx="443" cy="294" rx="4.5" ry="12" fill="#120c10"/><ellipse cx="438" cy="285" rx="3" ry="4.6" fill="#fbfbff"/></g></g>\n')
    out += f'  <g transform="translate(0 294) scale(1 {sy}) translate(0 -294)"><path d="M398 298 C410 280 430 266 452 268 L451 277 C432 274 416 284 405 298 Z" fill="{lash}"/>'
    out += f'<path d="M404 294 L388 300 L405 302 Z" fill="{lash}"/>'
    if style in ('girl', 'woman'):
        out += f'<path d="M404 290 L384 286 L404 297 Z M408 284 L392 276 L410 290 Z" fill="{lash}"/>'
    out += f'<path d="M418 311 Q432 317 445 314" fill="none" stroke="{skl}" stroke-width="2" stroke-linecap="round"/></g>\n'
    return out

def side(c, B, uid):
    """{'behind_far', 'neck', 'behind_near', 'head'} for the side views, in body coordinates (Ash's placement, scaled)."""
    h = c['hair']; hat = c.get('hat', {})
    s = B['s']
    tf = f'translate(200 56) scale({s:.4f}) translate(-200 -56) translate(73 23.7) scale(0.38)'
    k = 1.9
    w = lambda x: f'{x * k / (s ** 0.2):g}'
    sk, sks, skl = c['skin'], c['skin_s'], c['skin_l']
    adult = c['build'] in ('man', 'woman', 'old_m', 'teen_m')
    FACE = ADULT_PROFILE if adult else KID_PROFILE
    neck = (f'  <g transform="{tf}">\n  <path d="{SIDE_NECK}" fill="{sk}" stroke="{skl}" stroke-width="{w(3)}" stroke-linejoin="round"/>\n'
            f'  <path d="M300 404 C318 412 340 416 366 418 L394 421 L393 444 C360 448 326 440 302 424 Z" fill="{sks}"/>\n  </g>\n')
    head = f'  <g transform="{tf}">\n'
    head += h.get('side_back', '')
    head += f'  <path d="{FACE}" fill="{sk}" stroke="{skl}" stroke-width="{w(3)}" stroke-linejoin="round"/>\n'
    jaw = 'M324 386 C342 400 370 409 392 413 C404 415 412 416 418 416 C408 420 390 420 372 415 C352 409 336 400 322 392 Z' if not adult else 'M324 394 C342 412 370 424 396 428 C406 430 412 432 418 432 C406 438 388 436 370 430 C350 422 336 410 322 400 Z'
    head += f'  <path d="{jaw}" fill="{sks}"/>\n'
    if c.get('ears', True):
        head += (f'  <path d="M302 284 C288 282 280 298 282 318 C284 338 294 352 308 350 C316 348 320 340 320 328 C320 302 314 286 302 284 Z" fill="{sk}" stroke="{skl}" stroke-width="{w(3)}"/>\n'
                 f'  <path d="M302 300 C294 308 294 328 302 338" fill="none" stroke="{skl}" stroke-width="{w(2.2)}" stroke-linecap="round"/>\n'
                 f'  <path d="M282 336 C290 356 306 366 322 380 C328 386 330 392 326 398 C316 406 302 410 288 408 L282 400 Z" fill="{sks}"/>\n')
    if (c.get('_f') or {}).get('blink') and c.get('eyes') != 'shades':
        head += f'  <path d="M402 296 Q428 306 452 292" fill="none" stroke="{c.get("lash", "#12141e")}" stroke-width="7" stroke-linecap="round"/>\n'
    else:
        head += side_eye(c.get('eyes', 'boy'), c, uid + c['id'])
    if c.get('eyes') not in ('shades',):
        bd = {'man': 'M400 248 C420 248 440 252 458 258 L456 268 C438 262 420 258 402 258 Z', 'old': 'M394 248 C418 242 440 250 460 260 L456 272 C436 262 416 258 396 262 Z'}.get(c.get('eyes'), 'M402 238 C420 240 440 246 456 252 L453 262 C438 257 420 251 404 248 Z')
        head += f'  <path d="{bd}" fill="{c["brow"]}" stroke="none"/>\n'
    head += f'  <ellipse cx="408" cy="354" rx="18" ry="7" fill="#f4a3a0" opacity=".3"/>\n' if c.get('blush', True) else ''
    mo = c.get('mouth', 'smile')
    my = 372 if not adult else 380
    if mo == 'mustache':
        head += f'  <path d="M462 362 C450 360 430 364 414 378 C432 374 450 372 460 372 Z" fill="{c["brow"]}" stroke="{c.get("hair_l", "#555")}" stroke-width="{w(2)}"/>\n'
    elif mo in ('grin', 'open'):
        head += f'  <path d="M{456 if not adult else 456} {my - 2} L436 {my} C440 {my + 10} 450 {my + 12} {454 if not adult else 455} {my + 8} Z" fill="#7a2a2c" stroke="{c.get("mouth_l", "#6e3a2c")}" stroke-width="{w(2)}"/>\n'
    else:
        head += f'  <path d="M453 {my} L440 {my + 2} Q437 {my + 1} 436 {my - 2}" fill="none" stroke="{c.get("mouth_l", "#6e3a2c")}" stroke-width="{w(2.6)}" stroke-linecap="round" stroke-linejoin="round"/>\n'
    head += c.get('side_face_extra', '')
    head += h.get('side', '')
    head += hat.get('side', '')
    head += '  </g>\n'
    far = f'  <g transform="{tf}">\n{h["side_far"]}  </g>\n' if h.get('side_far') else ''
    near = f'  <g transform="{tf}">\n{h["side_behind"]}  </g>\n' if h.get('side_behind') else ''
    return {'behind_far': far, 'neck': neck, 'behind_near': near, 'head': head}
