# The map's sprite sheets in the new style (release 37b). For every look: 4 rows (down, up, left, right) x 12 frames in
# the layout static/wild-people.js has always used: 0 standing, 1 and 2 the stride's two contacts, 3 a blink, 4 a wave,
# 5-10 the stride's in-between frames, 11 sitting astride a Pokémon. Writes the frames (SVG) to a work folder as one
# JSON per look; map_sheets.mjs draws them into static/wild-people/<look>.png (64 x 80 a frame: four times the map's
# 16 x 20, the size the map draws people at), each figure as tall in its frame as the map's people are now.
# Usage: python map_sheets.py <workdir> [look ...]
import sys, json, math, re, pathlib
import map_people as MP, cast_views
from cast_body import skel
from shorten import shorten, K

PHASE = {1: 0.0, 5: 0.125, 6: 0.25, 7: 0.375, 2: 0.5, 8: 0.625, 9: 0.75, 10: 0.875}

def inner(svg):
    m = re.match(r'<svg[^>]*>(.*)</svg>\s*$', svg, re.S)
    return m.group(1)

def frame_svg(c, B, row, f):
    F = {}
    p = PHASE.get(f)
    if p is not None: F['walk'] = p + (0.25 if row in ('left', 'right') else 0.0)
    if f == 3: F['blink'] = True
    if f == 4: F['wave'] = True
    if f == 11: F['sit'] = True
    c = dict(c, _f=F, pose='relaxed')
    if row == 'down': s = cast_views.svg(cast_views.front_view(c), '')
    elif row == 'up': s = cast_views.svg(cast_views.front_view(c, back=True), '')
    else: s = cast_views.svg(cast_views.side_view(c), '')
    y0 = B['chin'] + 0.12 * B['H']
    s = shorten(s, y0, K[c['build']])
    body = inner(s)
    bob = 18 * abs(math.sin(2 * math.pi * p)) if p is not None else 0
    if row == 'left': body = f'<g transform="translate(400 0) scale(-1 1)">{body}</g>'
    if bob: body = f'<g transform="translate(0 {-bob:.1f})">{body}</g>'
    return body

def build(key, out):
    c = MP.character(key)
    B = skel(c['build'])
    frames = []
    for row in ('down', 'up', 'left', 'right'):
        for f in range(12):
            frames.append(frame_svg(c, B, row, f))
    (out / f'{key}.json').write_text(json.dumps({'key': key, 'frames': frames}), encoding='utf-8')

if __name__ == '__main__':
    out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    keys = sys.argv[2:] or MP.all_keys()
    for k in keys:
        build(k, out); print('ok', k, flush=True)
