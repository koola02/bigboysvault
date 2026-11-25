# Build the cast: four views per character into cast/<id>-<view>.svg (shortened, shorten.py), plus Ash's and
# Serena's hand-built views shortened the same way. Usage: python cast_build.py [id ...]
import sys, pathlib
import cast_more as cast_chars, cast_views, cast_hair
from cast_body import skel
from shorten import shorten, K, SCALE
V2 = pathlib.Path(__file__).parent
D = V2 / 'cast'
D.mkdir(exist_ok=True)
want = set(sys.argv[1:])

def cut_line(B, view):
    return B['chin'] + 0.12 * B['H'] + (14 if view == 'run' else 0)

for make in cast_chars.CAST:
    c = cast_hair.apply(make())
    if want and c['id'] not in want: continue
    B = skel(c['build'])
    for view, s in cast_views.all_views(c).items():
        if c['id'] == 'serena' and view == 'front':
            s = (V2 / 'serena-xyz2.svg').read_text(encoding='utf-8')
        (D / f'{c["id"]}-{view}.svg').write_text(shorten(s, cut_line(B, view), K[c['build']], scale=SCALE[c['build']]), encoding='utf-8')
    print('ok', c['id'])

if not want or 'ash' in want:
    B = skel('boy')
    for view, f in (('front', 'ash-kalos.svg'), ('side', 'ash-kalos-side.svg'), ('back', 'ash-kalos-back.svg'), ('run', 'ash-kalos-run.svg')):
        y0 = cut_line(B, view) + (4 if view == 'front' else 0)
        (D / f'ash-{view}.svg').write_text(shorten((V2 / f).read_text(encoding='utf-8'), y0, K['boy'], scale=SCALE['boy']), encoding='utf-8')
    print('ok ash')
