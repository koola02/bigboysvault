"""Every picture, animation and model the game has for each Pokemon, one folder each, zipped (the owner, 27 Nov 2026:
"give me a zip file of each pokemon with all creative assets included including animations png files, dont skip
anything, give me everything").

For each of the game's Pokemon (data/wild.json: species, forms, Megas, Gigantamax, costumes):
  pictures/    front, back, shiny, female (PokeAPI sprites), HOME large pictures, official artwork
  animated/    animated GIFs: Pokemon Showdown (front, back, shiny) and PokeAPI's Showdown and Black/White sets
  pmd/         every PMD Sprite Collab animation sheet (Anim, Offsets, Shadow) and AnimData.xml; its shiny set
  portraits/   PMD Sprite Collab face portraits
  model_3d/    3D models (.glb), regular and shiny (Pokemon-3D-api)
  made/        the walking, resting and flying sheets made for this game (static/wild-walk), as PNGs, and shiny
  costume/     a costume Pokemon's own pictures (static/wild-costumes)
Anything a source does not have is simply not there. Resumable: files already fetched are kept.
Run: python tools/export_pokemon_assets.py <out folder> [<zip path>]
"""
import base64, json, pathlib, re, sys, time, urllib.request, urllib.error, zipfile
from concurrent.futures import ThreadPoolExecutor

ROOT = pathlib.Path(__file__).resolve().parents[1]
API = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/'
SD = 'https://play.pokemonshowdown.com/sprites/'
PMD = 'https://raw.githubusercontent.com/PMDCollab/SpriteCollab/master/'
P3D = 'https://raw.githubusercontent.com/Pokemon-3D-api/assets/main/models/opt/'
TRACKER = PMD + 'tracker.json'
UA = {'User-Agent': 'asset-export/1.0'}

def get(url, tries=3):
    for k in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=40) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return None
            time.sleep(1 + 2 * k)
        except Exception:
            time.sleep(1 + 2 * k)
    return None

def main():
    out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    zpath = pathlib.Path(sys.argv[2]) if len(sys.argv) > 2 else out.with_suffix('.zip')
    species = json.load(open(ROOT / 'data' / 'wild.json', encoding='utf-8'))['species']
    forms = json.load(open(ROOT / 'data' / 'pmd_forms.json'))
    sdn = json.load(open(ROOT / 'data' / 'showdown_back.json'))
    p3d = json.load(open(ROOT / 'data' / 'p3d_models.json'))
    tf = out / '_tracker.json'
    if not tf.exists():
        tf.write_bytes(get(TRACKER) or b'{}')
    tracker = json.loads(tf.read_text(encoding='utf-8'))

    def node(path):
        parts = path.split('/'); n = tracker.get(parts[0])
        for p in parts[1:]:
            n = (n or {}).get('subgroups', {}).get(p)
        return n

    jobs = []   # (url, dest)
    for slug, s in species.items():
        i = s['id']; d = out / f"{i:05d}_{slug}"
        if i < 30000:
            for sub, name in [('', 'front'), ('shiny/', 'front_shiny'), ('back/', 'back'), ('back/shiny/', 'back_shiny'),
                              ('female/', 'front_female'), ('shiny/female/', 'front_shiny_female'), ('back/female/', 'back_female'), ('back/shiny/female/', 'back_shiny_female'),
                              ('other/home/', 'home'), ('other/home/shiny/', 'home_shiny'), ('other/home/female/', 'home_female'), ('other/home/shiny/female/', 'home_shiny_female'),
                              ('other/official-artwork/', 'official_artwork'), ('other/official-artwork/shiny/', 'official_artwork_shiny')]:
                jobs.append((f'{API}{sub}{i}.png', d / 'pictures' / f'{name}.png'))
            for sub, name in [('other/showdown/', 'showdown_front'), ('other/showdown/shiny/', 'showdown_front_shiny'), ('other/showdown/back/', 'showdown_back'), ('other/showdown/back/shiny/', 'showdown_back_shiny'),
                              ('versions/generation-v/black-white/animated/', 'bw_front'), ('versions/generation-v/black-white/animated/shiny/', 'bw_front_shiny'),
                              ('versions/generation-v/black-white/animated/back/', 'bw_back'), ('versions/generation-v/black-white/animated/back/shiny/', 'bw_back_shiny')]:
                jobs.append((f'{API}{sub}{i}.gif', d / 'animated' / f'{name}.gif'))
        n = sdn.get(str(i))
        if n:
            for f in ('ani', 'ani-shiny', 'ani-back', 'ani-back-shiny'):
                jobs.append((f'{SD}{f}/{n}.gif', d / 'animated' / f'pokemon_showdown_{f.replace("-", "_")}.gif'))
            for f in ('gen5', 'gen5-shiny', 'gen5-back', 'gen5-back-shiny'):
                jobs.append((f'{SD}{f}/{n}.png', d / 'pictures' / f'pokemon_showdown_{f.replace("-", "_")}.png'))
        folder = f'{i:04d}' if 1 <= i <= 1025 else forms.get(str(i))
        if folder:
            nd = node(folder) or {}
            def pmd_files(nd, folder, sub):
                for anim in (nd.get('sprite_files') or {}):
                    for suf in ('Anim', 'Offsets', 'Shadow'):
                        jobs.append((f'{PMD}sprite/{folder}/{anim}-{suf}.png', d / sub / f'{anim}-{suf}.png'))
                if nd.get('sprite_files'):
                    jobs.append((f'{PMD}sprite/{folder}/AnimData.xml', d / sub / 'AnimData.xml'))
                for face in (nd.get('portrait_files') or {}):
                    jobs.append((f'{PMD}portrait/{folder}/{face}.png', d / ('portraits' if sub == 'pmd' else 'portraits_shiny') / f'{face}.png'))
            pmd_files(nd, folder, 'pmd')
            for k, sg in (nd.get('subgroups') or {}).items():   # its shiny set, where the collection has one
                if re.search('shiny', sg.get('name', ''), re.I):
                    pmd_files(sg, f'{folder}/{k}', 'pmd_shiny')
        m = p3d.get(str(i))
        if m:
            for f, name in zip(m, ('model.glb', 'model_shiny.glb')):
                if f:
                    jobs.append((P3D + f, d / 'model_3d' / name))
    print(len(jobs), 'files to fetch', flush=True)

    done = [0]
    def fetch(job):
        url, dest = job
        if dest.exists() and dest.stat().st_size:
            return
        b = get(url)
        if b:
            dest.parent.mkdir(parents=True, exist_ok=True); dest.write_bytes(b)
        done[0] += 1
        if done[0] % 2000 == 0:
            print(done[0], 'fetched', flush=True)
    with ThreadPoolExecutor(16) as ex:
        list(ex.map(fetch, jobs))

    # the game's own: sheets made for it, costume pictures
    for slug, s in species.items():
        i = s['id']; d = out / f"{i:05d}_{slug}"
        wj = ROOT / 'static' / 'wild-walk' / f'{i}.json'
        if wj.exists():
            j = json.loads(wj.read_text(encoding='utf-8'))
            for setname, part in (('made', j), ('made_shiny', j.get('shiny') or {})):
                for k in ('walk', 'idle', 'fly'):
                    if k in part:
                        (d / setname).mkdir(parents=True, exist_ok=True)
                        (d / setname / f'{k}.png').write_bytes(base64.b64decode(part[k]['png']))
                        (d / setname / f'{k}.json').write_text(json.dumps({x: part[k][x] for x in ('fw', 'fh', 'dur')}))
        if i >= 30000:
            for f in (ROOT / 'static' / 'wild-costumes').rglob(f'{i}.*'):
                rel = f.relative_to(ROOT / 'static' / 'wild-costumes')
                t = d / 'costume' / str(rel).replace('\\', '_').replace('/', '_')
                t.parent.mkdir(parents=True, exist_ok=True); t.write_bytes(f.read_bytes())
    (out / 'CREDITS.txt').write_text(
        'Pokemon and all related names, characters and images are the property of Nintendo, Creatures Inc. and GAME FREAK Inc.\n'
        'pictures/, animated/showdown_* and bw_*: PokeAPI sprites (github.com/PokeAPI/sprites).\n'
        'animated/pokemon_showdown_*, pictures/pokemon_showdown_*: Pokemon Showdown (play.pokemonshowdown.com/sprites).\n'
        'pmd/, pmd_shiny/, portraits/: PMD Sprite Collab (github.com/PMDCollab/SpriteCollab), CC BY-NC 4.0, credits per sprite in its tracker (_tracker.json).\n'
        'model_3d/: Pokemon-3D-api (github.com/Pokemon-3D-api/assets).\n'
        'made/, made_shiny/, costume/: made for Wild Adventures.\n'
        'For private use with the game; not for sale or redistribution.\n', encoding='utf-8')
    print('zipping', flush=True)
    with zipfile.ZipFile(zpath, 'w', zipfile.ZIP_STORED, allowZip64=True) as z:
        for f in sorted(out.rglob('*')):
            if f.is_file():
                z.write(f, f.relative_to(out.parent))
    print('zip', zpath, round(zpath.stat().st_size / 1e9, 2), 'GB', flush=True)

if __name__ == '__main__':
    main()
