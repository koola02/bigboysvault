"""Release 46: the approved C1 design's pavilion and viewing deck as game pictures (tools/map_art/hill_c1.py draws them at
two picture pixels a map pixel; here doubled to the game's four). Run: python tools/map_art/c1_sprites.py <out.html>
then node tools/map_art/lrt_render.mjs <out.html> <dir>."""
import pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from hill_c1 import DEFS, pavilion, deck

def svg(id_, w, h, body):
    return f'<svg id="{id_}" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="{w*2}" height="{h*2}" viewBox="0 0 {w} {h}">{DEFS}{body}</svg>'

if __name__ == '__main__':
    parts = [svg('x_c1_pavilion', 180, 184, pavilion(90, 162)), svg('x_c1_deck', 236, 132, deck(4, 20, 224, 77))]
    open(sys.argv[1], 'w', encoding='utf-8').write('<!doctype html><html><body style="margin:0;background:transparent">' + ''.join(parts) + '</body></html>')
    print('ok')
