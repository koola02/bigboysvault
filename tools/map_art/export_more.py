# Release 38c: the rest of the approved pieces as game pictures, added to static/wild-art/index.json: fences as a post
# and two rails (along and going away) for each region, so the game can join them square by square; the cable car
# pylon, boats, the region gates; Region 3's corals and its reef water floor; every vehicle in its three views.
#   python export_more.py <floors dir> <work dir>
import sys, json, pathlib, subprocess
from PIL import Image
sys.path.insert(0, str(pathlib.Path(__file__).parent))
import props7 as P7, props8 as P8, vehicles as VH, garden as GD, props6 as P6
from props import DEFS
from props2 import DEFS2

HERE = pathlib.Path(__file__).parent
OUT = HERE.parents[1] / 'static' / 'wild-art'
STYLES = {'wood': P7.wood_style(), 'iron': P7.iron_style('#ff9a4a', '#3a3436', glow=True), 'picket': P7.picket_style(), 'snowwood': P7.wood_style('#7a5234', snow=True),
          'marsh': P7.wood_style('#5a4a3a', moss=True, crooked=3), 'city': P7.iron_style('#c8ccd2'), 'sandstone': P7.wall_style('#d8b478', '#e8c890'),
          'marble': P7.wall_style('#f2efe6', '#ebe7dc', gold=True, balusters=True), 'bamboo': P7.bamboo_style()}

def items():
    out = []
    for k, (post, rail) in STYLES.items():
        out += [[f'fence_{k}_post', post(0, 0)], [f'fence_{k}_h', rail(0, 0, 64, 0, False)], [f'fence_{k}_v', rail(0, 0, 0, -64, True)]]
    out += [['x_pylon', P7.pylon()], ['x_rowboat', P7.rowboat()], ['x_sailboat', P7.sailboat()],
            ['x_gate_stone', P7.gate_posts('#8a8278', '#a8a094', '#3f8a3a', moss=True)], ['x_gate_desert', P7.gate_posts('#d8b478', '#e8c890', '#b8402a', emblem='sun')],
            ['x_gate_sky', P7.gate_posts('#f2efe6', '#ebe7dc', '#2a5ab8', gold=True, emblem='wing')], ['x_gate_snow', P7.gate_posts('#8a96a4', '#f4f8ff', '#5aa8e8')]]
    out += [['c_brain', P8.brain()], ['c_staghorn', P8.staghorn()], ['c_tubes', P8.tubes()], ['c_anemone', P8.anemone()], ['c_clam', P8.clam()],
            ['c_urchins', P8.urchins()], ['c_seagrass', P8.seagrass()], ['c_pinkstag', P8.staghorn('#e8a0b8', 11)], ['c_brain2', P8.brain(34, '#d89aa8', 13)]]
    for kind in VH.SPEC:
        out += [[f'v_{kind}_side', VH.side(kind)], [f'v_{kind}_front', VH.end(kind, True)], [f'v_{kind}_back', VH.end(kind, False)]]
    # release 38f: the garden plots, all three tree sizes kept (the owner: "Save all of them"), for plots 3 and 4 squares wide
    for st in ('desert', 'sky'):
        for sz, k in (('s', 0.55), ('m', 0.75), ('l', 1.0)):
            for w in (3, 4): out.append([f'g_{st}_{sz}_{w}', GD.garden(w, 2, st, k, 7)])
    return out

if __name__ == '__main__':
    src, work = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2]); work.mkdir(parents=True, exist_ok=True)
    Image.open(src / 'reef_water.png').convert('RGB').save(OUT / 'f_reef_water.webp', 'WEBP', quality=84, method=6)
    (work / 'more_in.json').write_text(json.dumps({'defs': DEFS.replace('</defs>', DEFS2 + P6.DEFS6 + '</defs>'), 'items': items()}), encoding='utf-8')
    subprocess.run(['node', str(HERE / 'export_sprites.mjs'), str(work / 'more_in.json'), str(work / 'more')], check=True)
    idx = json.loads((OUT / 'index.json').read_text())
    new = json.loads((work / 'more' / 'index.json').read_text())
    for k, v in new.items():
        Image.open(work / 'more' / f'{k}.png').convert('RGBA').save(OUT / f's_{k}.webp', 'WEBP', quality=86, method=6)
        idx[k] = v
    (OUT / 'index.json').write_text(json.dumps(idx, separators=(',', ':')))
    print('more sprites', len(new), 'index', len(idx))
