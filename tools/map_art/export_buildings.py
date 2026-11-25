# Release 38b: the approved building designs made into the game's pictures (static/wild-art/b_<key>.webp, bindex.json).
# Each picture's foot is the front-left corner of the building's footprint; bindex.json gives, per building: its size,
# where its foot is, the width it was drawn for (in map squares) and where its smoke or steam leaves it (the game
# animates those, so the pictures carry none). Doors are drawn at the map's door square (the middle of the front).
#   python export_buildings.py <work dir>
import sys, json, pathlib, subprocess
from PIL import Image
sys.path.insert(0, str(pathlib.Path(__file__).parent))
import buildings as A
A.DOOR_AT = lambda wt: (wt // 2 + 0.5) / wt
import cavedecor as CD
import grand as GR
import lrt3 as LR
import buildings_b as B, buildings_c as Cc, buildings25 as D, temples25 as TP, towers25 as TW, buildings_e as E, stalls as ST_, japan as JP, props5 as P5

HERE = pathlib.Path(__file__).parent
OUT = HERE.parents[1] / 'static' / 'wild-art'
EMIT = []
def rec(x, y, n=14, drift=1.0, rise=1.0, size=1.0, col='#f4f6f8', dark=False, seed=1):
    EMIT.append([round(x, 1), round(y, 1), round(size, 2), 1 if dark else 0, round(drift, 2)]); return ''
D.plume = rec; E.plume = rec; ST_.plume = rec   # smoke is animated by the game, not drawn in
LIGHTS = []
def rec_light(x, y, r=1.0):
    LIGHTS.append([round(x, 1), round(y, 1), round(r, 2)]); return ''
E.light = rec_light   # the lights that shine at night (release 38i)

DESIGNS = {
    # Regions 1 to 3
    'house': (A.your_house, 4), 'house2': (A.house2, 4), 'house3': (A.house3, 4), 'house4': (A.house4, 4),
    'beach1': (lambda: A.beach(1), 4), 'beach2': (lambda: A.beach(2), 4), 'beach3': (lambda: A.beach(3), 4), 'beach4': (lambda: A.beach(4), 4),
    'mart': (A.mart, 5), 'lab': (A.lab, 5), 'training': (A.training, 7), 'pokegoods': (A.pokegoods, 4), 'boutique': (A.boutique, 4), 'konbini': (A.konbini, 4),
    'gear': (A.gear, 5), 'souvenir': (A.souvenir, 5), 'lighthouse': (A.lighthouse, 2), 'clocktower': (A.clocktower, 4),
    # Regions 2, 4, 5
    'eh_stone': (B.eh_stone, 4), 'eh_clay': (B.eh_clay, 4), 'eh_lodge': (B.eh_lodge, 4), 'eh_farm': (B.eh_farm, 5), 'eh_inn': (B.eh_inn, 4), 'eh_bath': (B.eh_bath, 4),
    'store_forge': (B.forge, 5), 'store_gems': (B.gems, 5),
    'chalet1': (lambda: B.chalet(1), 4), 'chalet2': (lambda: B.chalet(2), 5), 'chalet3': (lambda: B.chalet(3), 4), 'chalet4': (lambda: B.chalet(4), 5),
    'store_ski': (lambda: B.snowshop(5, 'SKI RENTAL', '#1f5a7a', '#e0f4ff', '#2f4a6a', seed=131), 5),
    'store_knits': (lambda: B.snowshop(5, 'KNITS', '#7a2a3a', '#ffe0e8', '#5a2a3a', 'siding', '#e8dcc8', ('#a83a3a', '#f4f2ec'), 132), 5),
    'store_gear': (lambda: B.snowshop(5, 'GEAR', '#3a4a2a', '#f2e0a8', '#3a4a3a', seed=133), 5),
    'store_bakery': (lambda: B.snowshop(4, 'BAKERY', '#8a5a2a', '#fff0d0', '#6a3a2a', 'siding', '#f2e2c8', ('#e8b04a', '#ffffff'), 134), 4),
    'store_cocoa': (lambda: B.snowshop(3, 'COCOA', '#6b3a1f', '#ffe0c0', '#6b3a1f', seed=135), 3),
    'store_cafe_snow': (lambda: B.snowshop(5, 'CAFE', '#3a2a22', '#ffe0c0', '#3a2a22', 'siding', '#d8c0a0', ('#5a4032', '#e8dcc0'), 136), 5),
    'cablestation': (B.cable_station, 7),
    **{f'swamp{n}': ((lambda n=n: B.marsh_house(n)), 4) for n in range(1, 5)},
    **{f'swamphome{n}': ((lambda n=n: B.marsh_house(n, True)), 4) for n in range(1, 5)},
    # Region 6
    'condo_cafe': (TW.TOWERS[0][1], 6), 'condo_bakery': (TW.TOWERS[1][1], 6), 'condo_flowers': (TW.TOWERS[2][1], 6), 'hotel': (TW.TOWERS[3][1], 7),
    'office_glass': (TW.TOWERS[4][1], 5), 'office_tower': (TW.TOWERS[5][1], 6), 'office_green': (TW.TOWERS[6][1], 5), 'sky': (TW.TOWERS[7][1], 6),
    'voltaris_tower': (TW.TOWERS[8][1], 12), 'apartment': (TW.TOWERS[9][1], 8), 'resort': (TW.TOWERS[10][1], 6), 'trainmodern': (TW.TOWERS[11][1], 6),
    'conv': (lambda: Cc.shop(5, '24/7', '#2a8a4a', seed=231), 5), 'fastfood': (lambda: Cc.shop(5, 'BURGERS', '#c83a2a', awn=('#f2c12e', '#c83a2a'), seed=232), 5),
    'cafe2': (lambda: Cc.shop(4, 'CAFE', '#3a2a22', 'siding', '#e0a040', ('#3a2a22', '#f2e2c8'), '#ffe0c0', 'gable', '#5a4032', 233, 'shingle'), 4),
    'shop2': (lambda: Cc.shop(4, 'SHOP', '#3a5ab8', seed=234), 4),
    'seafood': (lambda: Cc.shop(5, 'SEAFOOD', '#2f8fb0', 'siding', '#e8f0f4', ('#2f8fb0', '#ffffff'), '#fff', 'gable', '#2f6a8a', 235, 'metal'), 5),
    'beachshop': (lambda: Cc.shop(4, 'SURF', '#e05a4a', 'siding', '#f6e08a', ('#e05a4a', '#ffffff'), '#fff', 'gable', '#3a8a8a', 236, 'metal'), 4),
    'icecream': (lambda: Cc.shop(4, 'ICE CREAM', '#e87aa8', 'siding', '#fce8f0', ('#e87aa8', '#ffffff'), '#fff', 'gable', '#a8d8e8', 237, 'shingle'), 4),
    'martmodern': (lambda: Cc.shop(6, 'MART', '#2a5ab8', 'panel', '#eef2f8', None, '#fff', 'flat', '#5a8ad0', 238, ball=True), 6),
    'mall': (Cc.mall, 12), 'subway': (lambda: (CD.subway_entrance2(), 0, 0), 5), 'stair_ruin': (lambda: (CD.ruin_entrance2(), 0, 0), 4),   # release 38g: the stairways down
    **{f'modern{n}': ((lambda n=n: Cc.modern_house(n)), 4) for n in range(1, 5)},
    'cooling': (D.cooling_tower, 9), 'generator': (D.generator_hall, 14), 'turbine': (lambda: D.generator_hall(11, 'TURBINE HALL'), 11), 'warehouse': (D.warehouse25, 10),
    # Regions 7, 8 and the keep
    'adobe': (lambda: D.adobe25(4, seed=301), 4), 'adobe_long': (lambda: D.adobe25(6, seed=302), 6), 'oasis_inn': (lambda: D.adobe25(8, 2, 'INN', 303), 8),
    'pyramid': (lambda: D.pyramid25(12, 9), 12), 'great_pyramid': (lambda: D.pyramid25(18, 13, 311), 18), 'sunspire': (D.sunspire25, 6),
    'ruin': (D.ruin25, 5), 'desert_ruin': (lambda: D.ruin25(6, '#d0a878', 331), 6), 'rockarch': (D.rockarch25, 6),
    'dtemple': (TP.desert_temple_rich, 14), 'steppyramid': (lambda: TP.stepped_rich(12, 5), 12), 'ziggurat': (lambda: TP.stepped_rich(14, 4, '#c89a70', 341, zig=True), 14),
    'palace': (D.sky_palace25, 16), 'parthenon': (TP.parthenon_rich, 12), 'rotunda': (TP.rotunda_rich, 12), 'rotunda_small': (lambda: TP.rotunda_rich(8), 8),
    'pavilion': (D.pavilion25, 4), 'arch': (D.sky_arch25, 4), 'obelisk': (D.obelisk25, 2), 'rocketkeep': (D.rocket_keep25, 10),

    # set 11: gyms, arenas, the tool shop, the lifeguard tower, the regional shops
    **{f'gym_{t}': ((lambda t=t, w=w, d=d: E.gym(w, d, t)), w) for t, w, d in (('root', 7, 5), ('forge', 7, 4), ('tide', 7, 4), ('rime', 7, 5), ('gloam', 7, 5), ('spark', 7, 5))},
    **{f'arena_{t}': ((lambda t=t, w=w, d=d: E.arena(w, d, t)), w) for t, w, d in (('green', 11, 5), ('cinder', 7, 3), ('tide', 7, 4), ('frost', 11, 5), ('wisp', 11, 5), ('volt', 11, 5))},
    'toolshop': (lambda: E.toolshop(6), 6), 'center': (lambda: E.pokecenter(6), 6), 'centermodern': (lambda: E.pokecenter(7, True), 7), 'lifeguard': (lambda: (P5.lifeguard_tower(), 128, 260), 2),
    **{k: (f, w) for k, f, w in [(k, dict((n, f) for n, f, _ in E.SHEET_F)[n], w) for k, n, w in (
        ('store_grill', 'Grill House', 3), ('store_icecream', 'Ice Cream Parlor', 3), ('store_fish', 'Fish Market', 3), ('store_squid', 'Grilled Squid', 3),
        ('store_tea', 'Tea House', 4), ('store_souvenir', 'Souvenirs', 4), ('store_tea_marsh', 'Tea Room', 5), ('store_potions', 'Apothecary', 5),
        ('store_candles', 'Candle Maker', 5), ('store_bait', 'Bait And Tackle', 5), ('store_antiques', 'Antiques', 5), ('store_bubbletea', 'Bubble Tea', 5),
        ('store_tech', 'Gadget Hub', 5), ('store_fashion', 'Fashion', 5))]},
    # set 12: every stall, Pinewood's Japanese buildings
    **{k: (f, w) for k, f, w in [(k, dict((n, f) for n, f, _ in ST_.SHEET)[n], w) for k, n, w in (
        ('takoyaki', 'Takoyaki Stall', 3), ('sushi', 'Sushi Stall', 3), ('taiyaki', 'Taiyaki Stall', 3), ('yakitori', 'Yakitori Stall', 3), ('boba', 'Boba Kiosk', 2),
        ('ramen', 'Ramen Restaurant', 5), ('general', 'General Store', 4), ('store_taiyaki', 'Taiyaki Shop', 3), ('store_sushi', 'Sushi Shop', 3), ('store_takoyaki', 'Takoyaki Shop', 3),
        ('store_ramen', 'Ramen Shop (Snow)', 4), ('store_dango', 'Dango Shop (Snow)', 4), ('minerals', 'Minerals Stall', 3), ('ores', 'Ores Stall', 3), ('fossils', 'Fossils Stall', 3),
        ('charms', 'Charms Stall', 3), ('minerals_desert', 'Minerals Stall (Desert)', 3), ('ores_desert', 'Ores Stall (Desert)', 3), ('fossils_desert', 'Fossils Stall (Desert)', 3),
        ('charms_desert', 'Charms Stall (Desert)', 3), ('general_desert', 'General Store (Desert)', 3))]},
    **{k: ((lambda k=k, w=w: JP.house(k, w)), w) for k, w in (('home1', 7), ('home2', 7), ('home3', 6), ('home4', 7), ('home5', 7), ('home6', 7), ('home7', 6), ('home8', 7))},
    'shrine': (JP.shrine, 9), 'billboard': (JP.screen, 5),
    # release 39 (the owner, 26 Nov 2026: every town on the one plan): the grand gyms and arenas of Regions 7 and 8, the
    # Tool Shops of the desert and the sky, a Training Center in each region's own materials
    'gym_dune': (lambda: GR.gym_dune(9), 9), 'arena_dune': (lambda: GR.arena_dune(13, 6), 13), 'gym_halo': (lambda: GR.gym_halo(9), 9), 'arena_halo': (lambda: GR.arena_halo(13, 6), 13),
    'toolshop_dune': (lambda: E.toolshop(6, 'dune'), 6), 'toolshop_halo': (lambda: E.toolshop(6, 'halo'), 6),
    **{f'training_{t}': ((lambda t=t: E.training_center(t)), 7) for t in ('ember', 'coast', 'snow', 'marsh', 'dune', 'halo')},
    # release 40: the LRT stations on the street
    **{f'lrt_{t}': ((lambda t=t: LR.station(t)), 7) for t in ('west', 'central', 'bay')},
}

# Release 38d (the owner, 26 Nov 2026: doors and windows too big for the people, sides over the roads): each building is
# drawn again for the width of its own footprint (bwidths.json, every design and width on the maps), wide enough that the
# whole picture, side and eaves included, fits inside the footprint at about 0.8 of the old scale (SCALE: a door is then
# about 1.2 times a person). The game finds b_<key>_<width> and fits it to the footprint; the plain b_<key> stays as the
# fallback. The door is put where the map's door square is.
BIG = ('pyramid', 'great_pyramid', 'dtemple', 'cooling')   # no door to measure against: kept at the old scale
SCALE = 0.2          # map pixels (16 a square) per design pixel (64 a square): 0.25 was true scale before

def render(work, name, jobs):
    items, meta = [], {}
    for key, f, wt, door in jobs:
        EMIT.clear(); LIGHTS.clear(); A.WT = wt if door is not None else None
        A.DOOR_AT = (lambda _w, d=door: d) if door is not None else (lambda w: (w // 2 + 0.5) / w)
        items.append([key, f()[0]]); meta[key] = (wt, [e[:] for e in EMIT], [l[:] for l in LIGHTS])
    A.WT = None; A.DOOR_AT = lambda w: (w // 2 + 0.5) / w
    (work / f'{name}_in.json').write_text(json.dumps({'defs': '', 'items': items}), encoding='utf-8')
    subprocess.run(['node', str(HERE / 'export_sprites.mjs'), str(work / f'{name}_in.json'), str(work / name)], check=True)
    index = json.loads((work / name / 'index.json').read_text())
    out = {}
    for k, (w, h, ax, ay) in index.items():
        im = Image.open(work / name / f'{k}.png').convert('RGBA'); im.save(OUT / f'b_{k}.webp', 'WEBP', quality=84, method=6)
        bb = im.getchannel('A').point(lambda a: 255 if a > 200 else 0).getbbox() or (0, 0, w, h)   # the solid building, not its soft shadow
        out[k] = [w, h, ax, ay, meta[k][0], meta[k][1], bb[0], bb[2]] + ([meta[k][2]] if meta[k][2] else [])
    return out

def widens(f, wt):
    """Whether the design draws itself for another width (the builders read A.WT)."""
    A.WT = wt + 1
    try: r = f()
    finally: A.WT = None
    return isinstance(r, tuple) and len(r) > 1 and abs(r[1] - (wt + 1) * A.T) < 1

if __name__ == '__main__':
    work = pathlib.Path(sys.argv[1]); work.mkdir(parents=True, exist_ok=True)
    out = render(work, 'bld', [(k, f, wt, None) for k, (f, wt) in DESIGNS.items()])
    jobs = []
    for key, w in json.loads((HERE / 'bwidths.json').read_text()):
        if key not in DESIGNS or key not in out: continue
        f, wt = DESIGNS[key]
        if not widens(f, wt): continue
        ax, bl, br = out[key][2], out[key][6], out[key][7]; over = (br - bl) - wt * A.T     # what stands out past the front: eaves and side
        sc, cap = (0.25, 0.25) if key in BIG else (SCALE, 0.22)                 # the game's capOf
        wt2 = min(range(1, 60), key=lambda n: abs(w * 16 / (n * A.T + over) - sc))
        k = min(w * 16 / (wt2 * A.T + over), cap)
        door = ((w // 2 + 0.5) * 16 - (w * 16 - (wt2 * A.T + over) * k) / 2) / k + bl - ax   # the door square's middle, in the front's own pixels
        jobs.append((f'{key}_{w}', f, wt2, max(0.12, min(0.88, door / (wt2 * A.T)))))
    out.update(render(work, 'bldw', jobs))
    (OUT / 'bindex.json').write_text(json.dumps(out, separators=(',', ':')))
    print('buildings', len(DESIGNS), 'for their footprints', len(jobs), 'pictures', len(out))
