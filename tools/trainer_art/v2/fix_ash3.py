# Ash, third pass (owner: real creases on the jacket from the neck to the hem and on the trousers; loose trousers that
# hang rather than look chubby; Ash's own neckline). Checked against QC.md.
import pathlib
p = pathlib.Path(__file__).parent / 'ash-kalos.svg'
s = p.read_text(encoding='utf-8')
def rep(o, n):
    global s
    assert s.count(o) == 1, (s.count(o), o[:80]); s = s.replace(o, n)

# ---- the collar: tall, blue outside, white inside, close round the neck, open at the front over the black shirt
rep('''    <path d="M182 206 C176 214 180 228 190 236 L197 232 C195 222 195 212 197 200 C191 198 186 200 182 206 Z" fill="#eef1f8" stroke="#6a7390"/>
    <path d="M218 206 C224 214 220 228 210 236 L203 232 C205 222 205 212 203 200 C209 198 214 200 218 206 Z" fill="#eef1f8" stroke="#6a7390"/>
    <path d="M197 204 L203 204 L203 232 L197 232 Z" fill="#2b2b35" stroke="none"/>''',
'''    <path d="M182 190 C190 186 210 186 218 190 L220 212 L180 212 Z" fill="#eef1f8" stroke="#6a7390" stroke-width="2"/>
    <path d="M190 204 L210 204 L200 236 Z" fill="#2b2b35" stroke="#15151b" stroke-width="2"/>
    <path d="M176 220 C170 208 170 194 176 182 C182 184 188 186 192 188 C188 198 190 214 198 234 L190 236 C184 232 179 226 176 220 Z" fill="#2f6ad0"/>
    <path d="M224 220 C230 208 230 194 224 182 C218 184 212 186 208 188 C212 198 210 214 202 234 L210 236 C216 232 221 226 224 220 Z" fill="#2447a8"/>
    <path d="M192 188 C188 198 190 214 198 234 M208 188 C212 198 210 214 202 234" fill="none" stroke="#eef1f8" stroke-width="3"/>
    <path d="M176 182 C182 184 188 186 192 188 M224 182 C218 184 212 186 208 188" fill="none" stroke="#142a66" stroke-width="2"/>''')

# ---- jacket creases from the neckline to the hem (drawn before the sleeves): chest folds from the shoulders, pull folds
# from the raised arm's armpit, bunching at the waist and hem; each fold a line with a hard shadow sliver beside it
rep('''    <path d="M146 262 Q160 272 178 266 M222 266 Q240 272 254 262" fill="none" stroke-width="1.4"/>
    <path d="M150 340 Q158 370 154 396 M248 340 Q244 370 248 394" fill="none" stroke-width="1.4"/>''',
'''    <g fill="#2447a8" stroke="none">
      <path d="M140 240 C154 250 168 254 184 250 C170 258 154 256 140 246 Z"/>
      <path d="M216 250 C232 256 248 252 262 240 L264 246 C250 258 232 260 216 254 Z"/>
      <path d="M122 268 C140 286 158 298 180 304 C160 304 140 292 124 278 Z"/>
      <path d="M126 292 C140 308 152 318 170 324 C152 326 138 316 128 302 Z"/>
      <path d="M132 316 C142 326 150 334 162 338 C148 340 140 332 134 324 Z"/>
      <path d="M150 368 C158 378 160 388 156 400 L150 400 C154 390 152 378 146 370 Z"/>
      <path d="M176 376 C180 386 180 394 176 404 L170 404 C174 394 174 386 172 378 Z"/>
      <path d="M232 380 C228 388 228 396 232 404 L238 404 C234 396 234 388 236 380 Z"/>
      <path d="M260 366 C254 378 254 390 258 400 L264 400 C260 390 260 378 264 368 Z"/>
    </g>
    <path d="M140 240 C154 250 168 254 184 250 M216 250 C232 256 248 252 262 240" fill="none" stroke-width="1.4"/>
    <path d="M122 268 C140 286 158 298 180 304 M126 292 C140 308 152 318 170 324 M132 316 C142 326 150 334 162 338" fill="none" stroke-width="1.4"/>
    <path d="M146 370 C152 378 154 390 150 400 M172 378 C176 386 176 394 170 404 M236 380 C232 388 232 396 238 404 M264 368 C258 378 258 390 264 400" fill="none" stroke-width="1.4"/>
    <path d="M228 290 C236 300 240 314 240 330" fill="none" stroke-width="1.4"/>''')

# folds on the Poké Ball arm's sleeve (spiral) and under the raised arm's sleeve
rep('''    <path d="M288 228 C300 238 306 250 308 262 L310 276 C302 278 296 280 290 280 Z" fill="#2447a8" stroke="none"/>''',
'''    <path d="M288 228 C300 238 306 250 308 262 L310 276 C302 278 296 280 290 280 Z" fill="#2447a8" stroke="none"/>
    <path d="M272 236 C282 242 290 252 292 262 M268 250 C276 256 282 262 284 270" fill="none" stroke="#142a66" stroke-width="1.4"/>''')
rep('''    <path d="M6 -6 C12 20 14 40 16 54 L22 54 C24 40 26 20 24 -6 Z" fill="#2447a8" stroke="none"/>''',
'''    <path d="M6 -6 C12 20 14 40 16 54 L22 54 C24 40 26 20 24 -6 Z" fill="#2447a8" stroke="none"/>
    <path d="M-20 10 C-10 18 0 20 10 16 M-18 28 C-8 34 4 34 14 30" fill="none" stroke="#142a66" stroke-width="1.4"/>''')

# ---- trousers: loose, hanging nearly straight from the hip; the shape told by folds, not bulges
i = s.index('  <!-- legs: anime shapes in roomy jeans')
j = s.index('  <!-- sneakers: the standing foot forward')
s = s[:i] + '''  <!-- legs: loose jeans hanging nearly straight from the hip; the legs' shape told by folds: drape lines, half-lock
       folds at the knees, pull folds from the crotch to the bent knee, zigzag folds over the shoes -->
  <g stroke="#26355a" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">
    <path d="M144 414 C142 470 146 540 152 610 C156 668 162 720 166 766 L214 766 C212 720 210 668 208 612 C206 552 204 500 204 462 Z" fill="#5a77a2"/>
    <path d="M204 462 C218 512 232 568 240 620 C248 670 256 720 262 766 L306 760 C300 704 294 648 288 594 C282 532 274 470 262 414 Z" fill="#5a77a2"/>
    <g fill="#3f5284" stroke="none">
      <path d="M190 476 C194 540 196 600 198 640 C200 690 202 730 204 766 L214 766 C212 720 210 668 208 612 C206 552 204 500 204 462 Z"/>
      <path d="M264 470 C272 530 278 590 282 640 C288 690 294 730 298 761 L306 760 C300 704 294 648 288 594 C282 532 274 470 262 414 Z"/>
      <path d="M156 598 C168 608 180 610 194 604 C180 616 166 614 156 606 Z"/>
      <path d="M160 622 C172 630 184 632 198 626 C184 638 170 636 160 630 Z"/>
      <path d="M214 490 C228 516 238 544 246 574 C236 552 226 528 212 504 Z"/>
      <path d="M226 520 C236 540 244 560 252 584 C242 568 234 550 224 534 Z"/>
      <path d="M244 610 C258 620 270 620 286 612 C272 626 256 626 244 618 Z"/>
      <path d="M170 740 L178 748 L188 740 L196 748 L206 740 L210 750 L170 752 Z"/>
      <path d="M262 740 L272 748 L282 740 L292 748 L302 740 L304 752 L262 754 Z"/>
    </g>
    <path d="M142 398 Q200 406 262 404 L262 452 Q232 460 204 468 Q172 458 144 448 Z" fill="#5a77a2"/>
    <path d="M236 410 Q252 408 262 404 L262 452 Q250 456 240 460 Z" fill="#3f5284" stroke="none"/>
    <path d="M204 440 L204 478" fill="none" stroke-width="1.4"/>
    <g fill="none" stroke-width="1.4">
      <path d="M170 480 C174 530 176 570 174 600 M180 650 C182 690 184 720 184 744"/>
      <path d="M156 598 C168 608 180 610 194 604 M160 622 C172 630 184 632 198 626"/>
      <path d="M214 490 C228 516 238 544 246 574 M226 520 C236 540 244 560 252 584"/>
      <path d="M244 610 C258 620 270 620 286 612 M270 650 C276 690 282 720 286 744"/>
      <path d="M168 742 L178 750 L188 742 L196 750 L206 742 M262 742 L272 750 L282 742 L292 750 L302 742"/>
    </g>
  </g>
''' + s[j:]
p.write_text(s, encoding='utf-8')
print('ok')
