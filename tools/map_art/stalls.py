# Set 12 (the owner, 26 Nov 2026: "the Japanese-style food stalls ... stay under the rule for Japanese buildings but redo
# design as well. Make sure all other stalls in all regions will be redo too. Nothing will be left in old design"):
# every stall and small food shop, in the approved style, the Japanese ones kept Japanese (dark tiled roofs, timber,
# noren curtains, paper lanterns); the open-air markets of Cinderpeak (embers) and Sunspire (desert cloth).
import json, sys, pathlib, random, math
from buildings import build, sign, window, door, lamp, plant, sh, uid, wall_pattern, T, ST
from buildings25 import KX, KY, P, face, box, cyl, plume, ground_shadow, tex

def lantern(x, y, col='#e03a2e', text=''):
    g = uid('ln')
    return (f'<path d="M{x} {y - 10} L{x} {y}" stroke="#2a1a10" stroke-width="2"/><radialGradient id="{g}" cx=".4" cy=".35"><stop offset="0" stop-color="{sh(col, 1.45)}"/><stop offset="1" stop-color="{col}"/></radialGradient>'
            f'<ellipse cx="{x}" cy="{y + 18}" rx="13" ry="18" fill="url(#{g})" stroke="#2a1a10" stroke-width="1.4"/>'
            + ''.join(f'<path d="M{x - 13 + 1} {y + 18 + k * 6} Q{x} {y + 21 + k * 6} {x + 12} {y + 18 + k * 6}" stroke="{sh(col, 0.65)}" stroke-width=".8" fill="none"/>' for k in (-2, -1, 0, 1, 2))
            + f'<rect x="{x - 7}" y="{y - 1}" width="14" height="4" fill="#2a1a10"/><rect x="{x - 7}" y="{y + 34}" width="14" height="4" fill="#2a1a10"/>'
            + (f'<text x="{x}" y="{y + 23}" text-anchor="middle" font-family="Arial Black" font-size="11" fill="#fff4d0">{text}</text>' if text else '')
            + f'<ellipse cx="{x}" cy="{y + 18}" rx="34" ry="30" fill="{sh(col, 1.4)}" opacity=".16"/>')

def noren(x0, x1, y, col, panels=4, h=46, mark=None):
    w = (x1 - x0) / panels
    s = ''.join(f'<path d="M{x0 + k * w + 1:.0f} {y} L{x0 + (k + 1) * w - 1:.0f} {y} L{x0 + (k + 1) * w - 2:.0f} {y + h} L{x0 + k * w + 2:.0f} {y + h} Z" fill="{col}" stroke="{sh(col, 0.6)}"/>' for k in range(panels))
    s += f'<rect x="{x0 - 4}" y="{y - 5}" width="{x1 - x0 + 8}" height="6" fill="#6a4424"/>'
    if mark: s += f'<circle cx="{(x0 + x1) / 2}" cy="{y + h / 2}" r="{h * 0.26}" fill="#f4efe2" opacity=".92"/>' + mark((x0 + x1) / 2, y + h / 2)
    return s

def tiled_roof(x0, x1, y, depth, col='#3a3e48', curve=True):
    """A Japanese roof of grey clay tiles, its eaves sweeping up at the corners."""
    pid, pdef = wall_pattern('tile', col, random.Random(int(x1)))
    L, R = x0 - 26, x1 + 26
    s = pdef + f'<path d="M{L} {y} Q{L + 12} {y - 6} {L + 30} {y - 4} L{R - 30} {y - 4} Q{R - 12} {y - 6} {R} {y} L{R - 34} {y - depth} L{L + 34} {y - depth} Z" fill="url(#{pid})" stroke="{sh(col, 0.5)}" stroke-width="2"/>'
    s += f'<path d="M{L} {y} Q{L + 12} {y - 6} {L + 30} {y - 4} L{R - 30} {y - 4} Q{R - 12} {y - 6} {R} {y}" stroke="{sh(col, 0.4)}" stroke-width="6" fill="none"/>'
    s += f'<path d="M{L + 34} {y - depth} L{R - 34} {y - depth}" stroke="{sh(col, 0.45)}" stroke-width="9" stroke-linecap="round"/>'
    s += f'<path d="M{L + 30} {y - depth - 2} q-8 -10 -2 -16 M{R - 30} {y - depth - 2} q8 -10 2 -16" stroke="{sh(col, 0.45)}" stroke-width="5" fill="none"/>'
    return s

# ---------------------------------------------------------------- street stalls (yatai)
def yatai(wt, colour, sign_text, food, roof='cloth', smoke=False, text_col='#1c1f2b', board='#fff3c4', lan_col='#e03a2e', lan_text=''):
    Wp = wt * T; cx = Wp / 2; d = 46
    s = ground_shadow(0, Wp, d, 30)
    for x in (10, Wp - 10):   # cart wheels
        s += f'<circle cx="{x + 18 if x < cx else x - 18}" cy="-24" r="24" fill="#3a2a1e" stroke="#1a120a" stroke-width="3"/><circle cx="{x + 18 if x < cx else x - 18}" cy="-24" r="6" fill="#8a6a44"/>' + ''.join(f'<path d="M{(x + 18 if x < cx else x - 18)} -24 L{(x + 18 if x < cx else x - 18) + 22 * math.cos(a):.1f} {-24 + 22 * math.sin(a):.1f}" stroke="#6a4a2a" stroke-width="2"/>' for a in [k * math.pi / 4 for k in range(8)])
    s += box(6, -20, Wp - 12, 70, d, '#8a5a34', top='#a8744a')                                         # the counter and its cupboard
    s += ''.join(f'<path d="M{x} -24 L{x} -86" stroke="#6a4424" stroke-width="1.5"/>' for x in range(20, int(Wp) - 10, 22))
    s += food(cx, -96, Wp)                                                                         # what is cooking on top
    for x in (14, Wp - 22): s += box(x, -88, 10, 160, 10, '#5a3a20')                                  # the poles
    if roof == 'cloth':
        n = int(Wp / 30); w = (Wp + 30) / n
        s += ''.join(f'<path d="M{-15 + k * w:.0f} -248 L{-15 + (k + 1) * w:.0f} -248 L{-15 + (k + 1) * w + 6:.0f} -212 L{-15 + k * w + 6:.0f} -212 Z" fill="{colour if k % 2 == 0 else "#ffffff"}" stroke="{sh(colour, 0.6)}" stroke-width=".8"/>' for k in range(n))
        s += ''.join(f'<path d="M{-9 + k * w:.0f} -212 Q{-9 + (k + 0.5) * w:.0f} -200 {-9 + (k + 1) * w:.0f} -212 Z" fill="{colour if k % 2 == 0 else "#ffffff"}"/>' for k in range(n))
        s += face([(-15, -248), (Wp + 15, -248), (Wp + 15 + 30 * KX, -248 - 30 * KY), (-15 + 30 * KX, -248 - 30 * KY)], sh(colour, 1.1), 1.0)
    else:
        s += tiled_roof(0, Wp, -232, 44, '#3a3e48')
    s += f'<rect x="{cx - Wp * 0.36}" y="-228" width="{Wp * 0.72}" height="30" rx="3" fill="{board}" stroke="#3a2a1e" stroke-width="2"/><text x="{cx}" y="-206" text-anchor="middle" font-family="Arial Black" font-size="19" fill="{text_col}">{sign_text}</text>'
    s += noren(20, Wp - 20, -196, colour if roof != 'cloth' else '#2a3a6a', panels=max(3, wt + 1), h=36)
    s += lantern(14, -200, lan_col, lan_text) + lantern(Wp - 14, -200, lan_col, lan_text)
    if smoke: s += plume(cx, -120, n=10, drift=0.6, size=0.45, col='#f4f4f4', seed=wt)
    return s, Wp, 300

def takoyaki_food(cx, y, Wp):
    s = f'<rect x="{cx - 50}" y="{y - 4}" width="100" height="16" rx="3" fill="#2a2a2e"/>'
    return s + ''.join(f'<circle cx="{cx - 40 + (k % 6) * 16}" cy="{y + 2 - (k // 6) * 5}" r="6" fill="#c98a4a" stroke="#7a4a22"/>' for k in range(12)) + '<path d="M%d %d l10 -14" stroke="#e8e0c8" stroke-width="2"/>' % (cx + 50, y)

def sushi_food(cx, y, Wp):
    s = f'<rect x="{cx - 56}" y="{y + 2}" width="112" height="8" fill="#6a4424"/>'
    for k in range(8):
        x = cx - 50 + k * 14; s += f'<rect x="{x}" y="{y - 6}" width="11" height="8" rx="3" fill="#f8f4ea"/><rect x="{x}" y="{y - 9}" width="11" height="5" rx="2" fill="{["#ff8a6a", "#e84a3a", "#f2c12e", "#ff8a6a"][k % 4]}"/>'
    return s

def taiyaki_food(cx, y, Wp):
    return ''.join(f'<path d="M{cx - 44 + k * 22} {y} q8 -8 16 0 q-8 8 -16 0 Z" fill="#d99a4a" stroke="#8a5a22"/><path d="M{cx - 28 + k * 22} {y} l5 -4 l0 8 Z" fill="#c8843a"/>' for k in range(5))

def yakitori_food(cx, y, Wp):
    s = f'<rect x="{cx - 54}" y="{y - 2}" width="108" height="14" fill="#2a2a2e"/><rect x="{cx - 50}" y="{y}" width="100" height="6" fill="#ff7a2a" opacity=".85"/>'
    return s + ''.join(f'<path d="M{cx - 46 + k * 13} {y - 2} L{cx - 40 + k * 13} {y - 16}" stroke="#e8d8b0" stroke-width="1.5"/>' + ''.join(f'<circle cx="{cx - 45 + k * 13 + j * 2}" cy="{y - 4 - j * 4}" r="3" fill="#8a4a22"/>' for j in range(3)) for k in range(8))

def boba_kiosk():
    Wp = 2 * T; cx = Wp / 2; d = 50
    s = ground_shadow(0, Wp, d, 30) + box(4, 0, Wp - 8, 110, d, '#7fd1c7', top='#a8e8e0')
    s += f'<rect x="12" y="-104" width="{Wp - 24}" height="50" fill="#2f8a8a"/>' + ''.join(f'<path d="M{20 + k * 22} -66 L{34 + k * 22} -66 L{32 + k * 22} -40 L{22 + k * 22} -40 Z" fill="{["#f4c8d8", "#c8e8c0", "#e8d8a8", "#c8a07a"][k % 4]}" stroke="#2a4a4a"/>' for k in range(4))
    s += ''.join(f'<path d="M{-8 + k * 18} -170 L{10 + k * 18} -170 L{12 + k * 18} -140 L{-6 + k * 18} -140 Z" fill="{"#2f8a8a" if k % 2 else "#ffffff"}"/>' for k in range(8))
    s += f'<rect x="{cx - 48}" y="-200" width="96" height="28" rx="6" fill="#ffffff" stroke="#2f8a8a" stroke-width="2"/><text x="{cx}" y="-180" text-anchor="middle" font-family="Arial Black" font-size="16" fill="#2f8a8a">BOBA</text>'
    s += box(Wp / 2 - 30, -110, 60, 6, 40, '#5a3a20')[:0] + ''.join(f'<rect x="{x}" y="-170" width="6" height="64" fill="#5a3a20"/>' for x in (2, Wp - 8))
    return s, Wp, 250

# ---------------------------------------------------------------- Japanese shop buildings (machiya)
def machiya(wt, storeys, sign_text, col, food_mark=None, snow=False, steam=False, goods=None, seed=500):
    Wp = wt * T; cx = Wp / 2; H = storeys * ST + 10
    wallp, pdef = wall_pattern('stucco', '#efe6d2', random.Random(seed))
    s = pdef + f'<path d="M0 0 L{Wp} 0 L{Wp + 40} 26 L40 26 Z" fill="#000" opacity=".22"/>'
    s += f'<rect x="0" y="{-H}" width="{Wp}" height="{H}" fill="url(#{wallp})"/>'
    s += ''.join(f'<rect x="{x}" y="{-H}" width="9" height="{H}" fill="#3a2616"/>' for x in (0, Wp - 9, cx - 4))           # dark timber frame
    s += f'<rect x="0" y="-18" width="{Wp}" height="18" fill="#4a3a2a"/>'
    if storeys > 1:   # the upper floor: lattice windows under a small roof
        s += tiled_roof(0, Wp, -ST + 4, 30, '#3a3e48') + ''.join(f'<rect x="{x}" y="{-H + 26}" width="76" height="60" fill="#f4efe2" stroke="#3a2616" stroke-width="3"/>' + ''.join(f'<path d="M{x + j * 12.6:.0f} {-H + 26} L{x + j * 12.6:.0f} {-H + 86}" stroke="#3a2616" stroke-width="1.4"/>' for j in range(1, 6)) for x in (22, Wp - 98))
    # the shopfront: an open counter, a noren over the door, lanterns, a hanging sign
    s += f'<rect x="16" y="-118" width="{Wp - 32}" height="100" fill="#2a1a10"/>'
    if goods: s += goods(cx, -40, Wp)
    s += f'<rect x="16" y="-40" width="{Wp - 32}" height="22" fill="#8a5a34"/><rect x="16" y="-42" width="{Wp - 32}" height="4" fill="#c8945a"/>'
    s += noren(26, Wp - 26, -118, col, panels=max(3, wt + 1), h=44, mark=food_mark)
    s += tiled_roof(0, Wp, -H, 56, '#3a3e48')
    s += lantern(8, -150, '#e03a2e') + lantern(Wp - 8, -150, '#e03a2e')
    if snow: s += f'<path d="M-20 {-H - 18} Q{cx} {-H - 30} {Wp + 20} {-H - 18} L{Wp - 8} {-H - 56} L8 {-H - 56} Z" fill="#f8fbff" opacity=".9"/>' + ''.join(f'<path d="M{x - 2.5} {-H + 2} L{x + 2.5} {-H + 2} L{x} {-H + 14 + (x * 3) % 12}" fill="#e4f4fc"/>' for x in range(-10, int(Wp) + 10, 16))
    if steam: s += plume(Wp - 40, -H - 40, n=10, drift=0.6, size=0.5, seed=seed)
    s += f'<rect x="{cx - 4}" y="{-H - 74}" width="8" height="24" fill="#3a2616"/>' + sign(cx, -H - 104, sign_text, '#3a2616', '#f4efe2', 28).replace('rx="4"', 'rx="2"')   # the shop's name board on the ridge
    return s, Wp, H + 200

def bowl_mark(x, y): return f'<path d="M{x - 9} {y - 1} Q{x} {y + 10} {x + 9} {y - 1} Z" fill="#c8302a"/><path d="M{x - 6} {y - 5} q2 -5 0 -9 M{x} {y - 5} q2 -5 0 -9 M{x + 6} {y - 5} q2 -5 0 -9" stroke="#c8302a" stroke-width="1.6" fill="none"/>'
def fish_mark(x, y): return f'<path d="M{x - 9} {y} q9 -8 16 0 q-7 8 -16 0 Z M{x + 7} {y} l6 -5 l0 10 Z" fill="#1f2f6a"/>'
def dango_mark(x, y): return f'<path d="M{x - 9} {y + 9} L{x + 9} {y - 9}" stroke="#8a6a44" stroke-width="2"/>' + ''.join(f'<circle cx="{x - 5 + k * 5}" cy="{y + 5 - k * 5}" r="4" fill="{c}"/>' for k, c in enumerate(('#f2a0b8', '#ffffff', '#8ac87a')))
def octo_mark(x, y): return f'<circle cx="{x}" cy="{y - 2}" r="6" fill="#e05a4a"/>' + ''.join(f'<path d="M{x - 5 + k * 3.3:.0f} {y + 3} q{(k % 2) * 3 - 1} 5 0 7" stroke="#e05a4a" stroke-width="2" fill="none"/>' for k in range(4))
def taiyaki_mark(x, y): return f'<path d="M{x - 9} {y} q9 -8 16 0 q-7 8 -16 0 Z M{x + 7} {y} l6 -5 l0 10 Z" fill="#d99a4a"/>'

def goods_line(items):
    return lambda cx, y, Wp: ''.join(items(cx - Wp / 2 + 30 + k * 26, y) for k in range(int((Wp - 50) / 26)))

def general_store(wt=4):
    return machiya(wt, 2, 'GENERAL', '#2f6a3a', goods=goods_line(lambda x, y: f'<rect x="{x - 8}" y="{y - 18}" width="16" height="18" fill="{["#e05a4a", "#f2c12e", "#3a7ad8", "#5aa84a"][int(x) % 4]}" stroke="#2a1a10"/>'), seed=511)

# ---------------------------------------------------------------- open-air markets (Cinderpeak embers, Sunspire cloth)
def market(kind, desert=False):
    Wp = 3 * T; cx = Wp / 2; d = 70
    goods = {'minerals': ('#b07cff', '#5ee0d0', 'GEMS'), 'ores': ('#8a8f9a', '#d0a040', 'ORES'), 'fossils': ('#e8d8b0', '#a8906a', 'FOSSILS'), 'charms': ('#ff7a2a', '#ffd27a', 'CHARMS')}[kind]
    canopy = ('#c8643a', '#f2e2c8') if desert else ('#3a2426', '#ff9a3a')
    s = ground_shadow(0, Wp, d, 40)
    s += box(10, 0, Wp - 20, 54, d, '#6a4424' if not desert else '#b8905a', top='#8a6040' if not desert else '#d8b080')   # the table
    rng = random.Random(len(kind))
    for k in range(9):   # the goods laid out on it
        x = 26 + (k % 5) * (Wp - 52) / 4 + (k // 5) * 18 + d * KX * 0.3 * (k // 5); y = -58 - (k // 5) * 18
        c = goods[k % 2]
        if kind == 'minerals': s += f'<path d="M{x - 8} {y} L{x - 3} {y - 22} L{x + 2} {y - 6} L{x + 6} {y - 18} L{x + 9} {y} Z" fill="{c}" stroke="{sh(c, 0.5)}"/><path d="M{x - 3} {y - 22} L{x - 1} {y - 4}" stroke="#fff" stroke-opacity=".6"/>'
        elif kind == 'ores': s += f'<path d="M{x - 10} {y} Q{x - 12} {y - 12} {x - 2} {y - 14} Q{x + 10} {y - 14} {x + 10} {y} Z" fill="{c}" stroke="{sh(c, 0.5)}"/><circle cx="{x - 2}" cy="{y - 8}" r="2.5" fill="#fff4b0"/>'
        elif kind == 'fossils': s += f'<ellipse cx="{x}" cy="{y - 6}" rx="11" ry="8" fill="{c}" stroke="{sh(c, 0.5)}"/><path d="M{x} {y - 6} m-6 0 a6 4 0 1 1 6 4 a3 2 0 1 1 0 -4" stroke="#8a6a44" fill="none" stroke-width="1.4"/>'
        else: s += f'<circle cx="{x}" cy="{y - 8}" r="8" fill="{c}" stroke="#7a1a1a" stroke-width="1.5"/><path d="M{x} {y - 16} L{x} {y - 26}" stroke="#7a1a1a" stroke-width="1.5"/><circle cx="{x}" cy="{y - 8}" r="14" fill="{c}" opacity=".18"/>'
    for x in (6, Wp - 14): s += box(x, 0, 8, 190, 8, '#5a3a20')
    n = 6; w = (Wp + 40) / n
    s += ''.join(f'<path d="M{-20 + k * w:.0f} -196 L{-20 + (k + 1) * w:.0f} -196 L{-20 + (k + 1) * w + 8:.0f} -160 L{-20 + k * w + 8:.0f} -160 Z" fill="{canopy[k % 2]}" stroke="{sh(canopy[0], 0.6)}" stroke-width=".8"/>' for k in range(n))
    s += ''.join(f'<path d="M{-12 + k * w:.0f} -160 Q{-12 + (k + 0.5) * w:.0f} -146 {-12 + (k + 1) * w:.0f} -160 Z" fill="{canopy[k % 2]}"/>' for k in range(n))
    s += face([(-20, -196), (Wp + 20, -196), (Wp + 20 + d * KX, -196 - d * KY), (-20 + d * KX, -196 - d * KY)], sh(canopy[0], 1.25), 1.0)
    s += f'<rect x="{cx - 50}" y="-150" width="100" height="26" rx="4" fill="{canopy[0]}" stroke="{canopy[1]}" stroke-width="2"/><text x="{cx}" y="-131" text-anchor="middle" font-family="Arial Black" font-size="15" fill="{canopy[1]}">{goods[2]}</text>'
    if not desert: s += ''.join(f'<circle cx="{x}" cy="-150" r="5" fill="#ffb347"/><circle cx="{x}" cy="-150" r="16" fill="#ff9a3a" opacity=".2"/>' for x in (14, Wp - 14))
    return s, Wp, 270

def desert_general():
    s, Wp, Hp = build(3, 1, 'stucco', '#d8a878', 'flat', 'stucco', '#c89868', seed=520, shop={'sign': 'GENERAL', 'bg': '#8a4a22', 'fg': '#fff0d0', 'band': '#6a3a1a', 'awning': ('#c8643a', '#f2e2c8')})
    return s, Wp, Hp

SHEET = [('Takoyaki Stall', lambda: yatai(3, '#e0393b', 'TAKOYAKI', takoyaki_food, lan_text=''), 'cobblestone'),
         ('Sushi Stall', lambda: yatai(3, '#1f2f6a', 'SUSHI', sushi_food, roof='tile', text_col='#1f2f6a', board='#ffffff'), 'cobblestone'),
         ('Taiyaki Stall', lambda: yatai(3, '#f2a93b', 'TAIYAKI', taiyaki_food, text_col='#7a4a22'), 'cobblestone'),
         ('Yakitori Stall', lambda: yatai(3, '#a83a2a', 'YAKITORI', yakitori_food, roof='tile', smoke=True, text_col='#a83a2a', board='#f4e7c4'), 'cobblestone'),
         ('Boba Kiosk', boba_kiosk, 'cobblestone'),
         ('Ramen Restaurant', lambda: machiya(5, 2, 'RAMEN', '#c8302a', bowl_mark, steam=True, goods=goods_line(lambda x, y: f'<path d="M{x - 9} {y - 6} Q{x} {y + 4} {x + 9} {y - 6} Z" fill="#c8302a"/>'), seed=501), 'cobblestone'),
         ('General Store', general_store, 'cobblestone'),
         ('Taiyaki Shop', lambda: machiya(3, 1, 'TAIYAKI', '#d98a2a', taiyaki_mark, seed=502), 'basalt_flagstones'),
         ('Sushi Shop', lambda: machiya(3, 1, 'SUSHI', '#1f2f6a', fish_mark, seed=503), 'concrete_pavers'),
         ('Takoyaki Shop', lambda: machiya(3, 1, 'TAKOYAKI', '#e0393b', octo_mark, seed=504), 'concrete_pavers'),
         ('Ramen Shop (Snow)', lambda: machiya(4, 1, 'RAMEN', '#c8302a', bowl_mark, snow=True, steam=True, seed=505), 'snow'),
         ('Dango Shop (Snow)', lambda: machiya(4, 1, 'DANGO', '#5a8a4a', dango_mark, snow=True, seed=506), 'snow'),
         ('Minerals Stall', lambda: market('minerals'), 'volcanic_ash'), ('Ores Stall', lambda: market('ores'), 'volcanic_ash'),
         ('Fossils Stall', lambda: market('fossils'), 'volcanic_ash'), ('Charms Stall', lambda: market('charms'), 'volcanic_ash'),
         ('Minerals Stall (Desert)', lambda: market('minerals', True), 'desert_sand'), ('Ores Stall (Desert)', lambda: market('ores', True), 'desert_sand'),
         ('Fossils Stall (Desert)', lambda: market('fossils', True), 'desert_sand'), ('Charms Stall (Desert)', lambda: market('charms', True), 'desert_sand'),
         ('General Store (Desert)', desert_general, 'desert_sand')]

if __name__ == '__main__':
    out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    items = []
    for name, f, fl in SHEET:
        s, Wp, Hp = f(); items.append([name, s, Wp + 200, Hp, fl])
    (out / 'stalls.json').write_text(json.dumps({'items': items}), encoding='utf-8')
    print('ok stalls', len(items))
