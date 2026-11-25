# The fifth set (the owner, 25 Nov 2026: "check if all existing decorations are covered. Like the outside potted plants,
# big rocks, snowman, etc"): what the audit of the map's code found still missing after sets 1-4 (outdoor pots, the big
# rocks of every region, the igloo, the festive fir, the cave mouth, Team Rocket's keep, the lab console, the city's scrap
# heap, a picnic table). Trees, water edges and buildings have their own sets; Hoshiyuki Village is left as it is.
import json, sys, pathlib
from props import DEFS, shadow, L
from props2 import DEFS2
from props3 import DEFS3
from props4 import DEFS4, leaves

# ---- outdoor pots
def urn_terracotta():
    return (shadow(70, 20) + f'<path d="M-26 -50 C-36 -30 -30 -8 -18 0 L18 0 C30 -8 36 -30 26 -50 Z" fill="url(#pot)" {L}/>'
            f'<rect x="-30" y="-56" width="60" height="8" rx="3" fill="url(#pot)" {L}/><path d="M-28 -30 L28 -30" stroke="#7a3a22" stroke-width="2" opacity=".6"/>'
            + leaves(0, -56, 9, 50, spread=1.4) + '<circle cx="-14" cy="-86" r="5" fill="#e8547a"/><circle cx="12" cy="-92" r="5" fill="#f6d24a"/><circle cx="0" cy="-100" r="5" fill="#ffffff"/>')

def topiary():
    return (shadow(60, 18) + f'<path d="M-22 -40 L22 -40 L18 0 L-18 0 Z" fill="url(#blue)" {L}/><rect x="-24" y="-44" width="48" height="6" rx="2" fill="#1b3c74" {L}/>'
            f'<rect x="-2" y="-90" width="4" height="48" fill="url(#bark)" {L}/>'
            f'<circle cx="0" cy="-110" r="28" fill="url(#hedge)" {L}/><path d="M-14 -122 C-6 -128 6 -128 14 -122" stroke="#9fd27a" stroke-width="2" fill="none" opacity=".6"/>')

def stone_urn():
    fl = ''.join(f'<circle cx="{x}" cy="{y}" r="5" fill="{c}" stroke="#4a1f2a" stroke-width=".6"/>' for x, y, c in ((-24, -92, '#c58af0'), (-10, -100, '#ffffff'), (6, -98, '#e8547a'), (20, -92, '#f6d24a'), (-2, -88, '#c58af0')))
    return (shadow(70, 20) + f'<path d="M-14 0 L-10 -24 L10 -24 L14 0 Z" fill="url(#stone)" {L}/><path d="M-6 -24 L-6 -40 L6 -40 L6 -24 Z" fill="url(#stone)" {L}/>'
            f'<path d="M-32 -76 C-30 -50 -14 -40 0 -40 C14 -40 30 -50 32 -76 Z" fill="url(#stone)" {L}/><rect x="-36" y="-82" width="72" height="8" rx="3" fill="url(#stone)" {L}/>'
            '<path d="M-34 -82 C-26 -100 26 -100 34 -82 Z" fill="#3d7a32"/>' + fl + '<path d="M-30 -80 C-38 -64 -40 -50 -36 -40" stroke="#4f8a3c" stroke-width="3" fill="none"/>')

def hanging_basket():
    fl = ''.join(f'<circle cx="{x}" cy="{y}" r="4.4" fill="{c}"/>' for x, y, c in ((-46, -112, '#e8547a'), (-36, -116, '#ffffff'), (-26, -112, '#c58af0'), (-40, -104, '#f6d24a'), (-30, -102, '#e8547a')))
    return (shadow(30) + f'<rect x="-3" y="-170" width="6" height="170" fill="url(#green)" {L}/><path d="M0 -164 L-36 -164" stroke="#0e1e16" stroke-width="4"/>'
            '<path d="M-36 -164 L-50 -120 M-36 -164 L-22 -120" stroke="#3a2a1e" stroke-width="1.4"/>'
            f'<path d="M-56 -122 C-54 -98 -18 -98 -16 -122 Z" fill="url(#wood)" {L}/>' + fl +
            '<path d="M-48 -106 C-50 -92 -46 -84 -50 -76 M-24 -106 C-22 -94 -26 -86 -22 -80" stroke="#4f8a3c" stroke-width="2.4" fill="none"/>')

# ---- big rocks
def boulder(fill='url(#rock)', top=None, moss=False, glow=False):
    body = f'<path d="M-64 0 C-72 -30 -58 -70 -24 -82 C6 -92 44 -78 58 -50 C70 -26 64 -6 52 2 Z" fill="{fill}" {L}/>'
    cracks = '<path d="M-20 -70 C-14 -50 -22 -34 -12 -16 M18 -78 C22 -60 30 -50 26 -30" fill="none" stroke="#3e3a34" stroke-width="1.4" opacity=".7"/>'
    hi = '<path d="M-44 -60 C-30 -76 -6 -84 14 -82" fill="none" stroke="#ffffff" stroke-width="3" opacity=".25"/>'
    extra = ''
    if moss: extra += '<path d="M-60 -20 C-50 -40 -30 -46 -10 -42 C-24 -34 -40 -28 -56 -8 Z M10 -84 C24 -86 40 -80 48 -70 C34 -74 22 -74 10 -78 Z" fill="#5f8a3a" opacity=".9"/>'
    if top: extra += f'<path d="M-46 -64 C-34 -84 -2 -94 26 -86 C42 -80 54 -66 56 -58 C40 -64 24 -72 0 -72 C-20 -72 -34 -66 -46 -64 Z" fill="{top}" {L}/>'
    if glow: extra = '<path d="M-30 -60 L-14 -40 L-20 -18 M20 -72 L28 -46 L16 -24 M40 -40 L52 -20" fill="none" stroke="#ff8a1a" stroke-width="3"/><path d="M-30 -60 L-14 -40 L-20 -18 M20 -72 L28 -46 L16 -24" fill="none" stroke="#ffe08a" stroke-width="1"/><ellipse cx="0" cy="-40" rx="70" ry="50" fill="url(#glow)" opacity=".25"/>'
    return shadow(140, 34) + body + cracks + hi + extra

def granite(): return boulder()
def mossy(): return boulder('url(#moss)', moss=True)
def snowcap(): return boulder('url(#rock)', top='#f4f8ff')
def magma(): return boulder('url(#basalt)', glow=True)
def sandrock(): return boulder('url(#sandst)')

def rock_spire():
    return (shadow(110, 28) + f'<path d="M-46 0 C-40 -60 -34 -140 -14 -220 C-6 -240 8 -240 14 -222 C26 -170 40 -80 48 0 Z" fill="url(#basalt)" {L}/>'
            '<path d="M-30 -60 L30 -64 M-24 -120 L24 -124 M-16 -180 L16 -182" stroke="#5a565c" stroke-width="2" opacity=".7"/>'
            '<path d="M-14 -218 C-4 -228 8 -226 12 -216" fill="none" stroke="#7a767c" stroke-width="3" opacity=".7"/>')

# ---- tundra
def igloo():
    import math
    hw = lambda h: 72 * math.sqrt(max(0, 1 - (h / 60) ** 2)) - 3
    blocks = ''.join(f'<path d="M{-hw(h):.1f} {-h} L{hw(h):.1f} {-h}" stroke="#b8cce0" stroke-width="1.4"/>' for h in (16, 32, 46))
    joints = ''.join(f'<path d="M{x} {-a} L{x} {-b}" stroke="#b8cce0" stroke-width="1.2"/>' for x, a, b in ((-48, 0, 16), (40, 0, 16), (-56, 16, 32), (-12, 16, 32), (30, 16, 32), (-36, 32, 46), (8, 32, 46), (44, 32, 46), (-14, 46, 56), (16, 46, 56)))
    return (shadow(160, 40, 0.22) + f'<path d="M-72 0 C-72 -80 72 -80 72 0 Z" fill="url(#snowg)" {L}/>' + blocks + joints +
            f'<path d="M-22 0 L-22 -26 C-22 -42 22 -42 22 -26 L22 0 Z" fill="url(#snowg)" {L}/><path d="M-14 0 L-14 -24 C-14 -34 14 -34 14 -24 L14 0 Z" fill="#1e2a3a"/>')

def festive_fir():
    tiers = ''.join(f'<path d="M0 {-200 + i * 40} L{-24 - i * 16} {-150 + i * 40} L{24 + i * 16} {-150 + i * 40} Z" fill="#2f6a3a" {L}/>' for i in range(4))
    baubles = ''.join(f'<circle cx="{x}" cy="{y}" r="4.6" fill="{c}" stroke="#14161a" stroke-width=".6"/>' for x, y, c in ((-20, -156, '#e23a2e'), (16, -150, '#f2c12e'), (-34, -116, '#2f8fd0'), (30, -112, '#e23a2e'), (-6, -126, '#f2c12e'), (-46, -76, '#f2c12e'), (40, -74, '#2f8fd0'), (6, -86, '#e23a2e')))
    lights = ''.join(f'<circle cx="{x}" cy="{y}" r="2" fill="#fff3a0"/>' for x, y in ((-10, -176, ), (10, -170), (-26, -136), (22, -132), (-40, -96), (34, -94), (-54, -58), (50, -56)) if True)
    return (shadow(150, 34) + f'<rect x="-10" y="-30" width="20" height="30" fill="url(#bark)" {L}/>' + tiers +
            '<path d="M-50 -150 C-30 -142 30 -142 50 -150 M-66 -110 C-40 -100 40 -100 66 -110 M-82 -70 C-50 -60 50 -60 82 -70" stroke="#f4f8ff" stroke-width="3" fill="none" opacity=".8"/>'
            + baubles + lights + '<path d="M0 -222 L5 -208 L19 -208 L8 -200 L12 -186 L0 -194 L-12 -186 L-8 -200 L-19 -208 L-5 -208 Z" fill="url(#gold)" stroke="#6a4c10"/>')

# ---- the cave mouth
def cave_mouth():
    return (shadow(170, 30, 0.22) + f'<path d="M-84 0 C-90 -60 -70 -120 -20 -134 C30 -146 80 -110 86 -50 C88 -24 84 -8 80 0 Z" fill="url(#rock)" {L}/>'
            '<path d="M-44 0 C-48 -40 -34 -76 0 -80 C34 -76 48 -40 44 0 Z" fill="#14110f"/>'
            '<path d="M-44 0 C-48 -40 -34 -76 0 -80 C34 -76 48 -40 44 0" fill="none" stroke="#3a342c" stroke-width="4"/>'
            '<path d="M-70 -90 C-50 -110 -20 -124 10 -126 M40 -116 C56 -100 66 -80 70 -60" fill="none" stroke="#ffffff" stroke-width="3" opacity=".2"/>'
            '<path d="M-80 -20 C-70 -40 -60 -44 -50 -40 M54 -30 C64 -40 74 -40 80 -30" fill="#5f8a3a" opacity=".85"/>')

# ---- Team Rocket's keep
def gold_pillar():
    return (shadow(60) + f'<rect x="-24" y="-12" width="48" height="12" fill="url(#granite)" {L}/><rect x="-18" y="-220" width="36" height="208" fill="url(#granite)" {L}/>'
            + ''.join(f'<rect x="-20" y="{-60 - i * 60}" width="40" height="8" fill="url(#gold)" {L}/>' for i in range(3)) +
            f'<rect x="-26" y="-232" width="52" height="12" fill="url(#granite)" {L}/>')

def throne():
    return (shadow(110, 28) + f'<rect x="-46" y="-40" width="92" height="40" fill="url(#gold)" {L}/>'
            f'<path d="M-40 -40 L-40 -170 C-40 -190 40 -190 40 -170 L40 -40 Z" fill="url(#gold)" {L}/><path d="M-32 -48 L-32 -160 C-32 -176 32 -176 32 -160 L32 -48 Z" fill="url(#red)" {L}/>'
            f'<rect x="-38" y="-56" width="76" height="16" rx="4" fill="url(#red)" {L}/>'
            '<text x="0" y="-104" text-anchor="middle" font-family="Arial Black" font-size="38" fill="#f2cf6a" stroke="#6a1420" stroke-width="1.4">R</text>')

def persian_statue():
    return (shadow(90) + f'<rect x="-36" y="-46" width="72" height="46" fill="url(#granite)" {L}/><rect x="-40" y="-52" width="80" height="8" fill="url(#gold)" {L}/>'
            f'<path d="M-30 -52 C-34 -70 -22 -84 -4 -84 L18 -84 C30 -84 34 -70 30 -52 Z" fill="url(#gold)" {L}/>'
            f'<path d="M-6 -84 C-10 -110 0 -126 16 -126 C32 -126 40 -112 36 -96 C34 -88 26 -84 18 -84 Z" fill="url(#gold)" {L}/>'
            f'<path d="M2 -120 L-2 -138 L10 -124 Z M30 -120 L36 -138 L24 -124 Z" fill="url(#gold)" {L}/><ellipse cx="16" cy="-112" rx="5" ry="3" fill="#e23a2e"/>'
            '<path d="M30 -60 C44 -60 50 -74 46 -86" fill="none" stroke="#d8ac3c" stroke-width="5" stroke-linecap="round"/>')

def glow_tank():
    return (shadow(70, 20) + f'<rect x="-30" y="-20" width="60" height="20" fill="url(#metal)" {L}/><rect x="-30" y="-170" width="60" height="16" fill="url(#metal)" {L}/>'
            '<rect x="-24" y="-154" width="48" height="134" fill="#3af0c0" opacity=".5"/><rect x="-24" y="-154" width="48" height="134" fill="url(#glass)" stroke="#14161a"/>'
            + ''.join(f'<circle cx="{x}" cy="{y}" r="{r}" fill="#e8fff8" opacity=".8"/>' for x, y, r in ((-8, -40, 3), (6, -70, 2.4), (-4, -100, 3.4), (10, -126, 2))) +
            '<ellipse cx="0" cy="-90" rx="50" ry="80" fill="url(#ghost)" opacity=".25"/>')

# ---- lab and city
def lab_console():
    return (shadow(120, 26) + f'<path d="M-56 0 L-56 -50 L56 -50 L56 0 Z" fill="#e8ecf2" {L}/><path d="M-60 -50 L60 -50 L50 -70 L-50 -70 Z" fill="#c8ced8" {L}/>'
            + ''.join(f'<circle cx="{-40 + i * 12}" cy="-60" r="3" fill="{c}"/>' for i, c in enumerate(['#e23a2e', '#3fae4a', '#f2c12e', '#2f8fd0', '#e23a2e'])) +
            f'<rect x="10" y="-118" width="44" height="40" rx="3" fill="#1a1c22" {L}/><rect x="13" y="-115" width="38" height="34" fill="url(#screen)"/>'
            '<path d="M16 -96 L24 -104 L32 -92 L40 -108 L48 -98" fill="none" stroke="#4af08a" stroke-width="2"/><rect x="28" y="-78" width="8" height="8" fill="#2a2a2e"/>')

def scrap_heap():
    return (shadow(150, 30) + f'<path d="M-70 0 C-64 -30 -40 -60 -10 -66 C20 -70 50 -50 66 -20 L70 0 Z" fill="#5a524a" {L}/>'
            f'<rect x="-46" y="-50" width="30" height="20" fill="url(#rust)" {L}/><circle cx="20" cy="-40" r="16" fill="#1b1c20" {L}/><circle cx="20" cy="-40" r="7" fill="#8a8e96"/>'
            f'<path d="M-10 -66 L14 -90 L20 -84 L-4 -60 Z" fill="url(#metal)" {L}/><rect x="36" y="-26" width="26" height="14" fill="url(#blue)" {L}/>'
            '<path d="M-60 -10 L-36 -14 M40 -40 L58 -30" stroke="#8a8e96" stroke-width="3"/>')

def picnic_table():
    return (shadow(160, 36, 0.22) + f'<rect x="-70" y="-26" width="140" height="7" fill="url(#wood)" {L}/><rect x="-70" y="-8" width="140" height="0" fill="none"/>'
            f'<rect x="-60" y="-56" width="120" height="9" fill="url(#wood)" {L}/>'
            '<path d="M-44 -47 L-56 0 M-44 -47 L-30 0 M44 -47 L30 0 M44 -47 L56 0" stroke="#6e4424" stroke-width="4"/>'
            '<path d="M-52 -60 L-30 -60 L-30 -56" fill="none"/><rect x="-24" y="-64" width="30" height="8" rx="2" fill="#e8546a"/><rect x="14" y="-66" width="10" height="10" rx="2" fill="#f4f4f0" stroke="#999"/>')

def lifeguard_tower():
    legs = '<path d="M-44 0 L-30 -120 M44 0 L30 -120 M-38 -50 L38 -50 M-42 -20 L34 -100 M42 -20 L-34 -100" stroke="#e8e2d4" stroke-width="7" stroke-linecap="round"/>'
    return (shadow(130, 28) + legs +
            f'<rect x="-40" y="-128" width="80" height="10" fill="url(#wood)" {L}/><rect x="-34" y="-176" width="68" height="48" fill="url(#red)" {L}/>'
            '<rect x="-24" y="-168" width="48" height="22" fill="#cfe8f6" stroke="#14161a"/>'
            f'<path d="M-46 -176 L0 -204 L46 -176 Z" fill="#f4f4f0" {L}/><path d="M-12 -150 L12 -150 M0 -162 L0 -138" stroke="#ffffff" stroke-width="5"/>'
            f'<path d="M30 -120 L56 0" stroke="#c89a5a" stroke-width="4"/>' + ''.join(f'<path d="M{34 + i * 5} {-100 + i * 22} L{44 + i * 5} {-100 + i * 22}" stroke="#c89a5a" stroke-width="3"/>' for i in range(5)))

PROPS5 = [('Terracotta Urn', urn_terracotta), ('Topiary Pot', topiary), ('Stone Urn With Flowers', stone_urn), ('Hanging Basket', hanging_basket),
          ('Granite Boulder', granite), ('Mossy Boulder', mossy), ('Snow-Capped Boulder', snowcap), ('Magma Rock', magma), ('Sandstone Rock', sandrock), ('Rock Spire', rock_spire),
          ('Igloo', igloo), ('Festive Fir', festive_fir), ('Cave Mouth', cave_mouth),
          ('Keep Pillar', gold_pillar), ('Rocket Throne', throne), ('Persian Statue', persian_statue), ('Glowing Tank', glow_tank),
          ('Lab Console', lab_console), ('Scrap Heap', scrap_heap), ('Picnic Table', picnic_table), ('Lifeguard Tower', lifeguard_tower)]

FLOORS = {'Terracotta Urn': 'concrete_pavers', 'Topiary Pot': 'brick_herringbone', 'Stone Urn With Flowers': 'flagstone', 'Hanging Basket': 'brick_running_bond',
          'Granite Boulder': 'meadow', 'Mossy Boulder': 'lawn', 'Snow-Capped Boulder': 'snow', 'Magma Rock': 'volcanic_ash', 'Sandstone Rock': 'desert_sand', 'Rock Spire': 'cave_floor',
          'Igloo': 'snow', 'Festive Fir': 'snow', 'Cave Mouth': 'dirt_path', 'Keep Pillar': 'basalt_flagstones', 'Rocket Throne': 'basalt_flagstones',
          'Persian Statue': 'basalt_flagstones', 'Glowing Tank': 'ceramic_tiles', 'Lab Console': 'ceramic_tiles', 'Scrap Heap': 'asphalt_road', 'Picnic Table': 'lawn', 'Lifeguard Tower': 'beach_sand'}

if __name__ == '__main__':
    out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    (out / 'props5.json').write_text(json.dumps({'defs': DEFS.replace('</defs>', DEFS2 + DEFS3 + DEFS4 + '</defs>'), 'props': [[n, f()] for n, f in PROPS5], 'floors': FLOORS}), encoding='utf-8')
    print('ok set 5', len(PROPS5))
