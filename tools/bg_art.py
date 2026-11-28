"""The site's background artwork on the navy page (the owner, 28 Nov 2026: "Back to original navy blue background color -
apply the new artwork on the background"; earlier: "More solid and creative ... less subtle"). One composition from the
four proposals: oversized Poké Ball geometry (A), card fans and binder pages (B), energy marks (C), badge gems, rarity
marks and grading-ruler ticks (D). Light steel blue, violet and silver lines with soft solid fills, on #0e1630."""
import pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent))
import bg_shapes as m
OUT = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else pathlib.Path(__file__).parent.parent / 'static' / 'img' / 'bg'
STEEL, VIOLET, SILVER, ICE = '#7f9fd4', '#9d8fd6', '#c3cad9', '#a9c4f5'

def art(w, h, wide):
    s = 1 if wide else .58
    b = []
    # A: two oversized balls cropped at the edges, each with a soft solid top half
    b += [m.ball_fill(w*1.0, h*0.07, 560*s, STEEL, .07), m.ball(w*1.0, h*0.07, 560*s, ICE, .16, 2.6*s)]
    b += [m.ball_fill(w*0.0, h*0.60, 420*s, VIOLET, .06, rot=-14), m.ball(w*0.0, h*0.60, 420*s, VIOLET, .16, 2.2*s, rot=-14)]
    b += [m.ball(w*0.93, h*0.88, 230*s, STEEL, .14, 1.8*s, rot=22)]
    # B: a fan of cards (one solid), binder pages
    for i, (rot, col) in enumerate([(-16, STEEL), (-4, ICE), (9, VIOLET)]):
        b.append(m.card(w*0.015 + i*16*s, h*0.13 + i*8*s, 220*s, col, .17, 1.8, rot=rot))
    b.append(m.card_fill(w*0.03, h*0.14, 220*s, STEEL, .07, rot=-4))
    b.append(m.binder(w*0.80, h*0.36, 96*s, 3, 3, ICE, .13, 1.6))
    b.append(m.binder(w*0.02, h*0.86, 84*s, 3, 2, STEEL, .12, 1.5, rot=-8))
    b.append(m.card(w*0.86, h*0.66, 180*s, SILVER, .15, 1.6, rot=12))
    b.append(m.card_fill(w*0.865, h*0.665, 180*s, VIOLET, .06, rot=12))
    # C: energy marks
    for (x, y, k, c, r) in [(.20, .33, 'flame', STEEL, 58), (.92, .25, 'drop', ICE, 52), (.08, .44, 'leaf', VIOLET, 46),
                            (.95, .56, 'bolt', STEEL, 50), (.22, .76, 'eye', ICE, 44), (.78, .97, 'moon', VIOLET, 46)]:
        b.append(m.energy(w*x, h*y, r*s, k, c, .17, 1.8))
    # D: badge gems, rarity marks, grading-ruler ticks along the edges
    for (x, y, r, n, c) in [(.90, .14, 70, 8, SILVER), (.13, .03, 56, 6, ICE), (.85, .78, 48, 5, VIOLET), (.17, .55, 60, 8, STEEL)]:
        b.append(m.badge(w*x, h*y, r*s, n, c, .18, 1.6, .2))
    for (x, y, k, c) in [(.26, .08, 'star', ICE), (.80, .30, 'diamond', VIOLET), (.10, .30, 'dot', SILVER), (.88, .48, 'star', STEEL),
                         (.30, .62, 'diamond', ICE), (.72, .84, 'star', SILVER), (.12, .95, 'dot', VIOLET)]:
        b.append(m.rarity(w*x, h*y, 22*s, k, c, .22))
    ticks = ''.join(f'M{w*0.004:.1f} {h*y/120:.1f}H{w*0.004 + (16 if y % 6 == 0 else 8):.1f}' for y in range(0, 120))
    ticks += ''.join(f'M{w*0.996:.1f} {h*y/120:.1f}H{w*0.996 - (16 if y % 6 == 0 else 8):.1f}' for y in range(0, 120))
    b.append(f'<path d="{ticks}" stroke="{SILVER}" stroke-width="1.2" opacity=".22"/>')
    return m.svg(w, h, b)

OUT.mkdir(parents=True, exist_ok=True)
(OUT / 'art-wide.svg').write_text(art(1600, 2600, True), encoding='utf-8')
(OUT / 'art-narrow.svg').write_text(art(800, 1800, False), encoding='utf-8')
print('ok')
