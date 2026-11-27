"""Release 48 (the owner, 28 Nov 2026: "the benches should be facing east so the street wont be blocked"): the approved
park bench (s_p_park_bench) turned to face east: the same wooden slats and black iron frame, seen from the south at the
game's slant, its seat running away from the viewer, its backrest on the west side, its shadow falling east.
Run: python tools/map_art/bench_side.py <out.html>   then   node tools/map_art/lrt_render.mjs <out.html> <dir>"""
import sys

W, H = 72, 120   # picture units (4 a map pixel at the game's scale: one square is 64 wide)

def bench():
    o = ['<defs>'
         '<linearGradient id="wd" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5c4028"/><stop offset=".5" stop-color="#9f7755"/><stop offset="1" stop-color="#7a5636"/></linearGradient>'
         '<linearGradient id="wb" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#4a3420"/><stop offset=".6" stop-color="#8c6646"/><stop offset="1" stop-color="#6a4a2e"/></linearGradient>'
         '<radialGradient id="sh" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="rgba(20,30,10,.42)"/><stop offset="1" stop-color="rgba(20,30,10,0)"/></radialGradient>'
         '</defs>']
    o.append('<ellipse cx="46" cy="76" rx="22" ry="40" fill="url(#sh)"/>')                         # its shadow, east of it
    # the far end's iron frame (behind), then the seat and the backrest, then the near frame in front
    def frame(y, near):
        c = '#24252a' if near else '#1b1c20'
        return (f'<rect x="46" y="{y}" width="3.6" height="15" fill="{c}"/><rect x="46" y="{y}" width="1" height="15" fill="#4a4c52"/>'   # front leg (east)
                f'<rect x="23" y="{y-24}" width="3.6" height="39" fill="{c}"/><rect x="23" y="{y-24}" width="1" height="39" fill="#4a4c52"/>'   # back leg, up into the backrest's post
                f'<path d="M24.8,{y-11} L48,{y-8} q4,1 2.5,6 l-2.6,-0.6 q0.8,-2.6 -1,-3 L24.8,{y-7.6} z" fill="{c}"/>')   # the armrest, curling down at the front
    o.append(frame(34, False))
    for k in range(5):   # the seat's slats, running away from the viewer (north), each lit on top
        x = 28 + k * 4.4
        o.append(f'<path d="M{x},34 L{x+3.6},34 L{x+3.6},96 L{x},96 Z" fill="url(#wd)"/><rect x="{x}" y="34" width="0.8" height="62" fill="rgba(255,230,200,.35)"/>')
    o.append('<rect x="28" y="96" width="22" height="3" fill="#4a3420"/>')                           # the seat's front end, its thickness
    for k in range(3):   # the backrest's slats, raised on the west side
        x = 16 + k * 3.4
        o.append(f'<path d="M{x},12 L{x+2.8},14 L{x+2.8},78 L{x},76 Z" fill="url(#wb)"/><rect x="{x}" y="13" width="0.7" height="63" fill="rgba(255,230,200,.25)"/>')
    o.append(frame(96, True))
    return ''.join(o)

if __name__ == '__main__':
    svg = f'<svg id="p_park_bench_east" xmlns="http://www.w3.org/2000/svg" width="{W*2}" height="{H*2}" viewBox="0 0 {W} {H}">{bench()}</svg>'
    open(sys.argv[1], 'w', encoding='utf-8').write('<!doctype html><html><body style="margin:0;background:transparent">' + svg + '</body></html>')
    print('ok')
