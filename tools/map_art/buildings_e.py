# Set 11, sheet e (the owner, 26 Nov 2026: "Next gyms, arenas, Poké Tool Shops, lifeguard towers, regional shops, fences
# and remaining decorations"): the six gyms and six arenas in 2.5D, each in its region's own look (wood and leaves, a
# forge, the tide, ice, a ghostly hall, a power works), the Poké Tool Shop and the regional shops in the approved shop
# style. Footprints as on the map.
import json, sys, pathlib, random, math
from buildings import build, sign, awning, window, door, lamp, plant, sh, uid, wall_pattern, T, ST
from buildings25 import KX, KY, P, face, box, cyl, column, dome, plume, ground_shadow, tex
from temples25 import gold_def, sparkle, brazier, banner

def emblem(cx, cy, r, kind, col):
    """The gym's badge in a ring over its door."""
    g = uid('em')
    s = f'<radialGradient id="{g}" cx=".35" cy=".3"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="{col}"/></radialGradient><circle cx="{cx}" cy="{cy}" r="{r + 6}" fill="#2a2e38"/><circle cx="{cx}" cy="{cy}" r="{r}" fill="url(#{g})" stroke="#f2e6b0" stroke-width="3"/>'
    if kind == 'leaf': s += f'<path d="M{cx - r * .55} {cy + r * .5} C{cx - r * .6} {cy - r * .4} {cx + r * .2} {cy - r * .7} {cx + r * .6} {cy - r * .6} C{cx + r * .5} {cy + r * .1} {cx} {cy + r * .6} {cx - r * .55} {cy + r * .5} Z M{cx - r * .55} {cy + r * .5} L{cx + r * .3} {cy - r * .3}" fill="#2f8a3a" stroke="#1a4a20" stroke-width="2"/>'
    if kind == 'flame': s += f'<path d="M{cx} {cy + r * .6} C{cx - r * .6} {cy + r * .4} {cx - r * .5} {cy - r * .2} {cx - r * .1} {cy - r * .7} C{cx} {cy - r * .3} {cx + r * .3} {cy - r * .4} {cx + r * .2} {cy - r * .1} C{cx + r * .6} {cy - r * .2} {cx + r * .5} {cy + r * .4} {cx} {cy + r * .6} Z" fill="#ff7a2a" stroke="#8a2a10" stroke-width="2"/>'
    if kind == 'wave': s += f'<path d="M{cx - r * .7} {cy + r * .2} Q{cx - r * .3} {cy - r * .6} {cx + r * .1} {cy - r * .1} Q{cx + r * .3} {cy + r * .2} {cx + r * .1} {cy + r * .3} Q{cx + r * .5} {cy + r * .3} {cx + r * .7} {cy} L{cx + r * .7} {cy + r * .5} L{cx - r * .7} {cy + r * .5} Z" fill="#2a7ad8" stroke="#103a7a" stroke-width="2"/>'
    if kind == 'snow': s += ''.join(f'<path d="M{cx} {cy} L{cx + r * .7 * math.cos(a):.1f} {cy + r * .7 * math.sin(a):.1f}" stroke="#3a8ad8" stroke-width="4" stroke-linecap="round"/>' for a in [k * math.pi / 3 for k in range(6)])
    if kind == 'moon': s += f'<path d="M{cx + r * .2} {cy - r * .65} A{r * .65} {r * .65} 0 1 0 {cx + r * .2} {cy + r * .65} A{r * .5} {r * .55} 0 1 1 {cx + r * .2} {cy - r * .65} Z" fill="#7a4ab8" stroke="#3a1a6a" stroke-width="2"/>'
    if kind == 'sun':
        s += f'<circle cx="{cx}" cy="{cy}" r="{r * .32:.1f}" fill="#ffb020" stroke="#8a5010" stroke-width="2"/>' + ''.join(f'<path d="M{cx + r * .42 * math.cos(a):.1f} {cy + r * .42 * math.sin(a):.1f} L{cx + r * .72 * math.cos(a):.1f} {cy + r * .72 * math.sin(a):.1f}" stroke="#e8900a" stroke-width="5" stroke-linecap="round"/>' for a in [k * math.pi / 4 for k in range(8)])
    if kind == 'wing':
        s += ''.join(f'<path d="M{cx} {cy + r * .2} Q{cx + sg * r * .3} {cy - r * .7} {cx + sg * r * .75} {cy - r * .45} Q{cx + sg * r * .5} {cy - r * .2} {cx + sg * r * .65} {cy - r * .05} Q{cx + sg * r * .4} {cy + r * .05} {cx + sg * r * .5} {cy + r * .25} Q{cx + sg * r * .25} {cy + r * .3} {cx} {cy + r * .2} Z" fill="#ffffff" stroke="#5aa8e8" stroke-width="2"/>' for sg in (-1, 1))
    if kind == 'bolt': s += f'<path d="M{cx + r * .15} {cy - r * .7} L{cx - r * .45} {cy + r * .1} L{cx - r * .05} {cy + r * .1} L{cx - r * .2} {cy + r * .7} L{cx + r * .45} {cy - r * .15} L{cx + r * .05} {cy - r * .15} Z" fill="#f2c12e" stroke="#7a5a10" stroke-width="2"/>'
    return s

def glass_doors(cx, w=110, h=120, frame='#2a2e38'):
    g = uid('gd')
    return (f'<linearGradient id="{g}" x1="0" y1="0" x2=".5" y2="1"><stop offset="0" stop-color="#d8eef8"/><stop offset="1" stop-color="#5a88a8"/></linearGradient>'
            f'<rect x="{cx - w / 2 - 8}" y="{-h - 8}" width="{w + 16}" height="{h + 8}" fill="{frame}"/><rect x="{cx - w / 2}" y="{-h}" width="{w}" height="{h}" fill="url(#{g})"/>'
            f'<path d="M{cx} {-h} L{cx} 0" stroke="{frame}" stroke-width="5"/><rect x="{cx - w / 2 - 20}" y="-4" width="{w + 40}" height="8" fill="#8a8e96"/>')

# ---------------------------------------------------------------- gyms
def gym(wt, dt, theme):
    import buildings as _BW; wt = _BW.WT or wt
    Wp = wt * T; d = dt * T * 0.9; H = 2 * ST + 30; G, gdef = gold_def(); cx = Wp / 2
    th = {'root': ('#8a6a4a', 'logs', '#3f7a3a', 'leaf', '#7ad86a', 'ROOTWOOD GYM'), 'forge': ('#3a3436', 'stone', '#2a2426', 'flame', '#ff9a4a', 'CINDERFORGE GYM'),
          'tide': ('#e8f0f4', 'panel', '#2a6aa8', 'wave', '#8ad8ff', 'TIDECALL GYM'), 'rime': ('#a8b8c8', 'stone', '#e8f2fa', 'snow', '#cfeaff', 'RIMEHOLD GYM'),
          'gloam': ('#3a3044', 'stone', '#2a2232', 'moon', '#c8a8ff', 'GLOAMHALL GYM'), 'spark': ('#d8dce2', 'panel', '#3a3e48', 'bolt', '#ffe08a', 'SPARKWORKS GYM')}[theme]
    wall, pdef = tex(th[1], th[0], hash(theme) % 97)
    s = pdef + gdef + ground_shadow(0, Wp, d, 120)
    ox, oy = d * KX, -d * KY
    s += box(0, 0, Wp, H, d, wall, top=th[2], side=wall)
    # the roof: a raised centre with the gym's own shape
    if theme in ('root', 'rime'):
        rc = th[2]
        s += face([(-10, -H), (cx + ox / 2, -H - 120 + oy / 2), (cx + ox / 2 + ox / 2, -H - 120 + oy), (-10 + ox, -H + oy)], rc, 1.12)
        s += face([(Wp + 10, -H), (Wp + 10 + ox, -H + oy), (cx + ox, -H - 120 + oy), (cx + ox / 2, -H - 120 + oy / 2)], rc, 0.7)
        s += face([(-10, -H), (Wp + 10, -H), (cx + ox / 2, -H - 120 + oy / 2)], sh(th[0], 1.05), 0.96)
        s += emblem(cx + ox * 0.25, -H - 40 + oy * 0.25, 30, th[3], th[4])
    elif theme == 'tide':   # a roof like a breaking wave
        s += f'<path d="M-20 {-H} C{Wp * 0.2} {-H - 150} {Wp * 0.6} {-H - 160} {Wp + 30} {-H - 60} C{Wp * 0.8} {-H - 90} {Wp * 0.5} {-H - 80} {Wp * 0.3} {-H - 30} Z" fill="#2a6aa8" stroke="#103a7a" stroke-width="3"/><path d="M{Wp * 0.3} {-H - 30} C{Wp * 0.5} {-H - 80} {Wp * 0.8} {-H - 90} {Wp + 30} {-H - 60}" stroke="#e8f8ff" stroke-width="10" fill="none"/>'
    elif theme == 'gloam':   # pointed gables and two spires
        for x0 in (40, Wp - 180):
            s += face([(x0, -H), (x0 + 140, -H), (x0 + 70, -H - 170)], wall, 0.96) + f'<path d="M{x0 + 40} {-H - 20} L{x0 + 40} {-H - 70} Q{x0 + 70} {-H - 120} {x0 + 100} {-H - 70} L{x0 + 100} {-H - 20} Z" fill="#c8a8ff" opacity=".85" stroke="#2a1a3a" stroke-width="3"/>'
        for x0 in (-10, Wp - 40):
            s += box(x0, 0, 50, H + 120, 50, wall) + face([(x0 - 6, -H - 120), (x0 + 56, -H - 120), (x0 + 25, -H - 260)], th[2], 0.9)
    elif theme == 'spark':   # tesla coils and a lightning rod on the roof
        for x0 in (Wp * 0.25, Wp * 0.75):
            bx, by = x0 + ox * 0.5, -H + oy * 0.5
            s += cyl(bx, by, 16, 120, '#8a929a') + ''.join(f'<ellipse cx="{bx}" cy="{by - 30 - k * 22}" rx="22" ry="7" fill="none" stroke="#c87a3a" stroke-width="5"/>' for k in range(4))
            s += f'<circle cx="{bx}" cy="{by - 136}" r="20" fill="#e8ecf0" stroke="#6a7078" stroke-width="3"/><path d="M{bx + 14} {by - 146} L{bx + 44} {by - 176} L{bx + 34} {by - 150} L{bx + 64} {by - 186}" stroke="#ffe08a" stroke-width="3" fill="none"/>'
        s += f'<rect x="0" y="-40" width="{Wp}" height="16" fill="url(#{uid("x")})"/>' + ''.join(f'<path d="M{x} -40 L{x + 16} -24 L{x + 32} -24 L{x + 16} -40 Z" fill="#2a2e38"/>' for x in range(0, int(Wp), 32))
        s = s.replace(f'<rect x="0" y="-40" width="{Wp}" height="16" fill="url(#', '<rect x="0" y="-40" width="' + str(Wp) + '" height="16" fill="#f2c12e" data-x="', 1)
    elif theme == 'forge':   # chimneys with their smoke, lava running in channels at the foot
        for x0 in (Wp * 0.2, Wp * 0.8):
            bx, by = x0 + ox * 0.6, -H + oy * 0.6
            s += box(bx - 24, by, 48, 150, 40, wall) + plume(bx, by - 170, n=14, drift=0.9, size=0.85, col='#7a7a80', dark=True, seed=int(x0))
        s += f'<rect x="-10" y="-8" width="{Wp + 20}" height="10" fill="#ff7a2a"/><rect x="-10" y="-6" width="{Wp + 20}" height="3" fill="#ffe08a"/>'
    # windows on the upper floor, the badge and name, the doors
    n = max(3, int((Wp - 80) / 110))
    for j in range(n):
        x = 40 + j * (Wp - 80 - 70) / (n - 1)
        if theme == 'gloam': s += f'<path d="M{x} {-ST - 40} L{x} {-ST - 110} Q{x + 35} {-ST - 150} {x + 70} {-ST - 110} L{x + 70} {-ST - 40} Z" fill="#9a7ad8" stroke="#1a1222" stroke-width="4"/><path d="M{x + 35} {-ST - 40} L{x + 35} {-ST - 130}" stroke="#1a1222" stroke-width="3"/>'
        else: s += window(x, -ST - 120, 70, 80, '#f2f0ea' if theme != 'forge' else '#5a5054', cross=True) + (f'<rect x="{x}" y="{-ST - 120}" width="70" height="80" fill="#ff9a4a" opacity=".35"/>' if theme == 'forge' else '')
    if theme not in ('root', 'rime'): s += emblem(cx, -ST - 100, 36, th[3], th[4])
    for x in (cx - 110, cx + 110): s += f'<rect x="{x - 8}" y="-150" width="16" height="170" fill="{sh(th[0], 0.8)}"/><rect x="{x - 14}" y="-156" width="28" height="10" fill="url(#{G})"/>'
    s += f'<path d="M{cx - 130} -150 L{cx + 130} -150 L{cx + 112} -176 L{cx - 112} -176 Z" fill="{sh(th[0], 0.7)}" stroke="#00000055"/><rect x="{cx - 130}" y="-152" width="260" height="5" fill="url(#{G})"/>'   # a canopy over the door
    s += ''.join(box(cx - 100 + k * 8, 14 - k * 7, 200 - k * 16, 7, 26, '#c8c4ba') for k in range(2))   # steps up to it
    s += sign(cx, -ST - 34, th[5], '#2a2e38', '#f2e6b0', 32)
    s += glass_doors(cx)
    s += box(cx - 120, 0, 240, 10, 40, '#b8b4aa')[:0]
    s += banner(20, 0, 230, {'root': '#3f8a3a', 'forge': '#b8302a', 'tide': '#2a6aa8', 'rime': '#7ab8e8', 'gloam': '#6a3ab8', 'spark': '#e8b02a'}[theme], G)
    s += banner(Wp - 64, 0, 230, {'root': '#3f8a3a', 'forge': '#b8302a', 'tide': '#2a6aa8', 'rime': '#7ab8e8', 'gloam': '#6a3ab8', 'spark': '#e8b02a'}[theme], G)
    if theme == 'root': s += ''.join(f'<path d="M{x} -10 C{x - 10} {-H * 0.4} {x + 14} {-H * 0.7} {x} {-H}" stroke="#3f7a2e" stroke-width="5" fill="none"/>' + ''.join(f'<ellipse cx="{x + (6 if k % 2 else -6)}" cy="{-30 - k * 40}" rx="9" ry="5" fill="#5aa84a"/>' for k in range(int(H / 40))) for x in (60, Wp - 60))
    if theme == 'rime': s += ''.join(f'<path d="M{x - 4} {-H + 2} L{x + 4} {-H + 2} L{x} {-H + 30 + (x * 7) % 24}" fill="#e4f6ff" stroke="#9cc8e0"/>' for x in range(10, int(Wp), 18)) + ''.join(face([(x - 20, -H), (x, -H - 140 - k * 30), (x + 20, -H)], '#bfe8ff', 1.0) for k, x in enumerate((Wp * 0.15, Wp * 0.85)))
    if theme == 'gloam': s += ''.join(f'<circle cx="{x}" cy="{y}" r="7" fill="#c8f0ff" opacity=".9"/><circle cx="{x}" cy="{y}" r="22" fill="#a8e8ff" opacity=".2"/>' for x, y in ((Wp * 0.3, -H - 60), (Wp * 0.62, -H - 130), (Wp * 0.85, -60)))
    if theme == 'tide': s += ''.join(f'<circle cx="{x}" cy="{-ST - 80}" r="26" fill="#bfe0f4" stroke="#e8f0f4" stroke-width="8"/>' for x in (Wp * 0.15, Wp * 0.85)) + f'<ellipse cx="{cx}" cy="20" rx="70" ry="18" fill="#5ab8e8" stroke="#e8f0f4" stroke-width="5"/>'
    return s, Wp, H + 300 + d * KY

# ---------------------------------------------------------------- gyms, redrawn: halls, not houses
def pokeball_statue(x, y, G):
    """A pillar on a plinth with a Poke Ball on top, either side of a gym's door."""
    s = box(x - 26, y, 52, 22, 30, '#c8c4ba') + box(x - 16, y - 22, 32, 120, 22, '#e8e4da') + box(x - 22, y - 142, 44, 12, 28, '#c8c4ba')
    cx, cy, r = x + 6, y - 172, 22
    s += (f'<circle cx="{cx}" cy="{cy}" r="{r + 2}" fill="#1a1a1e"/><path d="M{cx - r} {cy} A{r} {r} 0 0 1 {cx + r} {cy} Z" fill="#e03a3e"/>'
          f'<path d="M{cx - r} {cy} A{r} {r} 0 0 0 {cx + r} {cy} Z" fill="#f4f4f4"/><rect x="{cx - r}" y="{cy - 2.5}" width="{2 * r}" height="5" fill="#1a1a1e"/>'
          f'<circle cx="{cx}" cy="{cy}" r="7" fill="#f4f4f4" stroke="#1a1a1e" stroke-width="3"/><ellipse cx="{cx - 8}" cy="{cy - 10}" rx="6" ry="4" fill="#fff" opacity=".6"/>')
    return s

def gym(wt, dt, theme):
    import buildings as _BW; wt = _BW.WT or wt
    Wp = wt * T; cx = Wp / 2; d = 1.3 * T; H = 300; G, gdef = gold_def(); ox, oy = d * KX, -d * KY
    th = {'root': ('#8a6a4a', 'logs', '#4f8a3a', 'leaf', '#7ad86a', 'ROOTWOOD GYM', '#3f8a3a'), 'forge': ('#3a3436', 'stone', '#2a2426', 'flame', '#ff9a4a', 'CINDERFORGE GYM', '#b8302a'),
          'tide': ('#eef4f8', 'panel', '#2a6aa8', 'wave', '#8ad8ff', 'TIDECALL GYM', '#2a6aa8'), 'rime': ('#a8b8c8', 'stone', '#e8f2fa', 'snow', '#cfeaff', 'RIMEHOLD GYM', '#5aa8e8'),
          'gloam': ('#3a3044', 'stone', '#2a2232', 'moon', '#c8a8ff', 'GLOAMHALL GYM', '#6a3ab8'), 'spark': ('#dfe2e8', 'panel', '#3a3e48', 'bolt', '#ffe08a', 'SPARKWORKS GYM', '#e8b02a'),
          'dune': ('#d8b478', 'stone', '#c8643a', 'sun', '#ffe8a0', 'DUNESPIRE GYM', '#c8402a'), 'halo': ('#f2efe6', 'stone', '#ffffff', 'wing', '#d8f0ff', 'SKYHALO GYM', '#5aa8e8')}[theme]
    wall, pdef = tex(th[1], th[0], hash(theme) % 97)
    s = pdef + gdef + ground_shadow(0, Wp, d, 90)
    s += ''.join(box(-20 + k * 14, -k * 10, Wp + 40 - k * 28, 10, d + 30 - k * 8, '#d8d4ca') for k in range(3))   # wide steps
    base = -30
    # the roof, its own shape for each gym, behind the front wall
    if theme == 'root':   # a living roof: a great arch of leaves over the hall
        rng = random.Random(3)
        for k in range(26):
            a = math.pi * k / 25; x = cx - (Wp / 2 + 10) * math.cos(a); y = base - H + 10 - 110 * math.sin(a)
            s += f'<circle cx="{x:.0f}" cy="{y:.0f}" r="{rng.uniform(26, 38):.0f}" fill="{rng.choice(["#3f8a3a", "#4f9a44", "#5aa84a"])}" stroke="#2a5a24" stroke-width="1.5"/>'
    if theme == 'forge':
        for x0 in (Wp * 0.18, Wp * 0.82):
            s += box(x0 - 26, base - H + 10, 52, 160, 30, wall) + plume(x0, base - H - 170, n=14, drift=0.9, size=0.85, col='#7a7a80', dark=True, seed=int(x0))
    if theme == 'tide':
        s += f'<path d="M-30 {base - H + 20} C{Wp * 0.15} {base - H - 160} {Wp * 0.62} {base - H - 190} {Wp + 40} {base - H - 70} C{Wp * 0.78} {base - H - 100} {Wp * 0.5} {base - H - 90} {Wp * 0.3} {base - H - 20} Z" fill="#2a6aa8" stroke="#103a7a" stroke-width="3"/><path d="M{Wp * 0.3} {base - H - 20} C{Wp * 0.5} {base - H - 90} {Wp * 0.78} {base - H - 100} {Wp + 40} {base - H - 70}" stroke="#e8f8ff" stroke-width="12" fill="none"/>'
    if theme == 'rime':
        for k, (x, h) in enumerate(((Wp * 0.15, 150), (Wp * 0.35, 220), (Wp * 0.5, 280), (Wp * 0.65, 220), (Wp * 0.85, 150))):
            s += f'<path d="M{x - 30} {base - H + 10} L{x} {base - H - h} L{x + 30} {base - H + 10} Z" fill="#cfeeff" stroke="#7ab8e0" stroke-width="2"/><path d="M{x} {base - H - h} L{x + 30} {base - H + 10} L{x + 6} {base - H + 10} Z" fill="#9cd0ee"/>'
    if theme == 'gloam':
        for x0, h in ((40, 280), (Wp - 90, 280), (cx - 25, 340)):
            s += box(x0, base - H + 10, 50, h - 100, 30, wall) + f'<path d="M{x0 - 6} {base - H - h + 110} L{x0 + 25 + 6} {base - H - h - 20} L{x0 + 56 + 12} {base - H - h + 110} Z" fill="{th[2]}" stroke="#1a1222"/>'
    if theme == 'spark':
        gd = uid('sd'); s += f'<radialGradient id="{gd}" cx=".35" cy=".3"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#8a929a"/></radialGradient><path d="M{cx - 150} {base - H + 10} A150 110 0 0 1 {cx + 150} {base - H + 10} Z" fill="url(#{gd})" stroke="#5a6068" stroke-width="3"/>'
        s += f'<path d="M{cx} {base - H - 100} L{cx} {base - H - 190}" stroke="#5a6068" stroke-width="6"/><circle cx="{cx}" cy="{base - H - 196}" r="10" fill="#ffe08a"/><path d="M{cx + 10} {base - H - 196} L{cx + 40} {base - H - 230} L{cx + 30} {base - H - 206} L{cx + 62} {base - H - 244}" stroke="#ffe08a" stroke-width="4" fill="none"/>'
    if theme == 'dune':   # a stepped crown of sandstone with a gold cap, an obelisk either side
        for k in range(4): s += box(Wp * 0.18 + k * 26, base - H + 10 - k * 34, Wp * 0.64 - k * 52, 34, d, '#d8b478' if k % 2 else '#c8a468', top='#e8c890')
        s += f'<path d="M{cx - 40} {base - H - 126} L{cx} {base - H - 176} L{cx + 40} {base - H - 126} Z" fill="url(#{G})" stroke="#8a6010" stroke-width="2"/>'
        for x0 in (Wp * 0.06, Wp * 0.94): s += f'<path d="M{x0 - 16} {base - H + 10} L{x0 - 10} {base - H - 170} L{x0} {base - H - 190} L{x0 + 10} {base - H - 170} L{x0 + 16} {base - H + 10} Z" fill="#c8a468" stroke="#8a6a3a" stroke-width="2"/><path d="M{x0 - 10} {base - H - 170} L{x0} {base - H - 190} L{x0 + 10} {base - H - 170} Z" fill="url(#{G})"/>'
    if theme == 'halo':   # a white dome with a gold lantern, a ring of light floating over it
        s += dome(cx, base - H + 10, Wp * 0.3, '#f4f2ea') + f'<ellipse cx="{cx}" cy="{base - H - Wp * 0.3 - 30}" rx="{Wp * 0.22:.0f}" ry="18" fill="none" stroke="#ffe08a" stroke-width="6" opacity=".85"/>'
        for x0 in (Wp * 0.12, Wp * 0.88): s += f'<ellipse cx="{x0}" cy="{base - H - 30}" rx="40" ry="16" fill="#ffffff" opacity=".9"/><ellipse cx="{x0 + 24}" cy="{base - H - 40}" rx="30" ry="14" fill="#ffffff" opacity=".9"/>'
    # the hall: little of its side shows
    s += box(0, base, Wp, H, d, wall, top=th[2], side=wall)
    s += box(-8, base - H, Wp + 16, 46, d + 6, '#2a2e38')                                      # the name band across the top
    s += f'<rect x="-8" y="{base - H - 46}" width="{Wp + 16}" height="5" fill="url(#{G})"/><rect x="-8" y="{base - H - 4}" width="{Wp + 16}" height="5" fill="url(#{G})"/>'
    s += f'<text x="{cx}" y="{base - H - 12}" text-anchor="middle" font-family="Arial Black, Arial" font-weight="900" font-size="30" fill="#f2e6b0" letter-spacing="2">{th[5]}</text>'
    # two great pillars framing a wall of glass, the badge above the doors
    for x0 in (36, Wp - 106):
        s += box(x0, base, 70, H - 4, 22, sh(th[0], 0.85)) + f'<rect x="{x0}" y="{base - H + 4}" width="70" height="10" fill="url(#{G})"/><rect x="{x0}" y="{base - 12}" width="70" height="10" fill="url(#{G})"/>'
        s += f'<rect x="{x0 + 18}" y="{base - H + 40}" width="34" height="150" fill="{th[6]}" stroke="url(#{G})" stroke-width="3"/><path d="M{x0 + 18} {base - H + 190} L{x0 + 35} {base - H + 206} L{x0 + 52} {base - H + 190} Z" fill="{th[6]}"/>'
    gx0, gx1, gy0 = 130, Wp - 130, base - H + 120
    gg = uid('gw')
    s += (f'<linearGradient id="{gg}" x1="0" y1="0" x2=".5" y2="1"><stop offset="0" stop-color="#dcf0fa"/><stop offset=".6" stop-color="#7aa8c8"/><stop offset="1" stop-color="#3a5a78"/></linearGradient>'
          f'<rect x="{gx0 - 8}" y="{gy0 - 8}" width="{gx1 - gx0 + 16}" height="{base - gy0 + 8}" fill="#2a2e38"/><rect x="{gx0}" y="{gy0}" width="{gx1 - gx0}" height="{base - gy0}" fill="url(#{gg})"/>')
    s += ''.join(f'<path d="M{x:.0f} {gy0} L{x:.0f} {base}" stroke="#2a2e38" stroke-width="5"/>' for x in [gx0 + (gx1 - gx0) * k / 5 for k in range(1, 5)])
    s += f'<path d="M{gx0} {gy0 + 60} L{gx1} {gy0 + 60}" stroke="#2a2e38" stroke-width="5"/>' + ''.join(f'<path d="M{gx0 + 20 + k * 90} {base} L{gx0 + 110 + k * 90} {gy0}" stroke="#fff" stroke-opacity=".14" stroke-width="26"/>' for k in range(int((gx1 - gx0) / 90)))
    s += f'<rect x="{cx - 60}" y="{base - 112}" width="120" height="112" fill="#2a2e38"/><rect x="{cx - 54}" y="{base - 106}" width="108" height="106" fill="url(#{gg})"/><path d="M{cx} {base - 106} L{cx} {base}" stroke="#2a2e38" stroke-width="5"/>'
    s += emblem(cx, base - H + 66, 46, th[3], th[4])
    s += pokeball_statue(cx - 210, 26, G) + pokeball_statue(cx + 204, 26, G)
    for x in (cx - 130, cx + 130): s += brazier(x, 20, G, 0.7) if theme in ('forge', 'gloam', 'rime', 'root', 'dune') else f'<rect x="{x - 3}" y="-90" width="6" height="96" fill="#3a3e48"/><rect x="{x - 16}" y="-104" width="32" height="16" fill="#e8ecf0" stroke="#3a3e48"/><ellipse cx="{x}" cy="-90" rx="40" ry="20" fill="#fff8d0" opacity=".2"/>'
    if theme == 'forge': s += f'<rect x="-10" y="{base - 6}" width="{Wp + 20}" height="8" fill="#ff7a2a"/>'
    if theme == 'gloam': s += ''.join(f'<circle cx="{x}" cy="{y}" r="7" fill="#c8f0ff"/><circle cx="{x}" cy="{y}" r="22" fill="#a8e8ff" opacity=".2"/>' for x, y in ((Wp * 0.2, base - H - 120), (Wp * 0.75, base - H - 180), (Wp * 0.9, -140)))
    if theme == 'root': s += ''.join(f'<path d="M{x} {base} C{x - 10} {base - H * 0.4} {x + 14} {base - H * 0.7} {x} {base - H}" stroke="#3f7a2e" stroke-width="5" fill="none"/>' + ''.join(f'<ellipse cx="{x + (6 if k % 2 else -6)}" cy="{base - 30 - k * 36}" rx="9" ry="5" fill="#5aa84a"/>' for k in range(7)) for x in (30, Wp - 30))
    if theme == 'spark': s += ''.join(f'<path d="M{x} {base - 6} L{x + 16} {base + 10} L{x + 32} {base + 10} L{x + 16} {base - 6} Z" fill="#2a2e38"/>' for x in range(-8, int(Wp) + 8, 32)).join(['<g>', '</g>']).replace('<g>', f'<rect x="-8" y="{base - 6}" width="{Wp + 16}" height="16" fill="#f2c12e"/>', 1)
    return s, Wp, H + 360 + d * KY

# ---------------------------------------------------------------- arenas
def light(x, y, r=1.0): return ''   # export_buildings.py records these: the game makes them shine at night

def arena(wt, dt, theme):
    import buildings as _BW; wt = _BW.WT or wt
    Wp = wt * T; cx = Wp / 2; rx = Wp / 2; ry = dt * T * 0.3; H = 430; G, gdef = gold_def()   # three storeys of wall, a slim top (26 Nov 2026)
    th = {'green': ('#b8a888', '#4f9a3a', '#3f8a3a'), 'cinder': ('#4a4044', '#5a4a44', '#c8402a'), 'tide': ('#e8f0f4', '#3a9ad8', '#2a6aa8'),
          'frost': ('#c8d8e8', '#dff2ff', '#7ab8e8'), 'wisp': ('#4a4058', '#3a3a5a', '#8a5ad8'), 'volt': ('#c8ccd2', '#3a3e4a', '#f2c12e'),
          'dune': ('#d8b478', '#e8c890', '#c8402a'), 'halo': ('#f2efe6', '#8fd0a0', '#5aa8e8')}[theme]
    s = gdef + ground_shadow(0, Wp, ry * 1.6, 120)
    cy = -H - ry   # the rim's middle, seen from above
    g = uid('aw')
    s += f'<linearGradient id="{g}" x1="0" x2="1"><stop offset="0" stop-color="{sh(th[0], 0.85)}"/><stop offset=".3" stop-color="{sh(th[0], 1.12)}"/><stop offset="1" stop-color="{sh(th[0], 0.55)}"/></linearGradient>'
    # the outer wall: the front half of an oval, its arches, then the rim and the stands inside, the field in the middle
    s += f'<path d="M0 {cy} L0 {cy + H} A{rx} {ry} 0 0 0 {Wp} {cy + H} L{Wp} {cy} A{rx} {ry} 0 0 1 0 {cy} Z" fill="url(#{g})" stroke="#00000055"/>'
    for k in range(13):
        a = math.pi * (k + 0.5) / 13; x = cx - rx * math.cos(a); yb = cy + H + ry * math.sin(a)
        s += f'<path d="M{x - 14:.0f} {yb - 6:.0f} L{x - 14:.0f} {yb - 70:.0f} Q{x:.0f} {yb - 92:.0f} {x + 14:.0f} {yb - 70:.0f} L{x + 14:.0f} {yb - 6:.0f} Z" fill="{sh(th[0], 0.45)}"/>'
        s += f'<rect x="{x - 11:.0f}" y="{yb - 250:.0f}" width="22" height="56" rx="10" fill="{sh(th[0], 0.5)}"/><rect x="{x - 8:.0f}" y="{yb - 246:.0f}" width="16" height="22" rx="7" fill="#8ab0d0" opacity=".55"/>'   # the upper windows
        s += f'<rect x="{x - 4:.0f}" y="{yb - 380:.0f}" width="8" height="90" fill="{sh(th[0], 0.7)}"/>'                                                              # the top tier's ribs
    # the bands round the wall: above the arcade, under the windows, the team's colour near the top
    for dy, col, wd in ((112, sh(th[0], 0.62), 10), (170, sh(th[0], 1.2), 6), (276, sh(th[0], 0.62), 10), (H - 34, th[2], 22), (H - 8, sh(th[0], 1.25), 8)):
        s += f'<path d="M0 {cy + H - dy} A{rx} {ry} 0 0 0 {Wp} {cy + H - dy}" stroke="{col}" stroke-width="{wd}" fill="none"/>'
    s += f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="{sh(th[0], 1.15)}" stroke="#00000044"/>'
    for k, f in enumerate((0.92, 0.82, 0.72, 0.62)):   # tiers of seats, people dotted on them
        s += f'<ellipse cx="{cx}" cy="{cy + 6 * k}" rx="{rx * f}" ry="{ry * f}" fill="{sh(th[0], 0.95 - k * 0.08)}" stroke="#00000033"/>'
    rnd = random.Random(wt * 7 + len(theme))
    for _ in range(140):
        a = rnd.uniform(0, 2 * math.pi); f = rnd.uniform(0.62, 0.9)
        s += f'<circle cx="{cx + rx * f * math.cos(a):.0f}" cy="{cy + ry * f * math.sin(a):.0f}" r="2.6" fill="{rnd.choice(["#e05a4a", "#3a7ad8", "#f2c12e", "#ffffff", "#5aa84a"])}"/>'
    fw, fh = rx * 0.9, ry * 0.9
    s += f'<ellipse cx="{cx}" cy="{cy + 10}" rx="{rx * 0.56}" ry="{ry * 0.56}" fill="{th[1]}" stroke="#ffffff" stroke-width="3"/>'
    s += f'<rect x="{cx - rx * 0.36}" y="{cy + 10 - ry * 0.28}" width="{rx * 0.72}" height="{ry * 0.56}" fill="none" stroke="#ffffff" stroke-width="3" opacity=".85"/><path d="M{cx} {cy + 10 - ry * 0.28} L{cx} {cy + 10 + ry * 0.28}" stroke="#ffffff" stroke-width="3" opacity=".85"/><circle cx="{cx}" cy="{cy + 10}" r="{ry * 0.12}" fill="none" stroke="#ffffff" stroke-width="3" opacity=".85"/>'
    if theme == 'tide': s += ''.join(f'<rect x="{cx + dx - 26}" y="{cy + 2}" width="52" height="16" rx="4" fill="#e8dcc0" stroke="#8a7a5a"/>' for dx in (-rx * 0.25, rx * 0.25))
    if theme == 'cinder': s += f'<path d="M{cx - rx * 0.5} {cy + 10} Q{cx} {cy + 30} {cx + rx * 0.5} {cy + 4}" stroke="#ff7a2a" stroke-width="6" fill="none"/>'
    if theme == 'wisp': s += ''.join(f'<circle cx="{cx + rnd.uniform(-rx * .4, rx * .4):.0f}" cy="{cy + rnd.uniform(-ry * .3, ry * .3):.0f}" r="6" fill="#c8f0ff"/>' for _ in range(6))
    if theme == 'volt':   # a glass dome over it all
        gd = uid('vd')
        s += f'<radialGradient id="{gd}" cx=".35" cy=".25" r=".9"><stop offset="0" stop-color="#ffffff" stop-opacity=".55"/><stop offset="1" stop-color="#8ac8f0" stop-opacity=".18"/></radialGradient>'
        s += f'<path d="M0 {cy} A{rx} {rx * 0.7} 0 0 1 {Wp} {cy} A{rx} {ry} 0 0 1 0 {cy} Z" fill="url(#{gd})" stroke="#c8d8e8" stroke-width="3"/>' + ''.join(f'<path d="M{cx + rx * math.cos(a):.0f} {cy + ry * 0.3 * math.sin(a):.0f} Q{cx + rx * 0.5 * math.cos(a):.0f} {cy - rx * 0.6:.0f} {cx} {cy - rx * 0.7:.0f}" stroke="#c8d8e8" stroke-width="2" fill="none"/>' for a in [math.pi * k / 6 for k in range(7)])
    # a few small floodlights on the top rim, turned in over the field, and small lamps along the middle of the wall
    for a in (math.pi * 1.15, math.pi * 1.5, math.pi * 1.85, math.pi * 0.2, math.pi * 0.8):
        lx, ly = cx + rx * 0.97 * math.cos(a), cy + ry * 0.97 * math.sin(a)
        s += f'<rect x="{lx - 2:.1f}" y="{ly - 30:.1f}" width="4" height="30" fill="#5a6270"/><rect x="{lx - 9:.1f}" y="{ly - 38:.1f}" width="18" height="10" rx="2" fill="#3a3e48"/><rect x="{lx - 7:.1f}" y="{ly - 36:.1f}" width="14" height="6" rx="1" fill="#fff8d0"/>'
        s += light(lx, ly - 33, 1.6)
    for k in range(7):
        a = math.pi * (k + 0.5) / 7; x = cx - rx * math.cos(a); yb = cy + H + ry * math.sin(a) - 150
        s += f'<circle cx="{x:.1f}" cy="{yb:.1f}" r="5" fill="#ffe8a0" stroke="#8a6a3a" stroke-width="1.5"/>' + light(x, yb, 0.8)
    # the main gate, its banners and lights
    s += f'<path d="M{cx - 70} {cy + H + ry} L{cx - 70} {cy + H + ry - 80} Q{cx} {cy + H + ry - 118} {cx + 70} {cy + H + ry - 80} L{cx + 70} {cy + H + ry} Z" fill="#1e1a22" stroke="url(#{G})" stroke-width="8"/>'
    s += sign(cx, cy + H + ry - 150, {'green': 'GREENFIRE ARENA', 'cinder': 'CINDER RING', 'tide': 'TIDEBREAK ARENA', 'frost': 'FROSTSPIRE ARENA', 'wisp': 'WISPLIGHT ARENA', 'volt': 'VOLTAGE DOME', 'dune': 'MIRAGE ARENA', 'halo': 'CLOUDTOP ARENA'}[theme], '#2a2e38', '#f2e6b0', 30)
    for sg in (-1, 1): s += banner(cx + sg * 170 - (40 if sg > 0 else 0), cy + H + ry - 6, 190, th[2], G) + brazier(cx + sg * 105, cy + H + ry + 8, G, 0.8)
    for x in (12, Wp - 12): s += f'<rect x="{x - 6}" y="{cy - 160}" width="12" height="170" fill="#6a7078"/><rect x="{x - 26}" y="{cy - 176}" width="52" height="24" fill="#e8ecf0" stroke="#3a3e48"/><ellipse cx="{x}" cy="{cy - 150}" rx="60" ry="30" fill="#fff8d0" opacity=".15"/>'
    return s, Wp, -cy + ry + 240 + 40


# ---------------------------------------------------------------- the Pokémon Centers (the owner, 26 Nov 2026: "fix the
# remaining old design buildings, i think the pokemon centers are still moving"): white walls, a red roof with only a
# little of it showing, a red band with a big Poké Ball and the name, wide sliding glass doors under a red canopy, a
# second storey of windows, planters either side; the modern one (Voltaris City) in glass and steel with a red fin.
def pokeball_emblem(cx, cy, r):
    return (f'<circle cx="{cx}" cy="{cy}" r="{r + 4}" fill="#1e1a22"/><path d="M{cx - r} {cy} A{r} {r} 0 0 1 {cx + r} {cy} Z" fill="#e0393b"/>'
            f'<path d="M{cx - r} {cy} A{r} {r} 0 0 0 {cx + r} {cy} Z" fill="#f8f6f2"/><rect x="{cx - r}" y="{cy - 3}" width="{2 * r}" height="6" fill="#1e1a22"/>'
            f'<circle cx="{cx}" cy="{cy}" r="{r * 0.32:.1f}" fill="#f8f6f2" stroke="#1e1a22" stroke-width="4"/><path d="M{cx - r * 0.55:.1f} {cy - r * 0.6:.1f} q{r * 0.3:.1f} -{r * 0.25:.1f} {r * 0.6:.1f} -{r * 0.2:.1f}" stroke="#fff" stroke-opacity=".6" stroke-width="4" fill="none"/>')

def pokecenter(wt, modern=False):
    import buildings as _BW; wt = _BW.WT or wt
    Wp = wt * T; d = 1.3 * T; ox, oy = d * KX, -d * KY; H = 300 if not modern else 430
    door_at = _BW.DOOR_AT(wt) if _BW.DOOR_AT else 0.5; dcx = Wp * door_at
    wallc = '#f4f1ea' if not modern else '#dfe3ea'; red = '#d8423c'
    s = ground_shadow(0, Wp, d, 80)
    s += box(-14, 0, Wp + 28, 10, d + 24, '#d8d4ca')                                                          # a step all along
    base = -10
    s += box(0, base, Wp, H, d, wallc, top=red, side=sh(wallc, 0.78))                                           # the hall, its roof red on top
    if modern:   # glass upper floors between steel bands
        g = uid('pcg')
        s += f'<linearGradient id="{g}" x1="0" y1="0" x2=".4" y2="1"><stop offset="0" stop-color="#a8d4f0"/><stop offset="1" stop-color="#4a7aa8"/></linearGradient>'
        s += f'<rect x="10" y="{base - H + 40}" width="{Wp - 20}" height="{H - 210}" fill="url(#{g})"/>' + ''.join(f'<path d="M{x} {base - H + 40} L{x} {base - 170}" stroke="#6a7484" stroke-width="3"/>' for x in range(10, int(Wp), 48))
        s += ''.join(f'<path d="M10 {y} L{Wp - 10} {y}" stroke="#6a7484" stroke-width="5"/>' for y in (base - H + 40, base - 260, base - 170))
        fx = Wp * 0.16; s += box(fx - 26, base - 150, 52, H - 140, 14, red, top='#f06a60') + pokeball_emblem(fx, base - H + 70, 20)   # the red fin
    else:   # a row of upper windows with red sills
        for k in range(max(2, int(wt * 1.3))):
            x = 24 + k * (Wp - 48) / max(1, int(wt * 1.3) - 1) - 22
            if abs(x + 22 - dcx) < 60: continue
            s += f'<rect x="{x:.0f}" y="{base - H + 70}" width="44" height="52" rx="3" fill="#8ab8d8" stroke="#c8c4ba" stroke-width="4"/><rect x="{x - 2:.0f}" y="{base - H + 122}" width="48" height="6" fill="{red}"/>'
    # the red band with the Poké Ball and the name
    by = base - (170 if not modern else 160)
    s += f'<rect x="-6" y="{by - 44}" width="{Wp + 12}" height="44" fill="{red}" stroke="#8a1810" stroke-width="2"/><rect x="-6" y="{by - 44}" width="{Wp + 12}" height="8" fill="#f06a60"/>'
    s += pokeball_emblem(dcx, by - 22, 30)
    s += f'<text x="{dcx - 46:.0f}" y="{by - 13}" text-anchor="end" font-family="Arial Black" font-size="22" fill="#ffffff">POKÉMON</text><text x="{dcx + 46:.0f}" y="{by - 13}" font-family="Arial Black" font-size="22" fill="#ffffff">CENTER</text>'
    # ground floor: windows with blinds either side of the doors, the doors under a canopy
    for x in [x for x in range(22, int(Wp) - 70, 92) if abs(x + 35 - dcx) > 110]:
        s += f'<rect x="{x}" y="{base - 128}" width="70" height="80" rx="3" fill="#a8d0e8" stroke="#c8c4ba" stroke-width="4"/>' + ''.join(f'<path d="M{x + 3} {base - 120 + k * 10} L{x + 67} {base - 120 + k * 10}" stroke="#ffffff" stroke-opacity=".6" stroke-width="2"/>' for k in range(4))
    s += glass_doors(dcx, 120, 124, '#c83a2a').replace('y="-', f'y="{base}-').replace(f'y="{base}-', 'y="-') if False else f'<g transform="translate(0 {base})">{glass_doors(dcx, 120, 124, "#c83a2a")}</g>'
    s += box(dcx - 96, base - 132, 192, 14, 40, red, top='#f06a60', side='#8a1810')                              # the canopy
    for x in (dcx - 120, dcx + 104):                                                                           # planters with shrubs
        s += box(x, base + 4, 30, 26, 22, '#c8c4ba') + f'<circle cx="{x + 15}" cy="{base - 30}" r="18" fill="#4f9a44" stroke="#2f6a2a"/><circle cx="{x + 9}" cy="{base - 36}" r="7" fill="#7ac860"/>'
    return s, Wp, H + 60

# ---------------------------------------------------------------- the Poké Tool Shop and the regional shops
def wrench(cx, cy):
    return f'<circle cx="{cx}" cy="{cy}" r="20" fill="#e8ecf0" stroke="#2a2e38" stroke-width="3"/><path d="M{cx - 9} {cy + 9} L{cx + 6} {cy - 6}" stroke="#2a2e38" stroke-width="6" stroke-linecap="round"/><circle cx="{cx + 8}" cy="{cy - 8}" r="6" fill="none" stroke="#2a2e38" stroke-width="4"/>'

def display(Wp, items):   # what stands in a shop's two windows
    s = ''
    for x0, x1 in ((22, Wp / 2 - 56), (Wp / 2 + 56, Wp - 22)):
        n = max(1, int((x1 - x0 - 16) / 26))
        for j in range(n):
            x = x0 + 14 + j * (x1 - x0 - 28) / max(1, n - 1) if n > 1 else (x0 + x1) / 2
            s += items(x, j)
    return s

def shopE(wt, text, bg, wall='siding', tint='#e8dcc8', awn=None, rk='gable', rm='shingle', rt='#5a4032', seed=400, fg='#fff', items=None, stilts=0, snow=False, chim=None, h=32):
    s, Wp, Hp = build(wt, 1, wall, tint, rk, rm, rt, seed=seed, chim=chim, snow=snow, stilts=stilts,
                      shop={'sign': text, 'bg': bg, 'fg': fg, 'awning': awn, 'band': '#3a2a22', 'display': display(wt * T, items) if items else ''})
    return s, Wp, Hp

BOTTLE = lambda col: (lambda x, j: f'<rect x="{x - 5}" y="-58" width="10" height="20" rx="3" fill="{col[j % len(col)]}" stroke="#1e1a14"/><rect x="{x - 2}" y="-64" width="4" height="7" fill="#8a6a4a"/>')
CANDLE = lambda x, j: f'<rect x="{x - 4}" y="{-52 + (j % 3) * 4}" width="8" height="{22 - (j % 3) * 4}" fill="#f4e8c8" stroke="#8a7a5a"/><path d="M{x} {-58 + (j % 3) * 4} q-4 -6 0 -12 q4 6 0 12" fill="#ffb347"/><circle cx="{x}" cy="{-60 + (j % 3) * 4}" r="10" fill="#ffd27a" opacity=".25"/>'
FISH = lambda x, j: f'<ellipse cx="{x}" cy="-46" rx="11" ry="5" fill="{["#8ab0c8", "#c8784a", "#a8b8c0"][j % 3]}" stroke="#2a3a4a"/><path d="M{x + 10} -46 l7 -5 l0 10 Z" fill="#6a8aa0"/>'
CUP = lambda x, j: f'<path d="M{x - 7} -62 L{x + 7} -62 L{x + 5} -38 L{x - 5} -38 Z" fill="{["#f4c8d8", "#c8e8c0", "#e8d8a8"][j % 3]}" stroke="#7a5a6a"/>' + ''.join(f'<circle cx="{x - 3 + k * 3}" cy="-42" r="1.6" fill="#3a2a22"/>' for k in range(3)) + f'<path d="M{x + 2} -62 L{x + 5} -72" stroke="#e05a4a" stroke-width="2"/>'
GADGET = lambda x, j: f'<rect x="{x - 8}" y="-62" width="16" height="24" rx="3" fill="#2a2e38"/><rect x="{x - 6}" y="-60" width="12" height="18" fill="{["#5ab8e8", "#8ae8a8", "#e8a85a"][j % 3]}"/>'
DRESS = lambda x, j: f'<circle cx="{x}" cy="-70" r="5" fill="#e8dcc8"/><path d="M{x - 6} -64 L{x + 6} -64 L{x + 12} -34 L{x - 12} -34 Z" fill="{["#e05a7a", "#3a7ad8", "#f2c12e"][j % 3]}"/>'
ANTIQUE = lambda x, j: [f'<path d="M{x - 8} -38 Q{x - 10} -60 {x} -64 Q{x + 10} -60 {x + 8} -38 Z" fill="#3a6a8a" stroke="#c8a040"/>', f'<circle cx="{x}" cy="-50" r="11" fill="#f4f0e0" stroke="#8a6a2a" stroke-width="3"/><path d="M{x} -50 L{x} -57 M{x} -50 L{x + 5} -50" stroke="#2a2a2a"/>', f'<rect x="{x - 9}" y="-58" width="18" height="20" fill="#8a5a3a" stroke="#c8a040"/>'][j % 3]
TOOL = lambda x, j: [wrench(x, -50).replace('r="20"', 'r="11"'), f'<path d="M{x - 8} -38 L{x + 6} -60" stroke="#8a6a4a" stroke-width="4"/><path d="M{x} -64 L{x + 14} -56 L{x + 8} -52 Z" fill="#8a929a"/>', f'<circle cx="{x}" cy="-48" r="10" fill="none" stroke="#c8a060" stroke-width="4"/>'][j % 3]
CONE = lambda x, j: f'<path d="M{x - 6} -50 L{x + 6} -50 L{x} -34 Z" fill="#d8a85a"/><circle cx="{x}" cy="-54" r="7" fill="{["#f4c8d8", "#fff4d0", "#8a5a3a"][j % 3]}"/>'

TRAINING = {   # wall, its colour, roof, roof material, roof colour, sign colour, extra
    'ember': ('stone', '#4a4044', 'hip', 'slate', '#2a2426', '#c8402a', {}), 'coast': ('stucco', '#eef4f8', 'hip', 'tile', '#2a6aa8', '#2a6aa8', {}),
    'snow': ('logs', '#7a5234', 'gable', 'shingle', '#7a2a2a', '#c8402a', {'snow': True}), 'marsh': ('siding', '#5a5040', 'gable', 'shingle', '#3a4a3a', '#3a5a3a', {'stilts': 26}),
    'dune': ('stucco', '#d8b478', 'flat', 'stucco', '#c8a468', '#c8402a', {}), 'halo': ('stucco', '#f2efe6', 'flat', 'stucco', '#e8e4da', '#5aa8e8', {}),
}
def training_center(theme, wt=7):
    """A Training Center (the owner, 26 Nov 2026: the buildings each town is missing), in the region's own materials."""
    w, tint, rk, rm, rt, bg, ex = TRAINING[theme]
    s, Wp, Hp = build(wt, 2, w, tint, rk, rm, rt, depth_t=4, seed=40 + len(theme), shop={'sign': 'TRAINING CENTER', 'bg': bg, 'band': '#2a2e38'}, win_w=90, win_h=80, **ex)
    s += f'<circle cx="{Wp - 40}" cy="{-2 * ST + 40}" r="22" fill="#ffffff" stroke="{bg}" stroke-width="6"/><path d="M{Wp - 52} {-2 * ST + 40} L{Wp - 28} {-2 * ST + 40} M{Wp - 40} {-2 * ST + 28} L{Wp - 40} {-2 * ST + 52}" stroke="{bg}" stroke-width="6"/>'
    return s, Wp, Hp

def toolshop(wt, theme=None):
    if theme == 'dune':   # the desert's: sand walls, a terracotta-striped awning, a stepped parapet, palms in pots
        s, Wp, Hp = shopE(wt, 'POKÉ TOOLS', '#2a5ab8', 'stucco', '#d8b478', ('#c8402a', '#f4e8c8'), 'flat', 'stucco', '#c8a468', 410, items=TOOL)
        s = box(-6, -ST - 30, Wp + 12, 16, 30, '#c8a468', top='#e0c08a') + box(Wp * 0.3, -ST - 46, Wp * 0.4, 18, 24, '#d8b478', top='#ecd09a') + s   # the stepped parapet behind the sign
        for x in (-30, Wp + 8): s += box(x, 0, 24, 24, 18, '#b8643a', top='#c8744a') + ''.join(f'<path d="M{x + 12} -24 q{dx} -30 {dx * 2.2:.0f} -44" stroke="#3f7a34" stroke-width="5" fill="none"/>' for dx in (-14, -6, 4, 12))
        return s, Wp, Hp
    if theme == 'halo':   # the sky's: white marble, a sky-blue awning, a gold cornice, marble columns either side
        s, Wp, Hp = shopE(wt, 'POKÉ TOOLS', '#2a5ab8', 'stucco', '#f2efe6', ('#5aa8e8', '#ffffff'), 'flat', 'stucco', '#e8e4da', 410, items=TOOL)
        G, gdef = gold_def()
        s += gdef + f'<rect x="-8" y="{-ST - 6}" width="{Wp + 16}" height="10" fill="url(#{G})"/>'
        for x in (-4, Wp - 22): s += column(x + 13, 0, ST - 4, 11)
        return s, Wp, Hp
    return toolshop_plain(wt)

def toolshop_plain(wt):
    s, Wp, Hp = shopE(wt, 'POKÉ TOOLS', '#2a5ab8', 'panel', '#eef0f4', ('#2a5ab8', '#ffffff'), 'flat', 'stucco', '#8aa0c0', 410, items=TOOL)
    return s + wrench(Wp - 40, -ST - 20), Wp, Hp

def lifeguard_building():
    import props5
    from props import DEFS
    return props5.lifeguard_tower(), 128, 260

SHEET_E = [('Rootwood Gym', lambda: gym(7, 5, 'root'), 'lawn'), ('Cinderforge Gym', lambda: gym(7, 4, 'forge'), 'basalt_flagstones'), ('Tidecall Gym', lambda: gym(7, 4, 'tide'), 'concrete_pavers'),
           ('Rimehold Gym', lambda: gym(7, 5, 'rime'), 'snow'), ('Gloamhall Gym', lambda: gym(7, 5, 'gloam'), 'marsh'), ('Sparkworks Gym', lambda: gym(7, 5, 'spark'), 'concrete_pavers'),
           ('Greenfire Arena', lambda: arena(11, 5, 'green'), 'lawn'), ('Cinder Ring', lambda: arena(7, 3, 'cinder'), 'volcanic_ash'), ('Tidebreak Arena', lambda: arena(7, 4, 'tide'), 'beach_sand'),
           ('Frostspire Arena', lambda: arena(11, 5, 'frost'), 'snow'), ('Wisplight Arena', lambda: arena(11, 5, 'wisp'), 'marsh'), ('Voltage Dome', lambda: arena(11, 5, 'volt'), 'concrete_pavers'),
           ('Poké Tool Shop', lambda: toolshop(6), 'concrete_pavers')]
SHEET_F = [('Grill House', lambda: shopE(3, 'GRILL', '#6a2a1a', 'stone', '#6a625e', None, 'gable', 'slate', '#2a2830', 420, '#ffd8a8', chim=0.7, h=26), 'basalt_flagstones'),
           ('Ice Cream Parlor', lambda: shopE(3, 'ICE CREAM', '#e87aa8', 'siding', '#fce8f0', ('#e87aa8', '#ffffff'), 'gable', 'shingle', '#a8d8e8', 421, items=CONE), 'beach_sand'),
           ('Fish Market', lambda: shopE(3, 'FISH', '#2a6a8a', 'siding', '#d8e8f0', ('#2a6a8a', '#ffffff'), 'gable', 'metal', '#3a7a9a', 422, items=FISH), 'wooden_deck'),
           ('Grilled Squid', lambda: shopE(3, 'SQUID', '#c8502a', 'siding', '#f2e2c8', ('#c8502a', '#f6d24a'), 'gable', 'metal', '#c8502a', 423, chim=0.75), 'beach_sand'),
           ('Tea House', lambda: shopE(4, 'TEA', '#2a5a3a', 'logs', '#7a5234', ('#2a5a3a', '#e8dcc0'), 'gable', 'shingle', '#3a4a3a', 424, snow=True, items=CUP), 'snow'),
           ('Souvenirs', lambda: shopE(4, 'SOUVENIRS', '#7a2a3a', 'siding', '#e8dcc8', ('#a83a3a', '#f4f2ec'), 'gable', 'shingle', '#5a2a3a', 425, snow=True, items=ANTIQUE), 'snow'),
           ('Tea Room', lambda: shopE(5, 'TEA ROOM', '#3a4a2a', 'siding', '#6a5a44', None, 'gable', 'shingle', '#3a4a3a', 426, '#e8f0c0', items=CUP, stilts=26), 'marsh'),
           ('Apothecary', lambda: shopE(5, 'POTIONS', '#3a5a3a', 'siding', '#5a5040', None, 'front', 'shingle', '#3a5a3a', 427, '#c8ffc8', items=BOTTLE(['#5ad86a', '#8a5ad8', '#e05a5a']), stilts=26), 'marsh'),
           ('Candle Maker', lambda: shopE(5, 'CANDLES', '#6a4a2a', 'siding', '#7a6a50', None, 'gable', 'shingle', '#46553e', 428, '#ffe0a0', items=CANDLE, stilts=26), 'marsh'),
           ('Bait And Tackle', lambda: shopE(5, 'BAIT', '#2a4a5a', 'siding', '#6a5a44', None, 'gable', 'shingle', '#3a4a3a', 429, '#d8f0ff', items=FISH, stilts=26), 'marsh'),
           ('Antiques', lambda: shopE(5, 'ANTIQUES', '#4a3a2a', 'siding', '#4e4a3a', None, 'front', 'shingle', '#4f6a4a', 430, '#f2e0a8', items=ANTIQUE, stilts=26), 'marsh'),
           ('Bubble Tea', lambda: shopE(5, 'BUBBLE TEA', '#e87aa8', 'panel', '#fdf0f4', ('#e87aa8', '#ffffff'), 'flat', 'stucco', '#c8ccd2', 431, items=CUP), 'concrete_pavers'),
           ('Gadget Hub', lambda: shopE(5, 'GADGETS', '#1e3a5a', 'panel', '#e8ecf2', None, 'flat', 'stucco', '#8a9098', 432, '#8ae8ff', items=GADGET), 'concrete_pavers'),
           ('Fashion', lambda: shopE(5, 'FASHION', '#2a2a2e', 'panel', '#f4f2ee', ('#2a2a2e', '#f4f2ee'), 'flat', 'stucco', '#b8bcc2', 433, '#f2d68a', items=DRESS), 'concrete_pavers')]

if __name__ == '__main__':
    out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    for key, lst in (('e', SHEET_E), ('f', SHEET_F)):
        items = []
        for name, f, fl in lst:
            s, Wp, Hp = f(); items.append([name, s, Wp + 200, Hp, fl])
        (out / f'buildings_{key}.json').write_text(json.dumps({'items': items}), encoding='utf-8')
        print('ok', key, len(items))
