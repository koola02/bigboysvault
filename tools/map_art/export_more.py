# Release 38c: the rest of the approved pieces as game pictures, added to static/wild-art/index.json: fences as a post
# and two rails (along and going away) for each region, so the game can join them square by square; the cable car
# pylon, boats, the region gates; Region 3's corals and its reef water floor; every vehicle in its three views.
#   python export_more.py <floors dir> <work dir>
import sys, json, pathlib, subprocess
from PIL import Image
sys.path.insert(0, str(pathlib.Path(__file__).parent))
import props7 as P7, props8 as P8, vehicles as VH, garden as GD, props6 as P6, cavedecor as CD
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
        out += [[f'v_{kind}_side', VH.side(kind)], [f'v_{kind}_sideL', VH.side_left(kind)], [f'v_{kind}_front', VH.end(kind, True)], [f'v_{kind}_back', VH.end(kind, False)]]
    # release 38f: the garden plots, all three tree sizes kept (the owner: "Save all of them"), for plots 3 and 4 squares wide
    for st in ('desert', 'sky'):
        for sz, k in (('s', 0.55), ('m', 0.75), ('l', 1.0)):
            for w in (3, 4): out.append([f'g_{st}_{sz}_{w}', GD.garden(w, 2, st, k, 7)])
    # release 40: the city's pavement beds, flat ones and one with a small tree
    out += [['g_city_bed_2', GD.garden(2, 1, 'city', 0, 12)], ['g_city_bed_3', GD.garden(3, 1, 'city', 0, 11)], ['g_city_tree_3', GD.garden(3, 1, 'city', 0.42, 13)]]
    # release 38g (approved 26 Nov 2026): the cave things and the two stairways down
    out += [['cd_stalagmites', CD.stalagmites()], ['cd_crystal_purple', CD.crystal_cluster('#b07aff', 33)], ['cd_crystal_blue', CD.crystal_cluster('#7ad8ff', 34)],
            ['cd_crystal_amber', CD.crystal_cluster('#ffb84a', 35)], ['cd_mushrooms', CD.mushroom_patch()], ['cd_mushrooms_teal', CD.mushroom_patch('#78d8a8', 38)],
            ['cd_ore', CD.ore_rock()], ['cd_minecart', CD.minecart()], ['cd_lantern', CD.lantern_post()], ['cd_icecolumn', CD.ice_column()], ['cd_roots', CD.roots_hanging()],
            ['cd_pillar', CD.broken_pillar()], ['cd_rubble', CD.rubble()], ['cd_rubble2', CD.rubble(29)], ['cd_boulder', CD.boulder()], ['cd_boulder2', CD.boulder(31)],
            ['x_stair_subway', CD.subway_entrance2()], ['x_stair_ruin', CD.ruin_entrance2()]]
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
    import water as WT, cavefront as CF                      # the cave fronts (raster, faded into the cliff)
    WT.FL = src
    for key, f in (('cf_emberstone', CF.emberstone), ('cf_obsidian', CF.obsidian), ('cf_rimefang', CF.rimefang), ('cf_mirebarrow', CF.mirebarrow)):
        im, ax, ay = CF.sprite(f); im.save(OUT / f's_{key}.webp', 'WEBP', quality=86, method=6); idx[key] = [int(im.width), int(im.height), int(ax), int(ay)]
    (OUT / 'index.json').write_text(json.dumps(idx, separators=(',', ':')))
    print('more sprites', len(new), 'index', len(idx))
