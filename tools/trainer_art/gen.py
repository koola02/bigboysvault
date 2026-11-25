# Draws the trainers (release 37 sample set): one shared body and face, each character's own hair, eyes, clothes,
# shoes and accessories. Writes <name>.svg (400 x 820) next to this file. Ash is drawn by hand in ash.svg.
import pathlib
D = pathlib.Path(__file__).parent
INK = '#1c1a1f'

def eyes(c, style='open', lash=False):
    if style == 'squint':  # Brock: closed lines
        return f'''<path d="M154 216 Q170 210 186 216" fill="none" stroke-width="4.5"/><path d="M214 216 Q230 210 246 216" fill="none" stroke-width="4.5"/>'''
    L = 'M151 207 Q168 196 188 203 Q188 220 183 231 Q168 238 156 231 Q150 220 151 207 Z'
    Rr = 'M249 207 Q232 196 212 203 Q212 220 217 231 Q232 238 244 231 Q250 220 249 207 Z'
    lashes = '<path d="M150 207 L142 200 M154 202 L148 194" fill="none" stroke-width="3"/><path d="M250 207 L258 200 M246 202 L252 194" fill="none" stroke-width="3"/>' if lash else ''
    return f'''<clipPath id="eL"><path d="{L}"/></clipPath><clipPath id="eR"><path d="{Rr}"/></clipPath>
    <path d="{L}" fill="#fff" stroke="none"/><path d="{Rr}" fill="#fff" stroke="none"/>
    <g clip-path="url(#eL)" stroke="none"><ellipse cx="171" cy="219" rx="12" ry="15" fill="url(#iris)"/><ellipse cx="171" cy="221" rx="5.5" ry="7.5" fill="#120a08"/><circle cx="166" cy="212" r="4.2" fill="#fff"/><circle cx="176" cy="227" r="1.8" fill="#fff"/></g>
    <g clip-path="url(#eR)" stroke="none"><ellipse cx="229" cy="219" rx="12" ry="15" fill="url(#iris)"/><ellipse cx="229" cy="221" rx="5.5" ry="7.5" fill="#120a08"/><circle cx="224" cy="212" r="4.2" fill="#fff"/><circle cx="234" cy="227" r="1.8" fill="#fff"/></g>
    <path d="M148 209 Q166 194 190 202" fill="none" stroke-width="5"/><path d="M252 209 Q234 194 210 202" fill="none" stroke-width="5"/>{lashes}
    <path d="M160 232 Q170 236 180 232" fill="none" stroke-width="2"/><path d="M220 232 Q230 236 240 232" fill="none" stroke-width="2"/>'''

def mouth(kind='smile', lips='#7d2224'):
    if kind == 'smirk':
        return '<path d="M186 254 Q202 260 216 250" fill="none" stroke-width="3"/>'
    if kind == 'soft':
        return f'<path d="M186 252 Q200 262 214 252 Q200 256 186 252 Z" fill="{lips}" stroke-width="2.2"/>'
    return '<path d="M180 250 Q200 270 220 250 Q200 257 180 250 Z" fill="#7d2224" stroke-width="2.4"/><path d="M189 259 Q200 266 211 259 Q200 255 189 259 Z" fill="#e9817b" stroke="none"/>'

def legs(kind, c, skin, socks=None, sock_top=600):
    out = []
    if kind == 'pants':
        out.append(f'<path d="M152 468 L248 468 L258 560 L252 720 L212 720 L204 580 L196 580 L188 720 L148 720 L142 560 Z" fill="{c}"/>')
        out.append('<path d="M200 486 L200 578" fill="none" stroke-width="2.2"/>')
        out.append(f'<path d="M164 610 Q170 660 166 712 M236 610 Q230 660 234 712" fill="none" stroke="rgba(0,0,0,.25)" stroke-width="2"/>')
    else:
        # bare legs (or socks) under shorts or a skirt
        out.append(f'<path d="M156 520 L196 520 L192 720 L160 720 Q150 620 156 520 Z" fill="{skin}"/>')
        out.append(f'<path d="M204 520 L244 520 Q250 620 240 720 L208 720 Z" fill="{skin}"/>')
        out.append('<path d="M166 640 Q176 646 186 640 M214 640 Q224 646 234 640" fill="none" stroke="#d9a07a" stroke-width="2"/>')
        if socks:
            out.append(f'<path d="M154 {sock_top} L194 {sock_top} L192 720 L160 720 Q152 {sock_top + 60} 154 {sock_top} Z" fill="{socks}"/>')
            out.append(f'<path d="M206 {sock_top} L246 {sock_top} Q248 {sock_top + 60} 240 720 L208 720 Z" fill="{socks}"/>')
    return '\n'.join(out)

def shoes(c, sole='#f2f2f2', stripe=None, boots=None):
    if boots:
        return f'''<path d="M152 640 L196 640 L194 744 Q196 764 176 766 L120 766 Q106 764 112 750 Q124 736 152 730 Z" fill="{boots}"/>
        <path d="M204 640 L248 640 L248 730 Q276 736 288 750 Q294 764 280 766 L224 766 Q204 764 206 744 Z" fill="{boots}"/>
        <path d="M154 652 L194 652 M206 652 L246 652" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="3"/>'''
    s = f'''<path d="M146 712 L190 712 L194 740 Q198 762 176 764 L118 764 Q104 762 110 748 Q118 732 146 726 Z" fill="{c}"/>
    <path d="M108 754 L196 754 Q198 770 186 772 L114 772 Q104 770 108 754 Z" fill="{sole}"/>
    <path d="M210 712 L254 712 L254 726 Q282 732 290 748 Q296 762 282 764 L224 764 Q202 762 206 740 Z" fill="{c}"/>
    <path d="M204 754 L292 754 Q296 770 286 772 L214 772 Q202 770 204 754 Z" fill="{sole}"/>'''
    if stripe:
        s += f'<path d="M130 732 Q150 726 176 728 M224 728 Q250 726 270 732" fill="none" stroke="{stripe}" stroke-width="4"/>'
    return s

def arms(sleeve, skin, gloves=None, long=False, glove_long=False):
    # upper arm in the sleeve (or skin), forearm, fists
    up = sleeve if sleeve else skin
    fore = sleeve if long else skin
    s = f'''<path d="M132 300 Q110 316 106 352 L104 384 L134 384 L146 346 Z" fill="{up}"/>
    <path d="M268 300 Q290 316 294 352 L296 384 L266 384 L254 346 Z" fill="{up}"/>
    <path d="M104 380 L100 408 Q98 432 104 452 L130 452 Q128 430 134 404 L134 380 Z" fill="{fore}"/>
    <path d="M296 380 L300 408 Q302 432 296 452 L270 452 Q272 430 266 404 L266 380 Z" fill="{fore}"/>'''
    if glove_long:
        s += f'''<path d="M104 392 L134 392 L134 404 Q128 430 130 452 L104 452 Q98 432 100 408 Z" fill="{gloves}"/>
        <path d="M296 392 L266 392 L266 404 Q272 430 270 452 L296 452 Q302 432 300 408 Z" fill="{gloves}"/>'''
    hand = gloves if gloves else skin
    s += f'''<path d="M100 446 Q94 470 98 486 Q104 504 122 506 Q140 504 140 486 Q140 466 132 446 Z" fill="{hand}"/>
    <path d="M300 446 Q306 470 302 486 Q296 504 278 506 Q260 504 260 486 Q260 466 268 446 Z" fill="{hand}"/>
    <path d="M104 488 Q112 494 120 490 M118 494 Q126 500 134 494 M296 488 Q288 494 280 490 M282 494 Q274 500 266 494" fill="none" stroke-width="2"/>'''
    return s

def svg(name, skin, iris, back_hair, front_hair, hair_c, top, lower, arms_s, extra_front='', hat='', eyestyle='open', lash=False, mouth_s='smile', cheeks=True, ears=True, neck_extra=''):
    iris_g = f'<radialGradient id="iris" cx=".45" cy=".35" r=".75"><stop offset="0" stop-color="{iris[0]}"/><stop offset=".65" stop-color="{iris[1]}"/><stop offset="1" stop-color="{iris[2]}"/></radialGradient>'
    shade = '#00000022'
    blush = '<ellipse cx="160" cy="242" rx="9" ry="4" fill="#f29a9a" opacity=".45" stroke="none"/><ellipse cx="240" cy="242" rx="9" ry="4" fill="#f29a9a" opacity=".45" stroke="none"/>' if cheeks else ''
    ear = f'<path d="M138 198 Q122 192 121 210 Q123 228 142 228 Z" fill="{skin}"/><path d="M262 198 Q278 192 279 210 Q277 228 258 228 Z" fill="{skin}"/>' if ears else ''
    body = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 820" width="400" height="820">
  <defs>{iris_g}</defs>
  <g stroke="{INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
    <g fill="{hair_c}">{back_hair}</g>
    {lower}
    {arms_s}
    {top}
    <path d="M184 250 L216 250 L218 286 Q200 296 182 286 Z" fill="{skin}"/>
    <path d="M184 262 Q200 272 216 262" fill="none" stroke="{shade}" stroke-width="2"/>
    {neck_extra}
    {ear}
    <path d="M136 160 Q132 212 150 240 Q170 270 200 272 Q230 270 250 240 Q268 212 264 160 Z" fill="{skin}"/>
    {eyes(iris, eyestyle, lash)}
    {blush}
    <path d="M201 232 Q204 238 199 241" fill="none" stroke="#c98d68" stroke-width="2.4"/>
    {mouth_s}
    <g fill="{hair_c}">{front_hair}</g>
    {hat}
    {extra_front}
  </g>
</svg>'''
    (D / f'{name}.svg').write_text(body, encoding='utf-8')

SK = '#fcdcbd'
# ---------------------------------------------------------------- Misty: orange side ponytail, yellow crop top, red suspenders, denim shorts, red sneakers
svg('misty', SK, ('#5fd0c8', '#1f8a8a', '#0d4a4c'),
    back_hair='<path d="M134 168 Q124 110 200 102 Q276 110 266 168 L262 196 Q248 156 200 150 Q152 156 138 196 Z"/><path d="M256 132 Q300 118 318 150 Q334 186 306 216 Q318 178 296 156 Q280 146 262 156 Z"/><path d="M262 130 L276 124 L280 140 L264 146 Z" fill="#e23b3b"/>',
    front_hair='<path d="M136 170 Q140 120 200 112 Q262 118 266 172 L258 196 L250 172 L238 194 L230 168 L214 196 L210 166 L196 194 L188 166 L174 196 L168 168 L156 196 L150 170 L142 200 Z"/>',
    hair_c='#f38a2b',
    top='<path d="M160 286 L240 286 Q262 292 268 306 L258 410 L142 410 L132 306 Q138 292 160 286 Z" fill="#ffd23d"/><path d="M142 410 L258 410 L252 468 L148 468 Z" fill="#fcdcbd"/><path d="M176 286 L170 476 M224 286 L230 476" fill="none" stroke="#d6262e" stroke-width="9"/><path d="M176 286 L170 476 M224 286 L230 476" fill="none" stroke="#1c1a1f" stroke-width="1.6" stroke-dasharray="0"/>',
    lower=legs('bare', '#3d5fb0', SK) + '<path d="M146 462 L254 462 L262 540 L206 540 L200 506 L194 540 L138 540 Z" fill="#4a6fc4"/>' + shoes('#e23b3b', '#f2f2f2', '#ffffff'),
    arms_s=arms(None, SK), lash=True)
# ---------------------------------------------------------------- Brock: spiky brown hair, squint, darker skin, orange shirt, green vest, brown pants
BSK = '#d9a373'
svg('brock', BSK, ('#000', '#000', '#000'),
    back_hair='<path d="M128 176 L104 132 L140 140 L132 96 L168 118 L176 76 L200 108 L222 76 L232 118 L268 96 L260 140 L296 132 L272 176 Z"/>',
    front_hair='<path d="M136 168 L146 150 L158 166 L170 146 L182 164 L196 144 L208 164 L222 146 L234 166 L246 150 L264 168 L262 186 Q200 168 138 186 Z"/>',
    hair_c='#6b3f22',
    top='<path d="M160 286 L240 286 L250 474 L150 474 Z" fill="#f08a2a"/><path d="M168 280 Q140 286 124 302 Q110 320 114 350 L146 354 L150 474 L186 474 L180 320 Z" fill="#5d7a2e"/><path d="M232 280 Q260 286 276 302 Q290 320 286 350 L254 354 L250 474 L214 474 L220 320 Z" fill="#5d7a2e"/>',
    lower=legs('pants', '#8a5a34', BSK) + shoes('#3a2a1e', '#d9cbb8'),
    arms_s=arms('#f08a2a', BSK), eyestyle='squint', mouth_s=mouth('smile'), cheeks=False)
# ---------------------------------------------------------------- Gary: spiky auburn hair, purple long shirt, dark pants, pendant
svg('gary', SK, ('#5a4a3a', '#2a2018', '#120c08'),
    back_hair='<path d="M130 174 L98 150 L134 146 L112 112 L150 120 L146 84 L182 106 L200 72 L218 106 L254 84 L250 120 L288 112 L266 146 L302 150 L270 174 Z"/>',
    front_hair='<path d="M134 172 L150 150 L156 176 L172 148 L180 176 L198 146 L206 176 L224 148 L230 176 L248 150 L266 172 L262 186 Q200 170 138 186 Z"/>',
    hair_c='#a35a2c',
    top='<path d="M156 284 Q132 290 122 306 Q112 326 114 356 L146 360 L150 474 L250 474 L254 360 L286 356 Q288 326 278 306 Q268 290 244 284 Z" fill="#6b3fa0"/><path d="M180 284 L200 304 L220 284" fill="none" stroke-width="2.4"/>',
    lower=legs('pants', '#2a2a3a', SK) + shoes('#6b4a2e', '#e8e0d4'),
    arms_s=arms('#6b3fa0', SK, long=True), mouth_s=mouth('smirk'),
    neck_extra='<path d="M184 284 Q200 312 216 284" fill="none" stroke-width="2"/><circle cx="200" cy="314" r="9" fill="#f3f3f3"/><path d="M200 305 A9 9 0 0 1 200 323 A4.5 4.5 0 0 1 200 314 A4.5 4.5 0 0 0 200 305 Z" fill="#1c1a1f" stroke="none"/>')
# ---------------------------------------------------------------- May: brown hair with red bandana, red top, white skirt, black bike shorts, green pouch
svg('may', SK, ('#7fb8f0', '#2a6ac0', '#123a7a'),
    back_hair='<path d="M134 170 Q126 112 200 104 Q274 112 266 170 L270 214 Q280 236 292 246 L262 238 L248 200 L152 200 L138 238 L108 246 Q120 236 130 214 Z"/>',
    front_hair='<path d="M136 172 L148 200 L156 176 L170 204 L176 176 L190 200 L196 176 L210 202 L218 176 L232 204 L240 176 L254 200 L264 172 Z"/><path d="M138 176 Q124 200 122 236 L134 226 Q136 200 146 186 Z M262 176 Q276 200 278 236 L266 226 Q264 200 254 186 Z"/>',
    hair_c='#8a4b25',
    hat='<path d="M128 170 Q124 112 200 102 Q276 112 272 170 Q200 152 128 170 Z" fill="#e0302f"/><circle cx="200" cy="140" r="12" fill="#fff" stroke-width="2.4"/><path d="M188 140 L212 140" stroke-width="2.4"/><path d="M262 150 L300 136 L292 160 L306 176 L272 166 Z" fill="#e0302f"/>',
    top='<path d="M158 284 L242 284 Q264 290 272 306 L278 344 L250 350 L252 462 L148 462 L150 350 L122 344 L128 306 Q136 290 158 284 Z" fill="#e0302f"/><path d="M200 290 L200 462" fill="none" stroke="#f4f4f4" stroke-width="6"/><path d="M150 448 L250 448 L250 466 L150 466 Z" fill="#3a9c4a"/>',
    lower=legs('bare', '#222', SK) + '<path d="M150 476 L250 476 L254 520 L146 520 Z" fill="#2a2a2e"/><path d="M146 462 L254 462 L270 520 L130 520 Z" fill="#f4f4f4"/>' + shoes('#e0302f', '#f2c12e'),
    arms_s=arms('#e0302f', SK, gloves='#f4f4f4'), lash=True)
# ---------------------------------------------------------------- Dawn: long dark blue hair, white beanie with pink clip, yellow clips, black top, pink scarf and skirt, black socks, pink boots
svg('dawn', SK, ('#8fb8ff', '#2a5ac8', '#122a6a'),
    back_hair='<path d="M130 170 Q126 112 200 104 Q274 112 270 170 L284 300 Q290 360 270 400 L250 300 L150 300 L130 400 Q110 360 116 300 Z"/>',
    front_hair='<path d="M138 172 L150 202 L160 178 L176 206 L186 178 L200 204 L212 178 L226 206 L238 178 L250 202 L262 172 Z"/><path d="M138 176 Q126 220 130 270 L144 262 Q142 216 150 190 Z M262 176 Q274 220 270 270 L256 262 Q258 216 250 190 Z"/><rect x="128" y="226" width="16" height="7" rx="3" fill="#f6d23a"/><rect x="256" y="226" width="16" height="7" rx="3" fill="#f6d23a"/>',
    hair_c='#25306e',
    hat='<path d="M124 172 Q120 100 200 92 Q280 100 276 172 Q200 156 124 172 Z" fill="#f7f7f7"/><path d="M124 172 Q200 156 276 172 L276 184 Q200 168 124 184 Z" fill="#e8e8e8"/><circle cx="232" cy="128" r="11" fill="#f27fb0" stroke-width="2.4"/><path d="M221 128 L243 128" stroke-width="2.2"/><circle cx="232" cy="128" r="3.5" fill="#fff" stroke-width="1.6"/>',
    top='<path d="M160 290 L240 290 L248 452 L152 452 Z" fill="#1f1f27"/><path d="M164 278 Q200 300 236 278 L246 296 Q200 318 154 296 Z" fill="#f27fb0"/>',
    lower=legs('bare', '#000', SK, socks='#1f1f27', sock_top=560) + '<path d="M150 446 L250 446 L272 530 L128 530 Z" fill="#f27fb0"/><path d="M150 506 L250 506" fill="none" stroke="#c9568a" stroke-width="2"/>' + shoes(None, boots='#f27fb0'),
    arms_s=arms(None, SK), lash=True)
# ---------------------------------------------------------------- Serena: long honey-blonde hair, pink hat with black band, black top, blue ribbon, red skirt, black thigh socks
svg('serena', SK, ('#9fc8ff', '#3a70c8', '#1a3a7a'),
    back_hair='<path d="M132 172 Q126 114 200 106 Q274 114 268 172 L282 320 Q286 380 262 420 L248 300 L152 300 L138 420 Q114 380 118 320 Z"/>',
    front_hair='<path d="M138 172 Q150 210 160 190 Q172 212 184 188 Q196 212 206 188 Q218 214 230 188 Q244 212 262 172 Z"/><path d="M140 178 Q128 230 136 282 L148 268 Q146 220 154 194 Z M260 178 Q272 230 264 282 L252 268 Q254 220 246 194 Z"/>',
    hair_c='#d9a85a',
    hat='<path d="M138 156 Q136 104 200 98 Q264 104 262 156 Z" fill="#f4a3c0"/><path d="M138 150 L262 150 L262 162 L138 162 Z" fill="#1f1f27"/><path d="M100 168 Q200 136 300 168 Q290 180 200 172 Q110 180 100 168 Z" fill="#f4a3c0"/>',
    top='<path d="M160 286 L240 286 Q262 292 268 306 L254 352 L250 462 L150 462 L146 352 L132 306 Q138 292 160 286 Z" fill="#1f1f27"/><path d="M176 286 L200 312 L224 286 L218 282 L200 300 L182 282 Z" fill="#f4f4f4"/><path d="M200 312 L186 330 L196 330 L200 342 L204 330 L214 330 Z" fill="#3a7ad8" stroke-width="2.2"/>',
    lower=legs('bare', '#000', SK, socks='#1f1f27', sock_top=590) + '<path d="M150 456 L250 456 L270 540 L130 540 Z" fill="#d6262e"/><path d="M166 470 L158 540 M200 470 L200 540 M234 470 L242 540" fill="none" stroke="#a51c22" stroke-width="2"/>' + shoes('#2a2a30', '#e8e0d4'),
    arms_s=arms(None, SK), lash=True, mouth_s=mouth('soft', '#d86a6a'))
# ---------------------------------------------------------------- Jessie: long magenta hair swept back in a big curl, green earrings, Team Rocket white top with red R, black gloves, white skirt, black boots
svg('jessie', SK, ('#7ab8ff', '#2a5ac0', '#122a6a'),
    back_hair='<path d="M134 168 Q126 106 200 98 Q284 104 280 170 Q312 220 300 300 Q292 360 320 420 Q332 470 300 500 Q316 440 278 400 Q252 360 262 300 Q266 240 250 200 Z"/>',
    front_hair='<path d="M136 172 Q142 116 204 110 Q260 114 266 166 Q240 140 206 142 Q172 146 160 170 Q150 186 146 208 Z"/><path d="M138 178 Q128 214 134 250 L146 238 Q144 206 152 188 Z"/>',
    hair_c='#d6336c',
    extra_front='<circle cx="130" cy="232" r="6" fill="#2ea353" stroke-width="2"/><circle cx="270" cy="232" r="6" fill="#2ea353" stroke-width="2"/>',
    top='<path d="M160 286 L240 286 L246 440 L154 440 Z" fill="#1f1f27"/><path d="M158 282 Q130 288 120 306 Q112 326 116 352 L146 354 L148 392 L252 392 L254 354 L284 352 Q288 326 280 306 Q270 288 242 282 L200 300 Z" fill="#f7f7f7"/><path d="M188 330 L188 368 M188 330 L200 330 Q210 330 210 340 Q210 350 200 350 L188 350 M198 350 L212 368" fill="none" stroke="#d6262e" stroke-width="5"/>',
    lower=legs('bare', '#000', SK) + '<path d="M152 436 L248 436 L262 520 L138 520 Z" fill="#f7f7f7"/>' + shoes(None, boots='#1f1f27'),
    arms_s=arms('#f7f7f7', SK, gloves='#1f1f27', glove_long=True), lash=True, mouth_s=mouth('soft', '#c23a5a'))
# ---------------------------------------------------------------- James: lavender hair with bangs, green eyes, Team Rocket jacket with red R, black undershirt, white pants, black gloves and boots
svg('james', SK, ('#8fe0a0', '#2a9a5a', '#124a2a'),
    back_hair='<path d="M132 172 Q124 108 200 100 Q276 108 268 172 L276 240 L254 222 L146 222 L124 240 Z"/>',
    front_hair='<path d="M134 172 Q140 110 204 108 Q264 112 266 170 L254 196 L246 168 Q232 196 214 170 Q204 206 184 178 Q170 214 150 190 L146 214 Z"/>',
    hair_c='#7b86d8',
    top='<path d="M160 286 L240 286 L246 474 L154 474 Z" fill="#1f1f27"/><path d="M158 282 Q130 288 120 306 Q112 326 116 352 L146 354 L150 474 L186 474 L184 320 L200 300 L216 320 L214 474 L250 474 L254 354 L284 352 Q288 326 280 306 Q270 288 242 282 L200 300 Z" fill="#f7f7f7"/><path d="M152 380 L152 418 M152 380 L164 380 Q174 380 174 390 Q174 400 164 400 L152 400 M162 400 L176 418" fill="none" stroke="#d6262e" stroke-width="5"/>',
    lower=legs('pants', '#f2f2f2', SK) + shoes(None, boots='#1f1f27'),
    arms_s=arms('#f7f7f7', SK, gloves='#1f1f27', long=True, glove_long=True), mouth_s=mouth('smirk'))
print('ok')
