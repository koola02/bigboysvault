# The buildings the towns are missing (the owner, 26 Nov 2026: "Create a gym and arena and missing required buildings
# design first for those regions that dont have them yet"): Region 7's and Region 8's gym, arena, Tool Shop and Training
# Center, and the Training Centers of Regions 2 to 5. A sheet for approval (rendered by lrt_sheet.mjs).
#   python missing_sheet.py <work dir>
import sys, json, pathlib
from props import DEFS
from props2 import DEFS2
import props6 as P6
import buildings as A
A.DOOR_AT = lambda w: (w // 2 + 0.5) / w
import buildings_e as E
import grand as GR
from lrt import ash

ITEMS = [('Region 7 · Dunespire Gym', lambda: GR.gym_dune(9), 'desert_sand'), ('Region 7 · Mirage Arena', lambda: GR.arena_dune(13, 6), 'desert_sand'),
         ('Region 7 · Poké Tool Shop', lambda: E.toolshop(6, 'dune'), 'desert_sand'), ('Region 7 · Training Center', lambda: E.training_center('dune'), 'desert_sand'),
         ('Region 8 · Skyhalo Gym', lambda: GR.gym_halo(9), 'meadow'), ('Region 8 · Cloudtop Arena', lambda: GR.arena_halo(13, 6), 'meadow'),
         ('Region 8 · Poké Tool Shop', lambda: E.toolshop(6, 'halo'), 'meadow'), ('Region 8 · Training Center', lambda: E.training_center('halo'), 'meadow'),
         ('Region 2 · Training Center', lambda: E.training_center('ember'), 'volcanic_ash'), ('Region 3 · Training Center', lambda: E.training_center('coast'), 'flagstone'),
         ('Region 4 · Training Center', lambda: E.training_center('snow'), 'snow'), ('Region 5 · Training Center', lambda: E.training_center('marsh'), 'marsh')]

if __name__ == '__main__':
    out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True); panels = []
    for name, f, floor in ITEMS:
        s, Wp, Hp = f()
        if 'Gym' not in name and 'Arena' not in name: continue   # (the rest were approved 26 Nov 2026)
        panels.append([name, s + ash(-260, 60), floor, (-320, -Hp - 60, Wp + 640, Hp + 140), min(0.5, 740 / (Wp + 640))])
    (out / 'lrt.json').write_text(json.dumps({'defs': DEFS.replace('</defs>', DEFS2 + P6.DEFS6 + '</defs>'), 'panels': panels}), encoding='utf-8')
    print('ok', len(panels))
