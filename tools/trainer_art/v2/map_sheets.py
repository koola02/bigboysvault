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

def frame_svg(c, B, row, f, run=False):
    F = {}
    p = PHASE.get(f)
    if p is not None and run:
        if row in ('left', 'right'): F['run'] = p
        else: F['walk'] = p; F['amp'] = 1.9
    elif p is not None: F['walk'] = p + (0.25 if row in ('left', 'right') else 0.0)
    if f == 3: F['blink'] = True
    if f == 4: F['wave'] = True
    if f == 11: F['sit'] = True
    c = dict(c, _f=F, pose='relaxed')
    if row == 'down': s = cast_views.svg(cast_views.front_view(c), '')
    elif row == 'up': s = cast_views.svg(cast_views.front_view(c, back=True), '')
    elif run and p is not None: s = cast_views.svg(cast_views.side_view(c, run=True), '', wide=True)
    else: s = cast_views.svg(cast_views.side_view(c), '')
    y0 = B['chin'] + 0.12 * B['H']
    s = shorten(s, y0, K[c['build']])
    body = inner(s)
    bob = (24 if run else 18) * abs(math.sin(2 * math.pi * p)) if p is not None else 0
    if run and p is not None and row in ('left', 'right'):
        # the running side view stands on its lower foot (the cycle lifts both feet in turn)
        import re as _re
        bob = 0
        body = f'<g transform="translate(0 {ground_shift(c, B, p):.1f})">{body}</g>'
    if row == 'left': body = f'<g transform="translate(400 0) scale(-1 1)">{body}</g>'
    if bob: body = f'<g transform="translate(0 {-bob:.1f})">{body}</g>'
    return body

def ground_shift(c, B, p):
    """How far down the running side view must move so its lower foot is on the ground."""
    from rig import angle_pt
    hip = B['hip'] - 12; knee = B['knee']
    KF = [(0.0, 68, 96), (0.15, 88, 98), (0.35, 116, 130), (0.55, 100, 166), (0.75, 40, 122), (0.9, 56, 92), (1.0, 68, 96)]
    def kf(q):
        q = q % 1.0
        for (q0, t0, s0), (q1, t1, s1) in zip(KF, KF[1:]):
            if q <= q1:
                u = (q - q0) / (q1 - q0); return t0 + (t1 - t0) * u, s0 + (s1 - s0) * u
    low = 0
    for hy, q in ((hip + 10, p), (hip + 6, p + 0.5)):
        t, s = kf(q); K = angle_pt((0, hy), t, knee - hip); A = angle_pt(K, s, 768 - knee); low = max(low, A[1])
    return 768 - low

def build(key, out, run=False):
    c = MP.character(key)
    B = skel(c['build'])
    frames = []
    for row in ('down', 'up', 'left', 'right'):
        for f in range(12):
            frames.append(frame_svg(c, B, row, f, run))
    name = f'{key}_run' if run else key
    (out / f'{name}.json').write_text(json.dumps({'key': name, 'frames': frames}), encoding='utf-8')

if __name__ == '__main__':
    out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    args = sys.argv[2:]
    run = '--run' in args
    keys = [a for a in args if a != '--run'] or MP.all_keys()
    for k in keys:
        build(k, out, run); print('ok', k + ('_run' if run else ''), flush=True)
