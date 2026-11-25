# The fourth set (the owner, 25 Nov 2026: "potted plants, rugs, the wooden sign that gives message, inside furnitures
# etc"). Same scale and style (about 1.9 cm a pixel; a person about 80 px tall): a bed about 2 m long, a table at hip
# height, a sofa seat at knee height. Indoor things stand on wood floor or ceramic tiles in the sheet; rugs lie flat (seen
# a little from above, as the map is). Writes props4.json for props_sheet2.mjs (SET=props4).
import json, sys, pathlib, math
from props import DEFS, shadow, L
from props2 import DEFS2
from props3 import DEFS3

DEFS4 = '''<linearGradient id="pot" x1="0" x2="1"><stop offset="0" stop-color="#7a3a22"/><stop offset=".4" stop-color="#c8693e"/><stop offset=".6" stop-color="#b05a34"/><stop offset="1" stop-color="#6a301c"/></linearGradient>
<linearGradient id="potw" x1="0" x2="1"><stop offset="0" stop-color="#b8b8b4"/><stop offset=".4" stop-color="#ffffff"/><stop offset="1" stop-color="#aeaeaa"/></linearGradient>
<linearGradient id="fabric" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#5a7fc4"/><stop offset="1" stop-color="#2e4d8a"/></linearGradient>
<linearGradient id="fabricr" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#d0605a"/><stop offset="1" stop-color="#8a2a28"/></linearGradient>
<linearGradient id="sheet" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#d8dde6"/></linearGradient>
<linearGradient id="screen" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#3a6aa8"/><stop offset=".5" stop-color="#9fd0ff"/><stop offset="1" stop-color="#2a4a7a"/></linearGradient>
<linearGradient id="pc_pink" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#ffd6e2"/><stop offset="1" stop-color="#f08ab0"/></linearGradient>
<linearGradient id="dark" x1="0" x2="1"><stop offset="0" stop-color="#2a2a30"/><stop offset=".5" stop-color="#4a4a54"/><stop offset="1" stop-color="#222228"/></linearGradient>
'''

def leaves(cx, cy, n, r, col='url(#leaf)', spread=1.0):
    out = ''
    for i in range(n):
        a = -math.pi / 2 + (i - (n - 1) / 2) * 0.42 * spread
        x, y = cx + math.cos(a) * r, cy + math.sin(a) * r * 0.9
        out += f'<path d="M{cx} {cy} Q{cx + (x - cx) * 0.3 - 6} {cy + (y - cy) * 0.6} {x:.1f} {y:.1f} Q{cx + (x - cx) * 0.6 + 6} {cy + (y - cy) * 0.4} {cx + 2} {cy} Z" fill="{col}" {L}/>'
    return out

# ---- potted plants
def pot_fern():
    return (shadow(50, 16) + f'<path d="M-18 -30 L18 -30 L14 0 L-14 0 Z" fill="url(#pot)" {L}/><rect x="-20" y="-34" width="40" height="6" rx="2" fill="url(#pot)" {L}/>'
            + leaves(0, -34, 9, 46, spread=1.3))

def pot_monstera():
    big = ''.join(f'<ellipse cx="{x}" cy="{y}" rx="16" ry="12" transform="rotate({a} {x} {y})" fill="url(#leaf)" {L}/>' for x, y, a in ((-22, -84, -30), (20, -90, 25), (-6, -112, -5), (26, -60, 40), (-28, -58, -40)))
    return (shadow(56, 16) + f'<path d="M-20 -40 L20 -40 L16 0 L-16 0 Z" fill="url(#potw)" {L}/>'
            '<path d="M0 -40 C-4 -60 -14 -76 -22 -84 M0 -40 C6 -62 14 -80 20 -90 M0 -40 L-6 -112 M0 -40 C12 -50 20 -56 26 -60 M0 -40 C-12 -48 -22 -54 -28 -58" fill="none" stroke="#3a6a2a" stroke-width="2"/>' + big)

def pot_cactus():
    return (shadow(40, 12) + f'<path d="M-14 -22 L14 -22 L11 0 L-11 0 Z" fill="url(#pot)" {L}/>'
            f'<path d="M-8 -22 L-8 -62 C-8 -72 8 -72 8 -62 L8 -22 Z" fill="url(#cactus)" {L}/>'
            f'<path d="M8 -40 L16 -40 C20 -40 22 -44 22 -50 L22 -56 C22 -60 16 -60 16 -56 L16 -48 L8 -48 Z" fill="url(#cactus)" {L}/>'
            '<circle cx="0" cy="-72" r="4" fill="#ff7aa8"/>')

def pot_flowers():
    fl = ''.join(f'<circle cx="{x}" cy="{y}" r="5" fill="{c}" stroke="#4a1f2a" stroke-width=".6"/><circle cx="{x}" cy="{y}" r="1.6" fill="#f6d24a"/>' for x, y, c in ((-14, -58, '#e8547a'), (0, -66, '#f6f2f6'), (14, -58, '#c58af0'), (-6, -50, '#e8547a'), (8, -48, '#f6f2f6')))
    return (shadow(46, 14) + f'<path d="M-16 -28 L16 -28 L12 0 L-12 0 Z" fill="url(#potw)" {L}/>'
            '<path d="M-20 -28 C-16 -44 16 -44 20 -28 Z" fill="#3d7a32"/>' + fl)

def pot_tree():
    return (shadow(60, 18) + f'<rect x="-22" y="-36" width="44" height="36" rx="3" fill="url(#dark)" {L}/>'
            f'<path d="M-3 -36 L-2 -100 L2 -100 L3 -36 Z" fill="url(#bark)" {L}/>'
            ''.join(f'<circle cx="{x}" cy="{y}" r="{r}" fill="url(#leaf)" {L}/>' for x, y, r in ((-18, -104, 16), (16, -108, 16), (0, -126, 18), (-6, -96, 12), (10, -94, 12))))

# ---- rugs (flat on the floor, seen a little from above)
def rug(c1, c2, c3, pattern):
    body = f'<path d="M-70 -8 L70 -8 L62 -58 L-62 -58 Z" fill="{c1}" {L}/><path d="M-62 -14 L62 -14 L56 -52 L-56 -52 Z" fill="none" stroke="{c2}" stroke-width="4"/>'
    fr = ''.join(f'<path d="M{x} -8 L{x} -2 M{x * 0.885:.1f} -58 L{x * 0.885:.1f} -64" stroke="{c3}" stroke-width="1.4"/>' for x in range(-66, 70, 6))
    return body + pattern + fr

def rug_persian():
    pat = '<path d="M0 -50 L22 -33 L0 -16 L-22 -33 Z" fill="#e8c46a" stroke="#5a1a1a"/><circle cx="0" cy="-33" r="6" fill="#2a4a8a"/><path d="M-48 -33 L-36 -40 L-24 -33 L-36 -26 Z M48 -33 L36 -40 L24 -33 L36 -26 Z" fill="#2a4a8a"/>'
    return rug('#8a2a2a', '#e8c46a', '#efe4cc', pat)

def rug_round():
    return (f'<ellipse cx="0" cy="-30" rx="66" ry="26" fill="#3a8a7a" {L}/><ellipse cx="0" cy="-30" rx="54" ry="20" fill="none" stroke="#f2e6c8" stroke-width="3"/>'
            '<ellipse cx="0" cy="-30" rx="34" ry="12" fill="none" stroke="#e8a04a" stroke-width="4"/><ellipse cx="0" cy="-30" rx="14" ry="5" fill="#f2e6c8"/>')

def rug_pokeball():
    return (f'<ellipse cx="0" cy="-30" rx="62" ry="24" fill="#f4f4f0" {L}/><path d="M-62 -30 A62 24 0 0 1 62 -30 Z" fill="#e0393b" {L}/>'
            '<path d="M-62 -30 L62 -30" stroke="#1a1a1a" stroke-width="5"/><ellipse cx="0" cy="-30" rx="14" ry="6" fill="#f4f4f0" stroke="#1a1a1a" stroke-width="3"/>')

def rug_striped():
    st = ''.join(f'<path d="M{-66 + i * 16} -8 L{-58 + i * 15.2:.1f} -58 L{-52 + i * 15.2:.1f} -58 L{-58 + i * 16} -8 Z" fill="{c}"/>' for i, c in enumerate(['#e8a04a', '#f2e6c8', '#3a6aa8', '#f2e6c8', '#e8a04a', '#f2e6c8', '#3a6aa8', '#f2e6c8', '#e8a04a']))
    return rug('#c8603a', '#f2e6c8', '#f2e6c8', st)

# ---- wooden message signs
def sign_board():
    return (shadow(70, 18) + f'<rect x="-4" y="-50" width="8" height="50" fill="url(#wood)" {L}/>'
            f'<rect x="-40" y="-88" width="80" height="44" rx="3" fill="url(#wood)" {L}/><rect x="-36" y="-84" width="72" height="36" rx="2" fill="#d8b98a" {L}/>'
            '<path d="M-28 -76 L22 -76 M-28 -68 L28 -68 M-28 -60 L14 -60" stroke="#5a3a1c" stroke-width="2.4" stroke-linecap="round"/>')

def sign_route():
    return (shadow(70, 18) + f'<rect x="-36" y="-50" width="7" height="50" fill="url(#wood)" {L}/><rect x="29" y="-50" width="7" height="50" fill="url(#wood)" {L}/>'
            f'<rect x="-44" y="-86" width="88" height="40" rx="4" fill="#2f6a3a" {L}/><rect x="-40" y="-82" width="80" height="32" rx="3" fill="none" stroke="#f2f2ea" stroke-width="2"/>'
            '<text x="0" y="-61" text-anchor="middle" font-family="Arial Black,Arial" font-size="15" fill="#f6f6ee">ROUTE 1</text>')

def sign_town():
    return (shadow(100, 22) + f'<rect x="-50" y="-70" width="8" height="70" fill="url(#bark)" {L}/><rect x="42" y="-70" width="8" height="70" fill="url(#bark)" {L}/>'
            f'<path d="M-60 -106 L60 -106 L56 -62 L-56 -62 Z" fill="url(#wood)" {L}/><path d="M-64 -108 L0 -124 L64 -108 Z" fill="#6e4024" {L}/>'
            '<text x="0" y="-86" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="13" fill="#3a2410">PINEWOOD</text>'
            '<text x="0" y="-70" text-anchor="middle" font-family="Georgia,serif" font-size="9" fill="#3a2410">VILLAGE</text>')

def sign_arrow():
    return (shadow(30) + f'<rect x="-3.4" y="-100" width="6.8" height="100" fill="url(#wood)" {L}/>'
            f'<path d="M-2 -94 L40 -94 L52 -84 L40 -74 L-2 -74 Z" fill="url(#wood)" {L}/>'
            '<text x="20" y="-80" text-anchor="middle" font-family="Arial" font-weight="700" font-size="9" fill="#3a2410">LAKE</text>'
            f'<path d="M2 -66 L-40 -66 L-52 -56 L-40 -46 L2 -46 Z" fill="url(#wood)" {L}/>'
            '<text x="-22" y="-52" text-anchor="middle" font-family="Arial" font-weight="700" font-size="9" fill="#3a2410">CAVE</text>')

# ---- furniture
def bed():
    return (shadow(150, 30, 0.22) +
            f'<rect x="-70" y="-60" width="140" height="44" rx="3" fill="url(#wood)" {L}/>'
            f'<rect x="-74" y="-90" width="12" height="90" rx="2" fill="url(#wood)" {L}/><rect x="62" y="-66" width="10" height="66" rx="2" fill="url(#wood)" {L}/>'
            f'<rect x="-62" y="-64" width="124" height="20" rx="6" fill="url(#sheet)" {L}/>'
            f'<path d="M-20 -64 L62 -64 L62 -44 L-20 -44 Z" fill="url(#fabric)" {L}/><path d="M-20 -60 L62 -60" stroke="#8fb0e8" stroke-width="2"/>'
            f'<rect x="-58" y="-76" width="30" height="16" rx="7" fill="url(#sheet)" {L}/>')

def table_chairs():
    def chair(x, flip):
        s = -1 if flip else 1
        return (f'<rect x="{x - 12}" y="-36" width="24" height="5" fill="url(#wood)" {L}/><path d="M{x - 10} -31 L{x - 10} 0 M{x + 10} -31 L{x + 10} 0" stroke="#5a3a1c" stroke-width="3"/>'
                f'<rect x="{x + s * 10 - (2 if s > 0 else 0)}" y="-70" width="4" height="40" fill="url(#wood)" {L}/>')
    return (shadow(150, 34, 0.22) + chair(-54, True) + chair(54, False) +
            f'<rect x="-40" y="-52" width="80" height="8" rx="2" fill="url(#wood)" {L}/><path d="M-34 -44 L-34 0 M34 -44 L34 0" stroke="#5a3a1c" stroke-width="4"/>'
            '<ellipse cx="-10" cy="-54" rx="8" ry="2.6" fill="#f4f4f0" stroke="#999"/><path d="M12 -60 L12 -54 L18 -54 L18 -60" fill="#e8c46a" stroke="#8a6014"/>')

def sofa():
    return (shadow(150, 30, 0.22) +
            f'<rect x="-70" y="-54" width="140" height="30" rx="8" fill="url(#fabricr)" {L}/>'
            f'<rect x="-64" y="-76" width="128" height="28" rx="8" fill="url(#fabricr)" {L}/>'
            f'<rect x="-76" y="-60" width="16" height="44" rx="6" fill="url(#fabricr)" {L}/><rect x="60" y="-60" width="16" height="44" rx="6" fill="url(#fabricr)" {L}/>'
            '<path d="M0 -76 L0 -26" stroke="#6a1e1c" stroke-width="1.4"/><path d="M-66 -16 L-66 0 M66 -16 L66 0" stroke="#3a2a1e" stroke-width="4"/>'
            f'<rect x="-50" y="-66" width="22" height="16" rx="5" fill="#f2c12e" {L}/>')

def bookshelf():
    books = ''
    import random
    r = random.Random(4)
    for row in range(4):
        x = -34
        while x < 32:
            w = r.randint(4, 7); h = r.randint(16, 22)
            c = r.choice(['#c0392b', '#2f6ad0', '#3fae4a', '#f2c12e', '#8e44ad', '#e67e22', '#f4f4f0', '#16a085'])
            books += f'<rect x="{x}" y="{-26 - row * 32 - h}" width="{w}" height="{h}" fill="{c}" stroke="#14161a" stroke-width=".6"/>'
            x += w + 0.6
    return (shadow(90, 24) + f'<rect x="-40" y="-140" width="80" height="140" fill="url(#wood)" {L}/>'
            + ''.join(f'<rect x="-36" y="{-26 - i * 32}" width="72" height="4" fill="#6e4424"/>' for i in range(4)) + books)

def tv_stand():
    return (shadow(110, 24) + f'<rect x="-50" y="-34" width="100" height="34" rx="3" fill="url(#wood)" {L}/><path d="M-50 -18 L50 -18 M0 -34 L0 0" stroke="#5a3a1c" stroke-width="1.6"/>'
            f'<rect x="-46" y="-92" width="92" height="54" rx="3" fill="#15161c" {L}/><rect x="-42" y="-88" width="84" height="46" fill="url(#screen)"/>'
            '<path d="M-36 -84 L-6 -46" stroke="#ffffff" stroke-width="3" opacity=".25"/><rect x="-6" y="-38" width="12" height="4" fill="#2a2a2e"/>')

def desk_pc():
    return (shadow(120, 26) + f'<rect x="-56" y="-52" width="112" height="7" fill="url(#wood)" {L}/><path d="M-50 -45 L-50 0 M50 -45 L50 0" stroke="#5a3a1c" stroke-width="5"/>'
            f'<rect x="20" y="-45" width="28" height="40" fill="url(#wood)" {L}/>'
            f'<rect x="-30" y="-100" width="56" height="38" rx="3" fill="#1a1c22" {L}/><rect x="-27" y="-97" width="50" height="32" fill="url(#screen)"/>'
            '<rect x="-4" y="-62" width="6" height="10" fill="#2a2a2e"/><rect x="-26" y="-58" width="40" height="6" rx="1.4" fill="#d8dce4" stroke="#14161a"/>'
            '<text x="-2" y="-77" text-anchor="middle" font-family="Arial Black" font-size="7" fill="#ffffff">POKéMON PC</text>')

def wardrobe():
    return (shadow(90, 22) + f'<rect x="-42" y="-160" width="84" height="160" rx="3" fill="url(#wood)" {L}/>'
            '<path d="M0 -156 L0 -6 M-38 -150 L-4 -150 L-4 -10 L-38 -10 Z M4 -150 L38 -150 L38 -10 L4 -10 Z" fill="none" stroke="#5a3a1c" stroke-width="1.6"/>'
            '<circle cx="-7" cy="-80" r="2.4" fill="#d8ac3c"/><circle cx="7" cy="-80" r="2.4" fill="#d8ac3c"/>')

def fridge():
    return (shadow(60, 18) + f'<rect x="-28" y="-150" width="56" height="150" rx="5" fill="url(#potw)" {L}/>'
            '<path d="M-28 -98 L28 -98" stroke="#9aa0a8" stroke-width="2"/><rect x="18" y="-140" width="4" height="30" rx="2" fill="#9aa0a8"/><rect x="18" y="-90" width="4" height="40" rx="2" fill="#9aa0a8"/>'
            '<rect x="-20" y="-134" width="10" height="8" fill="#f2c12e"/><rect x="-6" y="-130" width="8" height="10" fill="#e8547a"/>')

def stove():
    return (shadow(70, 20) + f'<rect x="-34" y="-62" width="68" height="62" rx="3" fill="#f2f2ee" {L}/><rect x="-28" y="-46" width="56" height="34" rx="2" fill="#1a1c22" {L}/>'
            f'<rect x="-36" y="-68" width="72" height="8" rx="2" fill="#2a2a30" {L}/><ellipse cx="-16" cy="-66" rx="9" ry="2.4" fill="#4a4a54"/><ellipse cx="16" cy="-66" rx="9" ry="2.4" fill="#4a4a54"/>'
            f'<path d="M6 -70 L6 -84 L26 -84 L26 -70 Z" fill="url(#metal)" {L}/><path d="M26 -80 L36 -82" stroke="#22262c" stroke-width="3"/>')

def fireplace():
    return (shadow(130, 28, 0.22) + f'<rect x="-60" y="-110" width="120" height="110" fill="url(#stone)" {L}/><rect x="-66" y="-116" width="132" height="10" fill="url(#wood)" {L}/>'
            f'<path d="M-34 0 L-34 -64 C-34 -80 34 -80 34 -64 L34 0 Z" fill="#1a1412" {L}/>'
            '<path d="M-20 0 C-26 -24 -10 -40 -4 -56 C2 -40 6 -36 10 -48 C16 -32 24 -20 18 0 Z" fill="url(#flame)"/>'
            '<path d="M-24 -4 L24 -4" stroke="#5a3a1c" stroke-width="5"/><ellipse cx="0" cy="-30" rx="60" ry="44" fill="url(#glow)" opacity=".35"/>'
            '<rect x="-46" y="-132" width="12" height="16" fill="#f2c12e" stroke="#14161a"/><circle cx="30" cy="-126" r="9" fill="#f4f4f0" stroke="#14161a"/>')

def clock():
    return (shadow(40, 14) + f'<rect x="-18" y="-170" width="36" height="170" rx="3" fill="url(#wood)" {L}/>'
            f'<circle cx="0" cy="-140" r="14" fill="#f8f4e8" {L}/><path d="M0 -140 L0 -150 M0 -140 L8 -136" stroke="#14161a" stroke-width="1.6"/>'
            '<rect x="-10" y="-110" width="20" height="70" rx="2" fill="url(#glass)" stroke="#14161a"/><path d="M0 -106 L0 -62" stroke="#d8ac3c" stroke-width="1.4"/><circle cx="0" cy="-60" r="6" fill="url(#gold)" stroke="#6a4c10"/>')

def floor_lamp():
    return (shadow(36) + f'<ellipse cx="0" cy="-2" rx="14" ry="4" fill="#2a2a30" {L}/><rect x="-2" y="-130" width="4" height="128" fill="url(#gold)" {L}/>'
            f'<path d="M-20 -130 L20 -130 L14 -160 L-14 -160 Z" fill="#f6ecd8" {L}/><ellipse cx="0" cy="-140" rx="40" ry="40" fill="url(#glow)" opacity=".5"/>')

def piano():
    keys = ''.join(f'<rect x="{-46 + i * 7}" y="-60" width="6.4" height="12" fill="#f8f8f4" stroke="#14161a" stroke-width=".5"/>' for i in range(13))
    black = ''.join(f'<rect x="{-42 + i * 7}" y="-60" width="3.6" height="7" fill="#111"/>' for i in (0, 1, 3, 4, 5, 7, 8, 10, 11))
    return (shadow(110, 26) + f'<rect x="-52" y="-120" width="104" height="72" rx="4" fill="#15151a" {L}/><rect x="-52" y="-48" width="104" height="10" fill="#15151a" {L}/>'
            + keys + black + '<path d="M-46 -38 L-46 0 M46 -38 L46 0" stroke="#15151a" stroke-width="6"/><path d="M-40 -112 L-20 -80" stroke="#ffffff" stroke-width="2" opacity=".25"/>')

# ---- Pokémon Center and Mart
def heal_machine():
    slots = ''.join(f'<circle cx="{x}" cy="{y}" r="6" fill="#e0393b" stroke="#14161a"/><path d="M{x - 6} {y} L{x + 6} {y}" stroke="#14161a" stroke-width="1.4"/><circle cx="{x}" cy="{y}" r="1.8" fill="#fff"/>' for x, y in ((-18, -72), (0, -72), (18, -72), (-18, -58), (0, -58), (18, -58)))
    return (shadow(80, 22) + f'<rect x="-34" y="-50" width="68" height="50" rx="4" fill="url(#pc_pink)" {L}/>'
            f'<path d="M-34 -50 L34 -50 L28 -84 L-28 -84 Z" fill="#e8eef6" {L}/>' + slots +
            f'<rect x="-14" y="-40" width="28" height="12" rx="2" fill="#15161c" {L}/><rect x="-11" y="-37" width="22" height="6" fill="#4af08a"/>'
            '<ellipse cx="0" cy="-70" rx="44" ry="30" fill="url(#star)" opacity=".35"/>')

def center_counter():
    return (shadow(200, 34, 0.2) + f'<rect x="-100" y="-56" width="200" height="56" fill="url(#pc_pink)" {L}/><rect x="-104" y="-62" width="208" height="10" rx="3" fill="#ffffff" {L}/>'
            '<path d="M-100 -30 L100 -30" stroke="#ffffff" stroke-width="3" opacity=".7"/>'
            '<circle cx="0" cy="-30" r="12" fill="#ffffff" stroke="#e0393b" stroke-width="2"/><path d="M-6 -30 L6 -30 M0 -36 L0 -24" stroke="#e0393b" stroke-width="4"/>'
            f'<rect x="50" y="-80" width="30" height="18" rx="2" fill="#15161c" {L}/><rect x="53" y="-77" width="24" height="12" fill="url(#screen)"/>')

def mart_shelf():
    items = ''
    cols = ['#e0393b', '#2f6ad0', '#f2c12e', '#3fae4a', '#c58af0', '#ffffff']
    for row in range(3):
        for i in range(8):
            c = cols[(i + row) % len(cols)]
            x = -46 + i * 12; y = -34 - row * 34
            if row == 0: items += f'<circle cx="{x + 5}" cy="{y - 7}" r="6" fill="{c}" stroke="#14161a" stroke-width=".8"/><path d="M{x - 1} {y - 7} L{x + 11} {y - 7}" stroke="#14161a" stroke-width="1"/>'
            else: items += f'<rect x="{x}" y="{y - 18}" width="10" height="16" rx="2" fill="{c}" stroke="#14161a" stroke-width=".8"/><rect x="{x + 2}" y="{y - 12}" width="6" height="4" fill="#ffffff" opacity=".7"/>'
    return (shadow(120, 28) + f'<rect x="-52" y="-120" width="104" height="120" rx="2" fill="#e8ecf2" {L}/>'
            + ''.join(f'<rect x="-50" y="{-30 - i * 34}" width="100" height="4" fill="#9aa4b2"/>' for i in range(3)) + items +
            '<rect x="-52" y="-128" width="104" height="10" rx="2" fill="#2f6ad0" stroke="#14161a"/><text x="0" y="-120" text-anchor="middle" font-family="Arial Black" font-size="8" fill="#ffffff">POKé MART</text>')

def cash_register():
    return (shadow(120, 28) + f'<rect x="-60" y="-52" width="120" height="52" fill="#2f6ad0" {L}/><rect x="-64" y="-58" width="128" height="8" rx="2" fill="#e8ecf2" {L}/>'
            f'<path d="M10 -58 L44 -58 L40 -80 L14 -80 Z" fill="url(#dark)" {L}/><rect x="17" y="-77" width="20" height="10" fill="#4af08a"/>'
            '<rect x="-40" y="-66" width="26" height="8" rx="2" fill="#f2c12e" stroke="#14161a"/>')

PROPS4 = [('Potted Fern', pot_fern), ('Potted Monstera', pot_monstera), ('Potted Cactus', pot_cactus), ('Potted Flowers', pot_flowers), ('Potted Tree', pot_tree),
          ('Persian Rug', rug_persian), ('Round Rug', rug_round), ('Poké Ball Rug', rug_pokeball), ('Striped Rug', rug_striped),
          ('Message Sign', sign_board), ('Route Sign', sign_route), ('Town Sign', sign_town), ('Direction Sign', sign_arrow),
          ('Bed', bed), ('Table And Chairs', table_chairs), ('Sofa', sofa), ('Bookshelf', bookshelf), ('TV Stand', tv_stand), ('Desk With PC', desk_pc),
          ('Wardrobe', wardrobe), ('Fridge', fridge), ('Stove', stove), ('Fireplace', fireplace), ('Grandfather Clock', clock), ('Floor Lamp', floor_lamp), ('Piano', piano),
          ('Healing Machine', heal_machine), ('Pokémon Center Counter', center_counter), ('Mart Shelf', mart_shelf), ('Mart Counter', cash_register)]

OUTDOOR = {'Message Sign': 'meadow', 'Route Sign': 'meadow', 'Town Sign': 'meadow', 'Direction Sign': 'dirt_path', 'Potted Tree': 'concrete_pavers'}
PC = {'Healing Machine', 'Pokémon Center Counter', 'Mart Shelf', 'Mart Counter', 'Fridge', 'Stove'}

if __name__ == '__main__':
    out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    floors = {n: OUTDOOR.get(n, 'ceramic_tiles' if n in PC else 'wood_floor') for n, _ in PROPS4}
    (out / 'props4.json').write_text(json.dumps({'defs': DEFS.replace('</defs>', DEFS2 + DEFS3 + DEFS4 + '</defs>'), 'props': [[n, f()] for n, f in PROPS4], 'floors': floors}), encoding='utf-8')
    print('ok set 4', len(PROPS4))
