# Sharp pictures of the named characters for the menus (release 37c; the owner: "It appears blurred in My trainer -
# also pls make it bigger display. And should only show face on the trainer menu icon ... Get the first design from the
# non npc design you created earlier"). For each: <id>_full (the reference front design, cast/<id>-front.svg) and
# <id>_face (a close-up of the head, from the same character's relaxed front view). Writes a JSON of SVGs for
# portraits.mjs, which draws them into static/wild-people/. Usage: python portraits.py <workdir>
import sys, json, pathlib, re
import map_people as MP, cast_views
from cast_body import skel
V2 = pathlib.Path(__file__).parent
NAMED = ['ash', 'serena', 'misty', 'brock', 'gary', 'may', 'dawn', 'tracey', 'jessie', 'james', 'butch', 'cassidy', 'oak', 'joy', 'jenny', 'blaine', 'flannery']

def inner(svg):
    return re.match(r'<svg[^>]*>(.*)</svg>\s*$', svg, re.S).group(1)

out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
jobs = []
for k in NAMED:
    full = (V2 / 'cast' / f'{k}-front.svg').read_text(encoding='utf-8')
    jobs.append({'name': f'{k}_full', 'svg': inner(full), 'vb': None, 'h': 720})
    c = MP.character(k); c = dict(c, pose='relaxed', _f={})
    B = skel(c['build']); s = B['s']
    # the face fills the circle: brow to chin, cheek to cheek (owner: "The face should maximize the space of the circle")
    cy = 52 + 66 * s; size = 150 * s   # (and the hair: "Include hair")
    vb = [200 - size / 2, cy - size / 2, size, size]
    jobs.append({'name': f'{k}_face', 'svg': inner(cast_views.svg(cast_views.front_view(c), '')), 'vb': vb, 'h': 256})
(out / 'portraits.json').write_text(json.dumps(jobs), encoding='utf-8')
print('ok', len(jobs))
