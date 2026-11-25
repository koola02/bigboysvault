# Ash's head in a strict 90-degree side view, facing right, full size (owner, 25 Nov 2026: "Put the cap back on" and the
# detailed profile description). Rounded skull, full back of the head; the forehead sloping gently forward to the brow; a
# short compact face; smooth transitions forehead - nose - lips - chin - jaw; a thick dark eyebrow angled down toward the
# nose (energetic); one large horizontal eye with a dark upper lid, a lighter lower lid, a dark iris at its front; a small,
# slightly pointed nose, short bridge, tip projecting, minimal nostril; a small mouth line close under the nose; a smooth
# cheek, the jaw sloping gently back from the lower cheek, a short softly rounded chin; one simple ear between eye and
# nose level. Ash's own cap and short spiky locks. Writes profile_ash.svg.
import pathlib
from hair import lock
D = pathlib.Path(__file__).parent
SK, SKS, SKL = '#f5c9a2', '#e8ab88', '#8a4f3c'
HR, HRS, HRL, HRH = '#2a3044', '#1b1f2e', '#12141e', '#4b5a7e'
CP, CPS, CPL, BL, BLS, WHL = '#e2383a', '#b2234a', '#6a1420', '#dfe3ea', '#b9c0ce', '#6a7390'

def locks(ls, fill, line, w=2.4):  # (w: the line width)
    return ''.join(f'  <path d="{lock(*k)}" fill="{fill}" stroke="{line}" stroke-width="{w}" stroke-linejoin="round"/>\n' for k in ls)

# crown about y 85 (under the cap), chin y 418; eye line about y 294; nose tip about y 338; mouth about y 372
FACE = ('M300 85 C372 85 426 128 444 196 C450 218 455 236 458 252 '          # rounded skull, the forehead sloping gently forward
        'C459 264 457 276 458 286 '                                            # a soft brow, a shallow dip into the short bridge
        'C461 302 468 318 473 330 C476 337 475 344 469 346 '                 # the bridge running straight on to a small soft tip
        'C465 348 461 349 458 351 C459 357 460 362 458 367 '                 # under the nose, the upper lip set back
        'C457 369 455 371 453 372 C455 375 455 379 453 383 '                 # the mouth notch, the lower lip (not emphasised)
        'C452 391 449 398 444 404 C438 412 430 417 419 418 '                 # a small, softly rounded chin, set back
        'C400 420 378 414 358 404 C344 398 333 393 326 388 '                 # the jaw rising smoothly from the chin to below the ear
        'C318 404 300 412 276 412 C190 412 125 350 125 250 C125 150 200 85 300 85 Z')   # the full back of the head
NECK = ('M296 390 C302 440 303 486 299 520 C297 542 295 556 291 572 L412 572 C402 552 397 532 395 510 '
        'C392 480 392 452 394 420 L356 400 L326 384 Z')
EYE = 'M448 272 C452 286 452 302 446 314 C432 316 414 308 404 296 C414 282 430 270 448 272 Z'   # side-on: upright front, corner toward the ear
# the hair is one mass under the cap: round the back of the head, behind the ear, small locks over the top of the ear,
# a sideburn of locks in front of it, a thin band under the cap's edge; its top runs inside the cap so no line shows
HELMET = ('M122 226 C110 262 112 300 126 336 C140 370 176 396 222 406 C248 410 270 410 288 404 '
          'C284 390 280 370 280 350 C278 330 278 312 282 298 '
          'L290 312 L296 292 L306 314 L312 290 L322 306 L328 284 '
          'L334 318 L340 300 L346 342 L351 318 L357 330 '
          'C360 296 366 256 374 218 L454 204 L122 226 Z')
# behind the mass: locks flaring back and drooping (darker), a shorter lighter row over them; roots hidden by the mass
# (many thin locks, overlapping, so the outline is made of locks all the way round - no smooth bowl edge shows)
BACK_LOCKS = [(130, 236, 200, 44, 34, -0.2), (124, 262, 192, 54, 38, -0.25), (124, 290, 184, 60, 38, -0.3), (130, 318, 172, 58, 38, -0.3),
              (142, 344, 160, 54, 36, -0.3), (160, 366, 146, 50, 34, -0.3), (184, 384, 130, 44, 32, -0.28), (212, 396, 116, 38, 30, -0.22),
              (244, 402, 104, 30, 26, -0.18), (272, 402, 96, 22, 22, -0.1)]
MID_LOCKS = [(128, 276, 188, 40, 28, -0.25), (130, 304, 178, 42, 28, -0.3), (138, 332, 166, 40, 28, -0.3), (152, 356, 152, 36, 26, -0.3),
             (172, 376, 138, 32, 24, -0.28), (198, 390, 122, 28, 22, -0.2), (228, 400, 110, 22, 20, -0.15)]
# bangs from under the cap's front edge (roots hidden by the cap), the front one poking forward under the bill
BANGS = [(396, 206, 92, 40, 24, 0.12), (412, 205, 84, 42, 24, -0.12), (428, 204, 74, 40, 22, 0.14), (442, 203, 60, 36, 20, -0.1), (452, 203, 40, 28, 16, 0.05)]
CROWN = 'M118 236 C110 150 190 62 300 58 C394 56 448 118 458 206 C380 214 220 224 118 236 Z'   # bigger than the skull all round
ARCH = 'M440 214 C438 166 424 124 396 94'
def head(k=1.0, neck=True, uid=''):
    """The approved head as markup (no svg root): `k` thickens the lines (for drawing it small), `neck` adds the
    neck and its shadows, `uid` keeps the clip ids apart when a page holds two heads."""
    w = lambda x: f'{x * k:g}'
    nk = f'''  <path d="{NECK}" fill="{SK}" stroke="{SKL}" stroke-width="{w(3)}" stroke-linejoin="round"/>
  <path d="M300 404 C318 412 340 416 366 418 L394 421 L393 444 C360 448 326 440 302 424 Z" fill="{SKS}"/>
  <path d="M322 420 C338 452 354 486 372 520" fill="none" stroke="{SKL}" stroke-width="{w(2)}" stroke-linecap="round"/>
''' if neck else ''
    return nk + f'''  <path d="{FACE}" fill="{SK}" stroke="{SKL}" stroke-width="{w(3)}" stroke-linejoin="round"/>
  <path d="M324 386 C342 400 370 409 392 413 C404 415 412 416 418 416 C408 420 390 420 372 415 C352 409 336 400 322 392 Z" fill="{SKS}"/>
  <path d="M352 226 C390 220 428 214 452 214 L455 236 C430 234 400 240 356 250 Z" fill="{SKS}"/>
  <!-- the ear, between eye and nose level, simple; then the hair over its top -->
  <path d="M302 284 C288 282 280 298 282 318 C284 338 294 352 308 350 C316 348 320 340 320 328 C320 302 314 286 302 284 Z" fill="{SK}" stroke="{SKL}" stroke-width="{w(3)}"/>
  <path d="M302 300 C294 308 294 328 302 338" fill="none" stroke="{SKL}" stroke-width="{w(2.2)}" stroke-linecap="round"/>
  <path d="M282 336 C290 356 306 366 322 380 C328 386 330 392 326 398 C316 406 302 410 288 408 L282 400 Z" fill="{SKS}"/>
  <path d="{HELMET}" fill="none" stroke="{HRL}" stroke-width="{w(6)}" stroke-linejoin="round"/>
{locks(BACK_LOCKS, HRS, HRL, w(2.4))}{locks(MID_LOCKS, HR, HRL, w(2.4))}  <path d="{HELMET}" fill="{HR}" stroke="none"/>
  <path d="M118 236 L458 206 L456 218 C380 224 230 236 126 250 Z" fill="{HRS}"/>
  <path d="M150 300 C156 344 186 382 240 404 C214 404 180 388 160 360 C146 338 144 318 150 300 Z" fill="{HRS}"/>
  <path d="M196 254 C184 280 180 306 184 334 M240 252 C230 276 226 300 230 326 M342 236 L336 276" fill="none" stroke="{HRH}" stroke-width="{w(3)}" stroke-linecap="round"/>
{locks(BANGS, HR, HRL, w(2.4))}  <clipPath id="{uid}eye"><path d="{EYE}"/></clipPath>
  <path d="{EYE}" fill="#fbfbff"/>
  <g clip-path="url(#{uid}eye)"><rect x="400" y="266" width="56" height="12" fill="#dde2f0"/><ellipse cx="441" cy="295" rx="9" ry="19" fill="#4a2a14"/><ellipse cx="442" cy="305" rx="7" ry="9" fill="#7a4a26"/><ellipse cx="443" cy="294" rx="4.5" ry="12" fill="#140a04"/><ellipse cx="438" cy="285" rx="3" ry="4.6" fill="#fbfbff"/><circle cx="445" cy="306" r="1.8" fill="#fbfbff"/></g>
  <path d="M398 298 C410 280 430 266 452 268 L451 277 C432 274 416 284 405 298 Z" fill="{HRL}"/>
  <path d="M404 294 L388 300 L405 302 Z" fill="{HRL}"/>
  <path d="M418 311 Q432 317 445 314" fill="none" stroke="{SKL}" stroke-width="{w(2)}" stroke-linecap="round"/>
  <path d="M402 238 C420 240 440 246 456 252 L453 262 C438 257 420 251 404 248 Z" fill="{HR}" stroke="{HRL}" stroke-width="{w(1.6)}" stroke-linejoin="round"/>
  <path d="M396 332 L406 330 L398 338 L408 336" fill="none" stroke="#c98c6e" stroke-width="{w(2.4)}" stroke-linecap="round" stroke-linejoin="round"/>
  <ellipse cx="408" cy="354" rx="18" ry="7" fill="#f4a3a0" opacity=".32"/>
  <path d="M466 340 Q462 343 464 346" fill="none" stroke="{SKL}" stroke-width="{w(2)}" stroke-linecap="round"/>
  <path d="M453 372 L440 374 Q437 373 436 370" fill="none" stroke="#6e3a2c" stroke-width="{w(2.6)}" stroke-linecap="round" stroke-linejoin="round"/>
  <!-- the cap: the crown covers the whole top and back of the skull; the white arch seen edge-on along the front of the
       crown; the strap opening at the back; the bill forward -->
  <clipPath id="{uid}crown"><path d="{CROWN}"/></clipPath>
  <g stroke="{CPL}" stroke-width="{w(3)}" stroke-linejoin="round" stroke-linecap="round">
    <path d="{CROWN}" fill="{CP}"/>
    <path d="M118 236 C112 170 150 104 216 76 C180 114 166 168 170 230 Z" fill="{CPS}" stroke="none"/>
    <g clip-path="url(#{uid}crown)"><path d="{ARCH}" fill="none" stroke="{WHL}" stroke-width="18"/><path d="{ARCH}" fill="none" stroke="#f3f3f6" stroke-width="13"/></g>
    <path d="M300 60 C338 98 356 150 360 216" fill="none" stroke-width="{w(2)}"/>
    <path d="M134 233 C134 219 142 211 152 211 C162 211 168 219 168 230 Z" fill="{HR}" stroke-width="{w(2.4)}"/>
    <circle cx="300" cy="58" r="8" fill="{CP}"/>
    <path d="M440 200 C490 196 540 202 576 216 C580 226 572 234 560 230 C520 220 480 216 440 216 Z" fill="{BL}" stroke="{WHL}"/>
    <path d="M440 216 C480 216 520 220 560 230 C552 238 540 238 528 236 C500 230 470 226 440 226 Z" fill="{BLS}" stroke="{WHL}" stroke-width="{w(2.4)}"/>
  </g>
'''

svg = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 540" width="640" height="540">\n'
       '  <rect width="640" height="540" fill="#f4f6f9"/>\n' + head() + '</svg>\n')
if __name__ == '__main__':
    (D / 'profile_ash.svg').write_text(svg, encoding='utf-8')
    print('ok')
