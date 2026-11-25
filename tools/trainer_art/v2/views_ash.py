# Ash (Kalos), the other views of the approved front view: side, back and running. Same colours, cap, hair, collar,
# sleeves, jeans and shoes; built to QC.md. Writes ash-kalos-side.svg, ash-kalos-back.svg, ash-kalos-run.svg.
import pathlib
D = pathlib.Path(__file__).parent
SK, SKS, SKL = '#f5c9a2', '#e3a07f', '#8a4f3c'
HR, HRS, HRL, HRH = '#2a3044', '#1b1f2e', '#12141e', '#4b5a7e'
JK, JKS, JKL, JKI, JKD = '#2f6ad0', '#2447a8', '#142a66', '#1e3f96', '#14306e'
WH, WHS, WHL = '#eef1f8', '#d7dbe6', '#6a7390'
SH, SHL = '#2b2b35', '#15151b'
JN, JNS, JNL = '#5a77a2', '#3f5284', '#26355a'
CP, CPS, CPL, BL, BLS = '#e2383a', '#b2234a', '#6a1420', '#dfe3ea', '#b9c0ce'
GL, GLL, CF = '#2c2d36', '#15151b', '#d42a30'
SO, SOS, SOL, TG = '#e0353a', '#b2234a', '#eef0f4', '#f36a6e'
G = 'stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"'

import math
def limb(x1, y1, x2, y2, r1, r2, bulge=1.1):
    """A tapered limb from (x1,y1) to (x2,y2): rounded ends, sides bowing out a little (anime arm/leg shape)."""
    dx, dy = x2 - x1, y2 - y1; L = math.hypot(dx, dy) or 1; nx, ny = -dy / L, dx / L
    mx, my = (x1 + x2) / 2, (y1 + y2) / 2; rm = max(r1, r2) * bulge
    a = (x1 + nx * r1, y1 + ny * r1); b = (x2 + nx * r2, y2 + ny * r2); c = (x2 - nx * r2, y2 - ny * r2); d = (x1 - nx * r1, y1 - ny * r1)
    ux, uy, k = dx / L, dy / L, 1.33
    return (f'M{a[0]:.1f} {a[1]:.1f} Q{mx + nx * rm:.1f} {my + ny * rm:.1f} {b[0]:.1f} {b[1]:.1f} '
            f'C{b[0] + ux * r2 * k:.1f} {b[1] + uy * r2 * k:.1f} {c[0] + ux * r2 * k:.1f} {c[1] + uy * r2 * k:.1f} {c[0]:.1f} {c[1]:.1f} '
            f'Q{mx - nx * rm:.1f} {my - ny * rm:.1f} {d[0]:.1f} {d[1]:.1f} '
            f'C{d[0] - ux * r1 * k:.1f} {d[1] - uy * r1 * k:.1f} {a[0] - ux * r1 * k:.1f} {a[1] - uy * r1 * k:.1f} {a[0]:.1f} {a[1]:.1f} Z')

def svg(body, note):
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 830" width="400" height="830">
  <!-- {note} -->
{body}
</svg>
'''

# ------------------------------------------------------------------ pieces for the side (facing right)
def side_head():
    return f'''  <g {G}>
    <path d="M206 92 C180 90 160 96 148 108 C140 118 138 130 142 142 L122 144 L144 154 L128 166 L152 166 L146 184 L168 172 L176 188 L188 170 L198 178 L204 150 Z" fill="{HR}" stroke="{HRL}"/>
    <path d="M148 108 C140 118 138 130 142 142 L122 144 L144 154 L128 166 L152 166 L146 184 L160 170 C152 150 150 128 154 110 Z" fill="{HRS}" stroke="none"/>
    <path d="M204 168 L228 172 C226 186 228 198 232 210 L204 212 C204 198 204 184 204 168 Z" fill="{SK}" stroke="{SKL}"/>
    <path d="M204 168 C214 180 224 186 230 186 L230 196 C220 196 210 190 204 182 Z" fill="{SKS}" stroke="none"/>
    <path d="M204 130 C196 128 192 138 194 148 C196 156 202 158 206 154 Z" fill="{SK}" stroke="{SKL}"/>
    <path d="M202 96 C226 90 246 96 252 110 C255 120 254 130 256 138 L263 150 L255 154 C255 158 253 161 251 163 L253 168 L247 172 C247 178 243 184 236 187 C224 190 212 186 204 176 Z" fill="{SK}" stroke="{SKL}"/>
    <path d="M206 158 C214 172 224 180 236 186 C226 188 214 184 206 176 Z" fill="{SKS}" stroke="none"/>
    <path d="M210 104 C226 100 240 102 250 108 L252 116 C238 110 224 110 210 114 Z" fill="{SKS}" stroke="none"/>
    <clipPath id="se"><path d="M234 128 C240 125 245 125 248 127 L247 146 C242 148 238 148 235 146 C233 140 233 134 234 128 Z"/></clipPath>
    <path d="M234 128 C240 125 245 125 248 127 L247 146 C242 148 238 148 235 146 C233 140 233 134 234 128 Z" fill="#fbfbff" stroke="none"/>
    <g clip-path="url(#se)" stroke="none"><ellipse cx="243" cy="137" rx="5" ry="11" fill="#6b3f22"/><ellipse cx="243" cy="141" rx="4" ry="5" fill="#a8703f"/><rect x="236" y="125" width="14" height="5" fill="#2d170a"/><ellipse cx="244.5" cy="137.5" rx="2.4" ry="6" fill="#1e0f06"/><circle cx="241.5" cy="131" r="1.9" fill="#fbfbff"/></g>
    <path d="M230 129 C236 122 244 121 250 124 L249 127 C243 125 237 126 233 131 Z M230 129 L225 132 L231 132 Z" fill="{HRL}" stroke="none"/>
    <path d="M236 147 Q241 149 246 147" fill="none" stroke="{SKL}" stroke-width="1.2"/>
    <path d="M232 116 L250 114 L250 117 L233 120 Z" fill="{HR}" stroke="{HRL}" stroke-width="1.2"/>
    <path d="M226 151 L231 150 L227 154 L232 153" fill="none" stroke="#d29a7e" stroke-width="1.3"/>
    <ellipse cx="232" cy="158" rx="6" ry="2.8" fill="#f4a3a0" opacity=".3" stroke="none"/>
    <path d="M247 165 L255 163 L252 169 Z" fill="#6a1c22" stroke="#6a1c22" stroke-width="1.4"/>
    <path d="M198 112 C190 126 190 144 196 160 L202 150 L206 164 L210 144 L214 118 Z" fill="{HR}" stroke="{HRL}"/>
    <path d="M212 100 C226 98 240 98 252 102 L246 110 L255 119 L240 116 L244 130 L230 118 L226 131 L220 112 L214 120 Z" fill="{HR}" stroke="{HRL}"/>
    <path d="M212 100 C226 98 240 98 252 102 L252 108 C240 104 226 104 212 106 Z" fill="{HRS}" stroke="none"/>
  </g>
  <g {G} stroke="{CPL}">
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

def side_shoe(dx=0, dark=False):
    f, sh = (SOS, '#8f1a3a') if dark else (SO, SOS)
    return f'''    <g transform="translate({dx} 0)">
      <path d="M190 760 L234 758 C246 764 258 772 268 782 C274 790 270 800 260 802 L190 802 C182 800 180 790 182 780 Z" fill="{f}"/>
      <path d="M236 760 C248 766 260 774 268 782 C274 790 270 800 260 802 L244 802 C252 792 248 776 236 760 Z" fill="{sh}" stroke="none"/>
      <path d="M180 796 L270 796 C274 802 270 810 262 810 L186 810 C180 810 178 802 180 796 Z" fill="{SOL}" stroke="{WHL}"/>
      <path d="M248 782 C258 784 266 790 270 796 L246 796 Z" fill="{SOL}" stroke="{WHL}" stroke-width="1.6"/>
      <path d="M212 758 L234 756 L248 772 L226 774 Z" fill="{TG}" stroke="{CPL}" stroke-width="1.6"/>
      <path d="M218 760 L230 768 M224 758 L236 766 M230 760 L242 770" fill="none" stroke="{SOL}" stroke-width="1.6"/>
      <path d="M194 788 C208 780 224 778 240 782" fill="none" stroke="{GL}" stroke-width="4"/>
      <path d="M184 768 L194 766 L194 786 L184 788 Z" fill="{GL}" stroke="{GLL}" stroke-width="1.6"/>
    </g>
'''

def side_body():
    return f'''  <!-- the far leg and shoe, a little behind -->
  <g {G} stroke="{SOL}">{''}</g>
  <g {G} stroke="{CPL}">
{side_shoe(-12, True)}  </g>
  <g {G} stroke="{JNL}">
    <path d="M168 412 C162 440 164 470 170 500 C174 560 178 610 182 650 C184 700 186 740 188 768 L222 768 C220 730 220 690 220 650 C222 610 224 560 224 500 C226 470 228 440 226 410 Z" fill="{JNS}"/>
  </g>
  <!-- the near shoe, then the near leg over it -->
  <g {G} stroke="{CPL}">
{side_shoe()}  </g>
  <g {G} stroke="{JNL}">
    <path d="M176 412 C166 436 168 468 178 500 C182 560 186 610 190 650 C192 700 194 740 196 768 L236 768 C234 730 234 690 234 650 C236 610 238 560 238 500 C240 470 242 440 240 410 Z" fill="{JN}"/>
    <path d="M226 470 C230 540 230 600 226 650 C226 700 228 740 230 768 L236 768 C234 730 234 690 234 650 C236 610 238 560 238 500 C240 470 242 440 240 410 Z" fill="{JNS}" stroke="none"/>
    <path d="M200 610 Q214 620 232 612 M204 632 Q218 640 234 632" fill="none" stroke-width="1.4"/>
    <path d="M178 436 C174 452 176 470 182 486" fill="none" stroke-width="1.4"/>
    <path d="M196 744 L206 752 L216 744 L226 752 L236 746" fill="none" stroke-width="1.4"/>
  </g>
  <!-- the shirt at the waist; the jacket in profile, hanging straight; the collar standing and rolling forward -->
  <g {G} stroke="{JKL}">
    <path d="M164 398 L248 400 L248 420 L164 418 Z" fill="{SH}" stroke="{SHL}"/>
    <path d="M188 210 C186 198 190 188 198 184 L210 186 C206 194 206 202 208 210 Z" fill="{JKI}"/>
    <path d="M186 206 C170 212 160 228 158 250 C156 300 160 350 162 404 L250 406 C250 360 252 320 254 288 C258 262 254 236 240 214 L226 204 Z" fill="{JK}"/>
    <path d="M236 214 C248 240 250 266 246 290 C244 320 244 360 244 406 L250 406 C250 360 252 320 254 288 C258 262 254 236 240 214 Z" fill="{JKS}" stroke="none"/>
    <path d="M162 392 L250 394 L250 406 L162 404 Z" fill="{WH}" stroke="{WHL}"/>
    <path d="M239 232 C243 262 241 300 239 330 C239 360 239 380 239 393" fill="none" stroke="{WH}" stroke-width="3"/>
    <path d="M200 262 C202 300 202 350 200 393" fill="none" stroke="{WH}" stroke-width="4.5"/>
    <path d="M222 210 C230 200 236 192 244 184 C234 186 226 190 218 196 Z" fill="{JK}"/>
    <path d="M222 210 C232 218 238 228 240 238 L236 240 C232 230 228 220 220 214 Z" fill="{WH}" stroke="{WHL}" stroke-width="1.8"/>
    <path d="M244 184 C234 186 226 190 218 196" fill="none" stroke="{WH}" stroke-width="2.2"/>
    <path d="M226 262 C230 300 228 340 230 380 M186 300 C188 340 186 370 188 392" fill="none" stroke-width="1.4"/>
  </g>
  <!-- the near arm, hanging: a wide sleeve nearly to the elbow, a gloved fist -->
  <g {G}>
    <path d="{limb(212, 280, 210, 340, 14, 11)}" fill="{SK}" stroke="{SKL}"/>
    <path d="{limb(210, 340, 224, 424, 12, 9)}" fill="{SK}" stroke="{SKL}"/>
    <path d="{limb(216, 344, 228, 422, 5, 4)}" fill="{SKS}" stroke="none"/>
    <path d="M200 214 C214 214 226 226 230 246 L236 296 C222 304 200 304 188 296 L190 250 C190 232 192 220 200 214 Z" fill="{JK}" stroke="{JKL}"/>
    <path d="M216 218 C228 228 232 246 234 262 L236 296 C230 300 224 302 218 302 Z" fill="{JKS}" stroke="none"/>
    <path d="M196 240 C206 246 216 248 226 246 M192 262 C204 268 218 270 232 266" fill="none" stroke="{JKL}" stroke-width="1.4"/>
    <path d="M188 288 C200 296 222 296 236 288 L236 298 C222 306 200 306 188 298 Z" fill="{WH}" stroke="{WHL}"/>
    <path d="M190 298 C202 306 222 306 234 298 L230 296 C220 302 204 302 194 296 Z" fill="{JKD}" stroke="none"/>
    <path d="M212 418 L236 414 L238 428 L214 432 Z" fill="{CF}" stroke="{CPL}"/>
    <path d="M210 428 C206 444 210 460 222 466 C234 468 242 458 240 444 C238 432 232 426 210 428 Z" fill="{GL}" stroke="{GLL}"/>
    <path d="M226 434 L240 438 M228 444 L241 448 M226 454 L238 458" fill="none" stroke="#4a4b58" stroke-width="1.3"/>
  </g>
'''

side = svg(side_body() + side_head(), 'Ash (Kalos), side view facing right, standing; matches the approved front view (ash-kalos.svg).')
(D / 'ash-kalos-side.svg').write_text(side, encoding='utf-8')

# ------------------------------------------------------------------ the back view (standing, arms down)
def back_leg(x0, flip=False):
    pts = 'M146 410 C144 470 148 540 154 610 C158 668 162 720 166 766 L200 766 C200 720 200 668 200 612 C200 552 200 500 200 462 Z'
    return pts

def mirror(d):
    import re
    out, xy = [], 0
    for t in re.findall(r'[A-Za-z]|-?\d+\.?\d*', d):
        if t.isalpha():
            out.append(t); xy = 0
        else:
            v = float(t)
            if xy == 0: v = 400 - v
            out.append(f'{v:g}'); xy ^= 1
    return ' '.join(out)

LEG = 'M146 410 C144 470 148 540 154 610 C158 668 162 720 166 766 L196 766 C196 720 196 668 197 612 C198 552 199 500 200 462 Z'
HEEL = 'M160 756 L198 756 C202 772 202 790 198 802 C190 812 170 812 162 802 C156 790 156 772 160 756 Z'
SLEEVE = 'M130 220 C112 226 104 246 102 270 L100 300 C114 306 136 306 146 298 L142 262 Z'
UPPER = 'M110 296 L138 296 C138 312 136 326 134 340 C126 346 116 346 110 340 C108 326 108 312 110 296 Z'
FORE = 'M110 336 C108 366 108 396 112 424 L134 424 C136 396 136 366 134 336 Z'
CUFFB = 'M110 418 L136 418 L136 432 L110 432 Z'
FIST = 'M106 430 C102 446 106 462 120 468 C134 470 142 460 140 446 C138 434 132 428 106 430 Z'
back = f'''  <g {G}>
    <path d="M146 96 C138 110 136 126 140 142 L120 146 L142 154 L126 166 L148 168 C152 172 156 174 160 174 L158 100 Z" fill="{HR}" stroke="{HRL}"/>
    <path d="{mirror('M146 96 C138 110 136 126 140 142 L120 146 L142 154 L126 166 L148 168 C152 172 156 174 160 174 L158 100 Z')}" fill="{HRS}" stroke="{HRL}"/>
  </g>
  <g {G} stroke="{CPL}">
    <path d="{HEEL}" fill="{SO}"/><path d="{mirror(HEEL)}" fill="{SO}"/>
    <path d="M160 798 C170 806 196 806 206 798 L206 810 C196 816 170 816 160 810 Z" fill="{SOL}" stroke="{WHL}"/>
    <path d="{mirror('M160 798 C170 806 196 806 206 798 L206 810 C196 816 170 816 160 810 Z')}" fill="{SOL}" stroke="{WHL}"/>
    <path d="M176 762 L188 762 L188 790 L176 790 Z M212 762 L224 762 L224 790 L212 790 Z" fill="{GL}" stroke="{GLL}" stroke-width="1.6"/>
  </g>
  <g {G} stroke="{JNL}">
    <path d="{LEG}" fill="{JN}"/><path d="{mirror(LEG)}" fill="{JN}"/>
    <path d="{mirror('M186 476 C190 540 194 600 196 640 C198 690 200 730 200 766 L200 766 C200 720 200 668 200 612 C200 552 200 500 200 462 Z')}" fill="{JNS}" stroke="none"/>
    <path d="M226 470 C232 540 236 600 238 650 C240 700 242 740 244 766 L254 766 C252 720 248 668 246 612 C244 552 244 500 244 462 Z" fill="{JNS}" stroke="none" opacity=".0"/>
    <path d="M144 404 Q200 414 256 404 L256 452 Q228 460 200 466 Q172 460 144 452 Z" fill="{JN}"/>
    <path d="M200 412 L200 466" fill="none" stroke-width="1.6"/>
    <path d="M154 430 L186 432 L184 470 L170 476 L156 470 Z M246 430 L214 432 L216 470 L230 476 L244 470 Z" fill="{JN}" stroke-width="1.6"/>
    <path d="M156 436 L184 438 M244 436 L216 438" fill="none" stroke-width="1.2" stroke-dasharray="3 2"/>
    <path d="M160 612 Q176 620 194 614 M206 614 Q224 620 240 612" fill="none" stroke-width="1.4"/>
    <path d="M168 744 L178 752 L188 744 L198 752 M202 752 L212 744 L222 752 L232 744" fill="none" stroke-width="1.4"/>
  </g>
  <g {G} stroke="{JKL}">
    <path d="M130 396 Q200 408 270 396 L272 418 Q200 428 128 418 Z" fill="{SH}" stroke="{SHL}"/>
    <path d="M182 206 L128 222 C122 236 124 252 132 266 C131 302 129 350 128 398 Q200 410 272 398 C271 350 269 302 268 266 C276 252 278 236 272 222 L218 206 Z" fill="{JK}"/>
    <path d="M232 220 C246 260 252 320 252 404 L272 398 C271 350 269 302 268 266 C276 252 278 236 272 222 Z" fill="{JKS}" stroke="none"/>
    <path d="M182 206 L128 222 M218 206 L272 222 M128 222 C122 236 124 252 132 266 M272 222 C278 236 276 252 268 266" fill="none" stroke-width="1.4"/>
    <path d="M139 270 C139 312 137 356 137 400 M261 270 C261 312 263 356 263 400" fill="none" stroke="{WH}" stroke-width="5"/>
    <path d="M128 388 Q200 400 272 388 L272 398 Q200 410 128 398 Z" fill="{WH}" stroke="{WHL}"/>
    <path d="M176 210 C174 198 176 186 182 178 C194 174 206 174 218 178 C224 186 226 198 224 210 C212 206 188 206 176 210 Z" fill="{JK}"/>
    <path d="M182 178 C194 174 206 174 218 178" fill="none" stroke="{WH}" stroke-width="2.4"/>
    <path d="M160 240 C164 290 164 340 160 384 M240 240 C236 290 236 340 240 384 M184 300 Q200 308 216 300" fill="none" stroke-width="1.4"/>
  </g>
  <g {G}>
    <path d="{UPPER}" fill="{SK}" stroke="{SKL}"/><path d="{mirror(UPPER)}" fill="{SK}" stroke="{SKL}"/>
    <path d="{FORE}" fill="{SK}" stroke="{SKL}"/><path d="{mirror(FORE)}" fill="{SK}" stroke="{SKL}"/>
    <path d="{SLEEVE}" fill="{JK}" stroke="{JKL}"/><path d="{mirror(SLEEVE)}" fill="{JKS}" stroke="{JKL}"/>
    <path d="M102 290 C114 298 134 298 146 290 L146 300 C136 306 114 306 100 300 Z" fill="{WH}" stroke="{WHL}"/>
    <path d="{mirror('M102 290 C114 298 134 298 146 290 L146 300 C136 306 114 306 100 300 Z')}" fill="{WH}" stroke="{WHL}"/>
    <path d="{CUFFB}" fill="{CF}" stroke="{CPL}"/><path d="{mirror(CUFFB)}" fill="{CF}" stroke="{CPL}"/>
    <path d="{FIST}" fill="{GL}" stroke="{GLL}"/><path d="{mirror(FIST)}" fill="{GL}" stroke="{GLL}"/>
  </g>
  <g {G}>
    <path d="M186 166 L214 166 L216 206 C206 212 194 212 184 206 Z" fill="{SK}" stroke="{SKL}"/>
    <path d="M186 166 L214 166 L214 180 C204 184 196 184 186 180 Z" fill="{SKS}" stroke="none"/>
    <path d="M150 126 C140 122 136 136 139 146 C141 153 147 156 151 152 Z" fill="{SK}" stroke="{SKL}"/>
    <path d="{mirror('M150 126 C140 122 136 136 139 146 C141 153 147 156 151 152 Z')}" fill="{SK}" stroke="{SKL}"/>
    <path d="M146 100 C144 76 166 56 200 54 C234 56 256 76 254 100 C256 128 250 150 240 164 L248 176 L232 172 L236 188 L220 176 L214 192 L200 178 L186 192 L180 176 L164 188 L168 172 L152 176 L160 164 C150 150 144 128 146 100 Z" fill="{HR}" stroke="{HRL}"/>
    <path d="M220 70 C244 86 252 120 240 164 L248 176 L232 172 L236 188 L220 176 L214 192 L200 178 C222 150 230 110 220 70 Z" fill="{HRS}" stroke="none"/>
    <path d="M176 120 L186 146 M200 116 L204 148 M224 120 L216 146" fill="none" stroke="{HRH}" stroke-width="1.4"/>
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
(D / 'ash-kalos-back.svg').write_text(svg(back, 'Ash (Kalos), back view, standing with the arms down; matches the approved front view.'), encoding='utf-8')

# ------------------------------------------------------------------ running (side, facing right): body leaning into the
# run, the front knee driven up, the back leg pushing off its toes, arms bent and swinging opposite to the legs, hair and
# jacket hem trailing
def run_shoe(x, y, ang, dark=False):
    return f'    <g transform="translate({x} {y}) rotate({ang}) translate(-226 -784)">\n' + side_shoe(0, dark).replace('<g transform="translate(0 0)">', '<g>') + '    </g>\n'

run = f'''  <!-- the far arm, swinging forward (behind the body): upper arm forward and down, forearm up, the fist ahead of the chest -->
  <g {G}>
    <path d="{limb(226, 238, 256, 300, 13, 11)}" fill="{SKS}" stroke="{SKL}"/>
    <path d="{limb(256, 300, 282, 252, 11, 9)}" fill="{SKS}" stroke="{SKL}"/>
    <path d="M274 236 C288 230 302 238 302 252 C302 264 292 270 282 268 C272 266 268 258 268 248 C268 242 270 238 274 236 Z" fill="{GL}" stroke="{GLL}"/>
    <path d="{limb(276, 262, 286, 266, 8, 8)}" fill="{CF}" stroke="{CPL}"/>
    <path d="{limb(226, 236, 246, 272, 22, 20)}" fill="{JKS}" stroke="{JKL}"/>
  </g>
  <!-- the far leg pushing off behind: thigh down and back, knee bent, the shin out behind, the foot on its toes -->
  <g {G} stroke="{JNL}">
    <path d="M176 420 C178 470 180 520 178 560 C176 572 170 580 162 586 C146 600 128 616 112 632 L96 614 C110 598 126 582 142 568 C150 530 152 480 152 424 Z" fill="{JNS}"/>
  </g>
  <g {G} stroke="{CPL}">
{run_shoe(96, 636, -38, True)}  </g>
  <!-- the seat of the jeans, joining both legs to the body -->
  <g {G} stroke="{JNL}">
    <path d="M150 404 C148 430 150 452 158 470 C176 480 206 478 226 468 L250 420 L236 396 Z" fill="{JN}"/>
  </g>
  <!-- the near leg driving forward: thigh up and forward, knee high, the shin down to a foot about to land -->
  <g {G} stroke="{CPL}">
{run_shoe(258, 640, 18)}  </g>
  <g {G} stroke="{JNL}">
    <path d="M196 412 C222 424 252 442 278 470 C290 482 294 496 290 510 C284 546 276 582 268 620 L238 612 C244 580 252 548 258 524 C238 506 214 486 190 462 Z" fill="{JN}"/>
    <path d="M262 520 C256 556 250 588 244 614 L268 620 C276 582 284 546 290 510 C290 500 288 492 284 486 Z" fill="{JNS}" stroke="none"/>
    <path d="M226 446 C244 460 258 476 270 494 M250 506 Q262 516 280 512" fill="none" stroke-width="1.4"/>
    <path d="M240 596 L250 604 L260 596 L268 604" fill="none" stroke-width="1.4"/>
  </g>
  <!-- the body leaning into the run -->
  <g transform="rotate(12 206 420)">
    <g {G} stroke="{JKL}">
      <path d="M160 398 L248 400 L248 420 L160 418 Z" fill="{SH}" stroke="{SHL}"/>
      <path d="M188 210 C186 198 190 188 198 184 L210 186 C206 194 206 202 208 210 Z" fill="{JKI}"/>
      <path d="M186 206 C170 212 160 228 158 250 C156 300 158 350 154 406 L250 406 C250 360 252 320 254 288 C258 262 254 236 240 214 L226 204 Z" fill="{JK}"/>
      <path d="M154 392 L162 410 L146 414 Z" fill="{JK}"/>
      <path d="M236 214 C248 240 250 266 246 290 C244 320 244 360 244 406 L250 406 C250 360 252 320 254 288 C258 262 254 236 240 214 Z" fill="{JKS}" stroke="none"/>
      <path d="M154 392 L250 394 L250 406 L152 406 Z" fill="{WH}" stroke="{WHL}"/>
      <path d="M239 232 C243 262 241 300 239 330 C239 360 239 380 239 393" fill="none" stroke="{WH}" stroke-width="3"/>
      <path d="M200 262 C202 300 200 350 196 393" fill="none" stroke="{WH}" stroke-width="4.5"/>
      <path d="M222 210 C230 200 236 192 244 184 C234 186 226 190 218 196 Z" fill="{JK}"/>
      <path d="M222 210 C232 218 238 228 240 238 L236 240 C232 230 228 220 220 214 Z" fill="{WH}" stroke="{WHL}" stroke-width="1.8"/>
      <path d="M244 184 C234 186 226 190 218 196" fill="none" stroke="{WH}" stroke-width="2.2"/>
      <path d="M226 262 C230 300 228 340 230 380 M184 300 C184 340 180 370 176 392" fill="none" stroke-width="1.4"/>
    </g>
    <!-- the near arm swinging back: upper arm back and down, forearm back, the fist behind the hip -->
    <g {G}>
      <path d="{limb(204, 236, 172, 314, 14, 11)}" fill="{SK}" stroke="{SKL}"/>
      <path d="{limb(172, 314, 148, 380, 12, 9)}" fill="{SK}" stroke="{SKL}"/>
      <path d="{limb(146, 384, 140, 400, 9, 9)}" fill="{CF}" stroke="{CPL}"/>
      <path d="M126 396 C120 410 126 424 138 428 C150 430 158 422 156 410 C154 400 146 394 126 396 Z" fill="{GL}" stroke="{GLL}"/>
      <path d="{limb(206, 230, 186, 284, 24, 21)}" fill="{JK}" stroke="{JKL}"/>
      <path d="M167 276 L205 290" fill="none" stroke="{WHL}" stroke-width="9"/>
      <path d="M167 276 L205 290" fill="none" stroke="{WH}" stroke-width="6"/>
      <path d="M200 240 C196 252 194 262 192 270 M214 246 C210 258 206 268 202 278" fill="none" stroke="{JKL}" stroke-width="1.4"/>
    </g>
  </g>
  <!-- the head forward with the body, hair trailing -->
  <g transform="translate(34 6) rotate(8 216 180)">
{side_head().replace('<clipPath id="se">', '<clipPath id="re">').replace('url(#se)', 'url(#re)')}
  </g>
'''
(D / 'ash-kalos-run.svg').write_text(svg(run, 'Ash (Kalos), running, side view facing right; matches the approved front view.'), encoding='utf-8')
print('ok')
