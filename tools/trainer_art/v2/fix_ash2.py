# Ash, second pass (owner: mouth not down to the chin; his own skin colour; anime shapes for hips, thighs, knees, legs,
# feet and arms), checked against QC.md.
import pathlib, re
p = pathlib.Path(__file__).parent / 'ash-kalos.svg'
s = p.read_text(encoding='utf-8')
def rep(o, n, count=1):
    global s
    assert s.count(o) == count, (s.count(o), o[:80]); s = s.replace(o, n)

# his own skin: warm peach-tan; its shadow a pinkish-orange shift
s = s.replace('#f9d9c0', '#f5c9a2').replace('#e8a998', '#e3a07f').replace('#eab1a0', '#e7a888')

# the mouth inside the lower face: nose up a touch, the open laugh well above the chin (chin 184)
rep('<path d="M201 152 L203.5 156 L199 157" fill="none" stroke="#b9765c" stroke-width="1.4"/>',
    '<path d="M201 148 L203.5 152 L199 153" fill="none" stroke="#b9765c" stroke-width="1.4"/>')
rep('<path d="M177 161 C181 188 219 188 223 161 C208 166 192 166 177 161 Z" fill="#7a2a2c" stroke="#6a1c22" stroke-width="2"/>',
    '<path d="M180 157 C183 177 217 177 220 157 C207 161 193 161 180 157 Z" fill="#7a2a2c" stroke="#6a1c22" stroke-width="2"/>')
rep('<path d="M178 161.6 C192 166 208 166 222 161.6 L221 165.5 C208 169 192 169 179 165.5 Z" fill="#fbfbff"/>',
    '<path d="M181 157.6 C193 161 207 161 219 157.6 L218 161 C207 163.5 193 163.5 182 161 Z" fill="#fbfbff"/>')
rep('<path d="M188 177 Q200 185 212 177 Q200 171 188 177 Z" fill="#e98a86"/>',
    '<path d="M190 170 Q200 176 210 170 Q200 165 190 170 Z" fill="#e98a86"/>')

# the raised arm: shoulder bump, upper arm, slimmer elbow, forearm wide near the elbow tapering to the wrist
rep('<path d="M-19 58 L19 58 C18 74 17 88 16 102 C10 108 -10 108 -16 102 C-17 88 -18 74 -19 58 Z" fill="#f5c9a2" stroke="#8a4f3c"/>',
    '<path d="M-20 58 C-22 72 -19 88 -14 102 C-8 107 8 107 14 102 C19 88 22 72 20 58 Z" fill="#f5c9a2" stroke="#8a4f3c"/>')
rep('<path d="M-17 -6 C-18 28 -16 58 -14 84 L14 84 C16 58 18 28 17 -6 Z" fill="#f5c9a2" stroke="#8a4f3c"/>',
    '<path d="M-15 -6 C-21 14 -19 46 -12 84 L12 84 C19 46 21 14 15 -6 Z" fill="#f5c9a2" stroke="#8a4f3c"/>')
# the Poké Ball arm: the same shapes
rep('<path d="M268 280 L306 280 C310 298 314 314 316 332 C308 342 294 344 284 340 C280 320 274 300 268 280 Z" fill="#f5c9a2" stroke="#8a4f3c"/>',
    '<path d="M268 280 L306 280 C312 296 316 314 314 332 C306 342 294 344 286 340 C278 322 270 300 268 280 Z" fill="#f5c9a2" stroke="#8a4f3c"/>')
rep('<path d="M284 340 C292 310 300 276 306 244 L334 250 C330 282 322 312 314 336 C306 346 290 348 284 340 Z" fill="#f5c9a2" stroke="#8a4f3c"/>',
    '<path d="M286 340 C286 314 298 282 308 246 L332 252 C330 282 326 312 316 336 C308 346 292 348 286 340 Z" fill="#f5c9a2" stroke="#8a4f3c"/>')

# legs: anime shapes inside roomy jeans: full thigh at the hip, tapering to a knee notch, a calf curve, a narrow ankle;
# the free leg bent at the knee
i = s.index('  <!-- legs: roomy jeans on narrower hips')
j = s.index('  <!-- sneakers: the standing foot forward')
s = s[:i] + '''  <!-- legs: anime shapes in roomy jeans: thigh full at the hip, tapering to a knee notch, a calf curve, a narrow
       ankle; weight on our-left leg (its foot under his head), the free leg bent with the foot turned out -->
  <g stroke="#26355a" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">
    <path d="M144 414 C134 446 134 488 142 530 C148 566 156 596 158 616 C155 640 153 662 157 690 C161 716 169 740 172 770 L212 770 C210 744 207 720 206 690 C206 664 204 640 200 620 C203 600 201 570 200 540 C202 510 204 486 204 462 Z" fill="#5a77a2"/>
    <path d="M204 462 C214 500 224 540 236 590 C238 600 241 610 240 620 C242 652 250 690 260 728 C264 744 266 756 268 768 L306 762 C300 742 296 718 294 690 C292 662 291 638 289 614 C288 604 291 594 289 582 C286 520 278 460 262 414 Z" fill="#5a77a2"/>
    <path d="M186 474 C190 530 194 580 196 620 C194 650 196 690 200 730 C202 748 204 760 204 770 L212 770 C210 744 207 720 206 690 C206 664 204 640 200 620 C203 600 201 570 200 540 C202 510 204 486 204 462 Z" fill="#3f5284" stroke="none"/>
    <path d="M250 470 C262 530 270 580 274 612 C276 650 284 700 294 740 C296 750 298 758 300 763 L306 762 C300 742 296 718 294 690 C292 662 291 638 289 614 C288 604 291 594 289 582 C286 520 278 460 262 414 Z" fill="#3f5284" stroke="none"/>
    <path d="M142 398 Q200 406 262 404 L262 452 Q232 460 204 468 Q172 458 144 448 Z" fill="#5a77a2"/>
    <path d="M236 410 Q252 408 262 404 L262 452 Q250 456 240 460 Z" fill="#3f5284" stroke="none"/>
    <path d="M204 440 L204 478" fill="none" stroke-width="1.4"/>
    <path d="M158 612 Q168 620 178 616 M240 614 Q252 624 266 620" fill="none" stroke-width="1.4"/>
    <path d="M214 490 Q232 536 238 584 M244 600 Q258 594 272 598" fill="none" stroke-width="1.4"/>
    <path d="M150 500 Q158 520 156 542" fill="none" stroke-width="1.4"/>
    <path d="M172 750 L184 758 L196 750 L208 756 M264 746 L276 754 L288 746 L300 752" fill="none" stroke-width="1.4"/>
  </g>
''' + s[j:]
p.write_text(s, encoding='utf-8')
print('ok')
