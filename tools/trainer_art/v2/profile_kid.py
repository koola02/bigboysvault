# A clean anime side profile of a 10-year-old (owner, 25 Nov 2026), facing right, full size: the study the side views
# are built from. Youthful rounded head, smooth curved forehead, soft full cheek, short gently tapered face, small rounded
# chin, soft jaw with no corners; a small nose with a short bridge and a slightly protruding tip; a small mouth close to
# the nose with hardly any lip; a large eye with a clear upper lid and iris seen from the side. Writes profile_kid.svg.
import pathlib
from hair import lock
D = pathlib.Path(__file__).parent
SK, SKS, SKL = '#f5c9a2', '#e8ab88', '#8a4f3c'
HR, HRS, HRL, HRH = '#2a3044', '#1b1f2e', '#12141e', '#4b5a7e'

def locks(ls, fill, line, w=2.2):
    return ''.join(f'  <path d="{lock(*k)}" fill="{fill}" stroke="{line}" stroke-width="{w}" stroke-linejoin="round"/>\n' for k in ls)

# crown y 85, chin y 446 (head height 361); the cranium a big circle centred about (300, 250)
FACE = ('M300 85 C380 85 440 140 452 215 C455 232 458 244 458 252 C456 262 452 272 452 284 '
        'C455 306 466 326 476 342 C481 348 480 354 474 356 C468 358 463 358 460 360 '
        'C462 365 464 370 463 374 C461 379 459 381 456 383 C459 387 461 391 461 396 '
        'C460 406 458 414 455 421 C452 433 444 442 430 447 C410 452 382 446 360 434 '
        'C344 424 332 408 326 388 C318 404 300 412 276 412 C190 412 125 350 125 250 C125 150 200 85 300 85 Z')
NECK = ('M298 400 C302 440 303 486 299 520 C297 542 295 556 291 572 L412 572 C402 552 397 532 395 510 '
        'C393 486 394 462 398 444 L362 434 Z')
HAIR_BACK = [(250, 392, 118, 46, 30, 0.3), (214, 380, 128, 48, 30, -0.3), (180, 360, 140, 46, 28, 0.3), (296, 400, 104, 34, 24, -0.2)]
HAIR = ('M446 166 C440 120 386 70 300 70 C200 72 114 138 114 248 C114 322 152 380 214 404 C240 412 268 414 292 410 '
        'C290 390 288 370 292 350 L316 300 C330 318 338 336 340 352 L352 344 C348 300 346 262 352 232 C386 210 420 190 446 166 Z')
HAIR_FRONT = [(352, 236, 96, 112, 30, 0.18), (366, 228, 92, 86, 26, -0.15),                 # in front of the ear, hanging
              (400, 184, 84, 44, 28, 0.2), (416, 176, 74, 38, 26, -0.18), (430, 170, 64, 30, 22, 0.2), (440, 168, 56, 20, 16, -0.1)]  # bangs
svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" width="600" height="600">
  <rect width="600" height="600" fill="#f4f6f9"/>
{locks(HAIR_BACK, HRS, HRL)}  <path d="{NECK}" fill="{SK}" stroke="{SKL}" stroke-width="3" stroke-linejoin="round"/>
  <path d="M300 404 C318 426 340 440 370 445 L399 446 L397 470 C360 474 326 460 302 434 Z" fill="{SKS}"/>
  <path d="M322 420 C338 452 354 486 372 520" fill="none" stroke="{SKL}" stroke-width="2" stroke-linecap="round"/>
  <path d="{FACE}" fill="{SK}" stroke="{SKL}" stroke-width="3" stroke-linejoin="round"/>
  <path d="M338 404 C352 424 372 436 396 440 C414 444 428 444 438 440 C424 450 400 452 378 446 C360 440 346 428 338 414 Z" fill="{SKS}"/>
  <path d="{HAIR}" fill="{HR}" stroke="{HRL}" stroke-width="3" stroke-linejoin="round"/>
  <path d="M160 260 C162 320 196 372 252 396 C226 396 190 380 166 346 C148 318 146 288 160 260 Z" fill="{HRS}"/>
  <path d="M206 120 C186 150 178 186 180 224 M250 98 C236 128 230 160 232 196" fill="none" stroke="{HRH}" stroke-width="3" stroke-linecap="round"/>
  <path d="M302 282 C288 280 280 296 282 316 C284 336 294 350 308 348 C316 346 320 338 320 326 C320 300 314 284 302 282 Z" fill="{SK}" stroke="{SKL}" stroke-width="3"/>
  <path d="M302 298 C294 306 294 326 302 336" fill="none" stroke="{SKL}" stroke-width="2.2" stroke-linecap="round"/>
  <path d="M284 330 C288 346 298 352 310 350 L312 360 C296 362 286 352 282 340 Z" fill="{SKS}"/>
{locks(HAIR_FRONT, HR, HRL)}  <path d="M370 240 L362 300 M408 190 L402 212" fill="none" stroke="{HRH}" stroke-width="2.4" stroke-linecap="round"/>
  <clipPath id="eye"><path d="M436 262 C443 270 447 286 447 302 C447 318 443 330 437 336 C428 339 418 336 412 328 C407 312 407 286 412 272 C419 263 428 260 436 262 Z"/></clipPath>
  <path d="M436 262 C443 270 447 286 447 302 C447 318 443 330 437 336 C428 339 418 336 412 328 C407 312 407 286 412 272 C419 263 428 260 436 262 Z" fill="#fbfbff"/>
  <g clip-path="url(#eye)"><rect x="404" y="258" width="50" height="16" fill="#dde2f0"/><ellipse cx="433" cy="303" rx="12" ry="31" fill="#6b3f22"/><ellipse cx="433" cy="318" rx="9.5" ry="14" fill="#a8703f"/><rect x="418" y="262" width="30" height="13" fill="#2d170a"/><ellipse cx="435" cy="305" rx="5.6" ry="17" fill="#1e0f06"/><ellipse cx="429" cy="287" rx="4" ry="6" fill="#fbfbff"/><circle cx="438" cy="322" r="2.4" fill="#fbfbff"/></g>
  <path d="M404 274 C416 256 438 252 452 262 L450 271 C438 263 420 265 410 282 Z" fill="{HRL}"/>
  <path d="M404 274 L391 282 L406 281 Z" fill="{HRL}"/>
  <path d="M414 334 Q426 340 438 334" fill="none" stroke="{SKL}" stroke-width="2.2" stroke-linecap="round"/>
  <path d="M414 236 C426 230 440 230 452 236 L450 243 C438 238 426 238 415 243 Z" fill="{HR}" stroke="{HRL}" stroke-width="1.6"/>
  <ellipse cx="412" cy="378" rx="20" ry="8" fill="#f4a3a0" opacity=".35"/>
  <path d="M466 351 Q462 354 464 357" fill="none" stroke="{SKL}" stroke-width="2" stroke-linecap="round"/>
  <path d="M456 383 L447 384" fill="none" stroke="{SKL}" stroke-width="2.4" stroke-linecap="round"/>
</svg>
'''
(D / 'profile_kid.svg').write_text(svg, encoding='utf-8')
print('ok')
