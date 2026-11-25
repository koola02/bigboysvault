# The third set: decorations designed for each region (the owner, 25 Nov 2026: "those decorations with specific designs to
# match their regions such as in region 2"). Same scale and style as props.py (about 1.9 cm a pixel; a person about
# 80 px tall). Each region's on its own floor in the sheet. Writes props3.json for props_sheet2.mjs (SET=props3).
import json, sys, pathlib
from props import DEFS, shadow, L
from props2 import DEFS2

DEFS3 = '''<linearGradient id="basalt" x1="0" x2="1"><stop offset="0" stop-color="#1c1b1e"/><stop offset=".4" stop-color="#4a474c"/><stop offset=".6" stop-color="#36343a"/><stop offset="1" stop-color="#151417"/></linearGradient>
<linearGradient id="obsidian" x1="0" x2="1"><stop offset="0" stop-color="#0c0b12"/><stop offset=".45" stop-color="#4a3f66"/><stop offset=".55" stop-color="#1f1a2c"/><stop offset="1" stop-color="#08070c"/></linearGradient>
<linearGradient id="ember" x1="0" x2="1"><stop offset="0" stop-color="#7a1e08"/><stop offset=".45" stop-color="#ffb04a"/><stop offset=".55" stop-color="#ff7a1a"/><stop offset="1" stop-color="#6a1806"/></linearGradient>
<linearGradient id="ice" x1="0" x2="1"><stop offset="0" stop-color="#7fb4d8"/><stop offset=".45" stop-color="#eef9ff"/><stop offset=".55" stop-color="#c4e6f8"/><stop offset="1" stop-color="#6aa2c8"/></linearGradient>
<linearGradient id="snowg" x1="0" x2="1"><stop offset="0" stop-color="#c8d6e4"/><stop offset=".45" stop-color="#ffffff"/><stop offset="1" stop-color="#b6c6d6"/></linearGradient>
<linearGradient id="sandst" x1="0" x2="1"><stop offset="0" stop-color="#a87a44"/><stop offset=".4" stop-color="#e8c48a"/><stop offset=".6" stop-color="#d6ad6e"/><stop offset="1" stop-color="#94683a"/></linearGradient>
<linearGradient id="clay" x1="0" x2="1"><stop offset="0" stop-color="#7a3a1e"/><stop offset=".4" stop-color="#d07a48"/><stop offset=".6" stop-color="#b8653a"/><stop offset="1" stop-color="#6a301a"/></linearGradient>
<linearGradient id="moss" x1="0" x2="1"><stop offset="0" stop-color="#3a3e30"/><stop offset=".4" stop-color="#7c8270"/><stop offset=".6" stop-color="#666b5a"/><stop offset="1" stop-color="#2e3226"/></linearGradient>
<linearGradient id="neon" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#ff5ad8"/><stop offset=".5" stop-color="#7a5aff"/><stop offset="1" stop-color="#2ad6ff"/></linearGradient>
<radialGradient id="ghost"><stop offset="0" stop-color="#eaffd8"/><stop offset=".35" stop-color="#9cff7a" stop-opacity=".8"/><stop offset="1" stop-color="#4aff8a" stop-opacity="0"/></radialGradient>
<radialGradient id="shroom"><stop offset="0" stop-color="#d6fffa"/><stop offset=".5" stop-color="#4ad8e0"/><stop offset="1" stop-color="#1a6a8a"/></radialGradient>
<radialGradient id="star"><stop offset="0" stop-color="#ffffff"/><stop offset=".4" stop-color="#dfe8ff"/><stop offset="1" stop-color="#9fb4ff" stop-opacity="0"/></radialGradient>
'''

# ---- Region 1: Verdant Valley
def notice_board():
    return (shadow(90, 22) + f'<rect x="-42" y="-90" width="6" height="90" fill="url(#wood)" {L}/><rect x="36" y="-90" width="6" height="90" fill="url(#wood)" {L}/>'
            f'<rect x="-44" y="-96" width="88" height="56" fill="#8a5a34" {L}/><rect x="-40" y="-92" width="80" height="48" fill="#d8b98a" {L}/>'
            '<rect x="-34" y="-86" width="22" height="18" fill="#f6f2e6" transform="rotate(-4 -23 -77)"/><rect x="-6" y="-88" width="24" height="26" fill="#fff9d6"/><rect x="22" y="-84" width="14" height="16" fill="#e8f0ff" transform="rotate(5 29 -76)"/>'
            '<circle cx="-23" cy="-85" r="1.6" fill="#d83a34"/><circle cx="6" cy="-87" r="1.6" fill="#2f8fd0"/><circle cx="29" cy="-83" r="1.6" fill="#3fae4a"/>'
            f'<path d="M-50 -96 L0 -116 L50 -96 Z" fill="#6e4024" {L}/>')

def flower_cart():
    pots = ''.join(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{c}" stroke="#4a1f2a" stroke-width=".6"/>' for x, y, r, c in ((-30, -64, 6, '#e8547a'), (-16, -70, 6, '#f6d24a'), (-2, -66, 6, '#ffffff'), (12, -72, 6, '#c58af0'), (26, -64, 6, '#ff8a3a'), (-22, -76, 5, '#ffffff'), (4, -80, 5, '#e8547a'), (20, -78, 5, '#f6d24a')))
    return (shadow(120, 28) + f'<circle cx="-28" cy="-14" r="14" fill="none" stroke="#5a3a1c" stroke-width="4"/><circle cx="28" cy="-14" r="14" fill="none" stroke="#5a3a1c" stroke-width="4"/>'
            f'<path d="M-46 -30 L46 -30 L42 -58 L-42 -58 Z" fill="url(#wood)" {L}/>'
            '<path d="M-38 -58 C-30 -70 -10 -74 0 -64 C10 -76 30 -72 38 -58 Z" fill="#3d7a32"/>' + pots +
            f'<path d="M46 -40 L70 -50" stroke="#5a3a1c" stroke-width="4" stroke-linecap="round"/>')

def birdbath():
    return (shadow(60, 20) + f'<path d="M-20 0 L-14 -10 L14 -10 L20 0 Z" fill="url(#stone)" {L}/><path d="M-6 -10 L-5 -46 L5 -46 L6 -10 Z" fill="url(#stone)" {L}/>'
            f'<ellipse cx="0" cy="-48" rx="30" ry="9" fill="url(#stone)" {L}/><ellipse cx="0" cy="-49" rx="24" ry="6" fill="url(#water)"/>'
            f'<path d="M14 -56 C16 -64 24 -66 28 -62 L32 -64 L30 -58 C28 -54 20 -52 14 -56 Z" fill="#6a8ad0" {L}/><circle cx="26" cy="-62" r=".9" fill="#111"/>')

# ---- Region 2: Emberfall
def ember_lamp():
    return (shadow(50) + f'<path d="M-12 0 L-10 -120 L10 -120 L12 0 Z" fill="url(#basalt)" {L}/>'
            '<path d="M-10 -40 L-2 -44 M2 -80 L10 -76 M-8 -100 L0 -104" stroke="#ff7a1a" stroke-width="1.4" opacity=".75"/>'
            f'<path d="M-16 -120 L16 -120 L14 -150 L-14 -150 Z" fill="none" stroke="#22262c" stroke-width="3"/>'
            '<path d="M-12 -124 C-14 -138 -2 -142 0 -146 C4 -140 14 -140 12 -124 Z" fill="url(#ember)"/>'
            '<path d="M-16 -132 L16 -132 M-6 -120 L-6 -150 M6 -120 L6 -150" stroke="#22262c" stroke-width="2"/>'
            f'<path d="M-20 -150 L20 -150 L12 -160 L-12 -160 Z" fill="url(#basalt)" {L}/>'
            '<ellipse cx="0" cy="-134" rx="44" ry="44" fill="url(#glow)" opacity=".55"/>')

def steam_vent():
    puffs = ''.join(f'<circle cx="{x}" cy="{y}" r="{r}" fill="#f2f2f0" opacity="{o}" filter="url(#soft)"/>' for x, y, r, o in ((0, -20, 10, .7), (6, -44, 14, .55), (-4, -72, 18, .4), (8, -104, 22, .25)))
    return (shadow(70, 18, 0.2) + f'<path d="M-30 -2 C-20 -8 -8 -4 0 -8 C10 -4 22 -10 32 -2 C20 2 -18 4 -30 -2 Z" fill="#2a2420" {L}/>'
            '<path d="M-20 -4 C-10 -6 4 -5 18 -4" stroke="#ff8a2a" stroke-width="2" opacity=".8"/>' + puffs)

def obsidian():
    return (shadow(90, 24) + f'<path d="M-30 0 L-22 -90 L-10 0 Z" fill="url(#obsidian)" {L}/><path d="M-12 0 L2 -130 L16 0 Z" fill="url(#obsidian)" {L}/>'
            f'<path d="M12 0 L30 -70 L40 0 Z" fill="url(#obsidian)" {L}/><path d="M-44 0 L-38 -40 L-26 0 Z" fill="url(#obsidian)" {L}/>'
            '<path d="M-22 -86 L-18 -20 M2 -124 L4 -30 M30 -66 L32 -10" stroke="#a89cff" stroke-width="1.2" opacity=".6"/>')

def ember_crystals():
    return (shadow(80) + f'<path d="M-6 0 L-18 -60 L-4 -110 L10 -60 L8 0 Z" fill="url(#ember)" {L}/>'
            f'<path d="M-24 0 L-36 -40 L-28 -70 L-18 -36 L-16 0 Z" fill="url(#ember)" {L}/><path d="M14 0 L30 -46 L26 -80 L14 -44 L10 0 Z" fill="url(#ember)" {L}/>'
            '<path d="M-4 -110 L-2 -20" stroke="#fff4c0" stroke-width="1.4" opacity=".7"/><ellipse cx="0" cy="-60" rx="54" ry="60" fill="url(#glow)" opacity=".35"/>')

def pillar_brazier():
    return (shadow(60) + f'<rect x="-14" y="-90" width="28" height="90" fill="url(#basalt)" {L}/><rect x="-18" y="-96" width="36" height="8" fill="url(#basalt)" {L}/>'
            f'<path d="M-24 -96 L24 -96 L18 -114 L-18 -114 Z" fill="#2a2a2e" {L}/>'
            '<path d="M-16 -112 C-22 -132 -8 -146 -2 -160 C4 -146 8 -142 12 -154 C18 -138 24 -128 16 -112 Z" fill="url(#flame)"/>'
            '<ellipse cx="0" cy="-126" rx="54" ry="50" fill="url(#glow)" opacity=".45"/>')

def ember_parasol():
    return (shadow(150, 40, 0.25) + f'<rect x="-2.4" y="-160" width="4.8" height="160" fill="url(#basalt)" {L}/>'
            f'<ellipse cx="0" cy="-40" rx="34" ry="9" fill="#3a3436" {L}/><path d="M-30 -38 L-30 0 M30 -38 L30 0" stroke="#22262c" stroke-width="3"/>'
            f'<path d="M-80 -150 Q0 -196 80 -150 Q40 -144 0 -146 Q-40 -144 -80 -150 Z" fill="url(#ember)" {L}/>'
            '<path d="M-60 -150 C-40 -152 -20 -150 0 -152 C20 -150 40 -152 60 -150" fill="none" stroke="#3a1a0a" stroke-width="2" opacity=".5"/>')

# ---- Region 3: Azure Coast
def mooring():
    return (shadow(40) + f'<path d="M-14 0 L-12 -60 C-12 -70 12 -70 12 -60 L14 0 Z" fill="url(#bark)" {L}/>'
            '<path d="M-14 -36 C-4 -30 4 -30 14 -36 M-14 -28 C-4 -22 4 -22 14 -28" fill="none" stroke="#d8c08a" stroke-width="3"/>'
            '<path d="M14 -32 C30 -28 40 -14 50 0" fill="none" stroke="#d8c08a" stroke-width="3"/>')

def buoy():
    return (shadow(50, 16) + f'<path d="M-20 0 C-24 -14 -14 -24 0 -24 C14 -24 24 -14 20 0 Z" fill="url(#red)" {L}/>'
            '<path d="M-22 -10 L22 -10" stroke="#f4f4f0" stroke-width="5"/>'
            f'<path d="M-4 -24 L-3 -62 L3 -62 L4 -24 Z" fill="url(#metal)" {L}/><circle cx="0" cy="-66" r="5" fill="url(#bulb)"/>'
            '<path d="M-34 2 C-20 -2 -10 4 0 0 C10 4 20 -2 34 2" fill="none" stroke="#9fd8f0" stroke-width="2" opacity=".8"/>')

def net_rack():
    mesh = ''.join(f'<path d="M{-44 + i * 8} -96 L{-44 + i * 8 + 10} -40" stroke="#6a5a3a" stroke-width="1.3" opacity=".9"/><path d="M{-44 + i * 8} -40 L{-44 + i * 8 + 10} -96" stroke="#6a5a3a" stroke-width="1.3" opacity=".9"/>' for i in range(11))
    return (shadow(110, 24) + f'<rect x="-50" y="-104" width="6" height="104" fill="url(#bark)" {L}/><rect x="44" y="-104" width="6" height="104" fill="url(#bark)" {L}/>'
            f'<rect x="-52" y="-104" width="104" height="5" fill="url(#bark)" {L}/>' + mesh +
            '<circle cx="-30" cy="-44" r="5" fill="#f2c12e" stroke="#7a5a08"/><circle cx="20" cy="-46" r="5" fill="#e8546a" stroke="#7a1a2a"/>')

def anchor():
    return (shadow(70) + f'<rect x="-30" y="-14" width="60" height="14" fill="url(#stone)" {L}/>'
            f'<path d="M-4 -14 L-4 -110 L4 -110 L4 -14 Z" fill="url(#metal)" {L}/><circle cx="0" cy="-116" r="8" fill="none" stroke="url(#metal)" stroke-width="5"/>'
            f'<path d="M-22 -96 L22 -96" stroke="url(#metal)" stroke-width="6" stroke-linecap="round"/>'
            '<path d="M-40 -40 C-36 -20 -18 -14 0 -16 C18 -14 36 -20 40 -40" fill="none" stroke="url(#metal)" stroke-width="7"/>'
            f'<path d="M-46 -44 L-36 -48 L-34 -36 Z M46 -44 L36 -48 L34 -36 Z" fill="#3a3f46" {L}/>')

def coral():
    return (shadow(90, 22, 0.2) + f'<path d="M-30 0 C-34 -20 -40 -40 -34 -60 M-30 -30 C-20 -40 -22 -56 -16 -64 M-34 -46 C-44 -52 -48 -60 -46 -70" fill="none" stroke="#f0607a" stroke-width="7" stroke-linecap="round"/>'
            '<path d="M6 0 C2 -22 10 -40 4 -64 M6 -26 C18 -34 22 -46 20 -60" fill="none" stroke="#ff9a4a" stroke-width="7" stroke-linecap="round"/>'
            '<ellipse cx="34" cy="-20" rx="18" ry="20" fill="#b86ad8" stroke="#5a2a6a"/><path d="M22 -30 C28 -24 40 -24 46 -30 M20 -18 C28 -12 40 -12 48 -18" fill="none" stroke="#e0b0f0" stroke-width="1.4"/>')

# ---- Region 4: Frostveil Tundra
def snowman():
    return (shadow(70) + f'<circle cx="0" cy="-26" r="28" fill="url(#snowg)" {L}/><circle cx="0" cy="-70" r="20" fill="url(#snowg)" {L}/><circle cx="0" cy="-102" r="15" fill="url(#snowg)" {L}/>'
            '<circle cx="-5" cy="-106" r="2" fill="#1a1a1a"/><circle cx="5" cy="-106" r="2" fill="#1a1a1a"/><path d="M0 -101 L14 -98 L0 -97 Z" fill="#ff8a2a"/>'
            '<circle cx="0" cy="-76" r="2" fill="#1a1a1a"/><circle cx="0" cy="-64" r="2" fill="#1a1a1a"/>'
            '<path d="M-16 -86 C-6 -82 6 -82 16 -86 L18 -80 C6 -76 -6 -76 -18 -80 Z" fill="#d83a34"/><path d="M10 -82 L16 -62" stroke="#d83a34" stroke-width="5"/>'
            f'<path d="M-12 -116 L12 -116 L10 -132 L-10 -132 Z" fill="#2a2a2e" {L}/><rect x="-16" y="-118" width="32" height="4" fill="#2a2a2e"/>'
            '<path d="M-20 -72 L-44 -86 M20 -72 L42 -90" stroke="#5a3a1c" stroke-width="3" stroke-linecap="round"/>')

def ice_sculpture():
    return (shadow(80) + f'<rect x="-30" y="-14" width="60" height="14" fill="url(#ice)" {L}/>'
            f'<path d="M-14 -14 C-26 -50 -20 -86 0 -100 C20 -86 26 -50 14 -14 Z" fill="url(#ice)" {L}/>'
            f'<path d="M-8 -90 C-30 -110 -50 -100 -54 -84 C-40 -88 -24 -84 -14 -76 Z M8 -90 C30 -110 50 -100 54 -84 C40 -88 24 -84 14 -76 Z" fill="url(#ice)" {L}/>'
            f'<path d="M-6 -96 L0 -122 L6 -96 Z" fill="url(#ice)" {L}/><path d="M-4 -60 L4 -30 M-10 -80 L-4 -70" stroke="#ffffff" stroke-width="1.6" opacity=".8"/>')

def ski_rack():
    skis = ''.join(f'<path d="M{x} -2 L{x + 3} -104" stroke="{c}" stroke-width="5" stroke-linecap="round"/>' for x, c in ((-34, '#e23a2e'), (-26, '#e23a2e'), (-6, '#2f8fd0'), (2, '#2f8fd0'), (22, '#f2c12e'), (30, '#f2c12e')))
    return shadow(100, 20) + f'<rect x="-44" y="-60" width="88" height="5" fill="url(#wood)" {L}/><rect x="-44" y="-30" width="88" height="5" fill="url(#wood)" {L}/>' + skis + '<path d="M-44 -62 C-30 -66 30 -66 44 -62" stroke="#ffffff" stroke-width="4" opacity=".9"/>'

def frost_lantern():
    return (shadow(40) + f'<rect x="-3" y="-140" width="6" height="140" fill="url(#metal)" {L}/>'
            f'<path d="M-14 -140 L14 -140 L16 -170 L-16 -170 Z" fill="url(#glass)" {L}/><ellipse cx="0" cy="-155" rx="7" ry="10" fill="#dff4ff"/>'
            f'<path d="M-20 -170 L20 -170 L10 -182 L-10 -182 Z" fill="url(#metal)" {L}/><path d="M-22 -172 C-10 -178 10 -178 22 -172 L18 -168 C8 -172 -8 -172 -18 -168 Z" fill="#ffffff"/>'
            '<path d="M-8 -140 L-6 -134 M6 -140 L8 -132 M0 -140 L0 -130" stroke="#d6efff" stroke-width="2"/><ellipse cx="0" cy="-155" rx="40" ry="40" fill="url(#star)" opacity=".55"/>')

# ---- Region 5: Duskmire Marsh
def marsh_lantern():
    return (shadow(50) + f'<path d="M-4 0 C-8 -40 4 -80 -2 -130 L4 -130 C10 -80 -2 -40 4 0 Z" fill="url(#bark)" {L}/>'
            '<path d="M0 -128 C14 -132 24 -126 28 -116" fill="none" stroke="#3a2c20" stroke-width="3"/>'
            f'<path d="M20 -116 L36 -116 L38 -92 L18 -92 Z" fill="#2a2420" {L}/><path d="M22 -112 L34 -112 L35 -96 L21 -96 Z" fill="url(#ghost)"/>'
            '<ellipse cx="28" cy="-104" rx="36" ry="36" fill="url(#ghost)" opacity=".4"/>')

def gravestone():
    return (shadow(60, 18) + f'<path d="M-24 0 L-24 -60 C-24 -84 24 -84 24 -60 L24 0 Z" fill="url(#moss)" {L}/>'
            '<path d="M-10 -56 L10 -56 M0 -66 L0 -40" stroke="#2a2e22" stroke-width="3"/>'
            '<path d="M-24 -20 C-16 -26 -8 -22 -4 -16 M14 -70 C18 -64 22 -62 24 -60" fill="none" stroke="#6a8a3a" stroke-width="4" opacity=".85"/>'
            '<path d="M-14 -30 L-4 -8 M8 -44 L14 -30" stroke="#3a3e30" stroke-width="1.2"/>')

def glow_mushrooms():
    def m(x, s):
        return (f'<path d="M{x - 2 * s} 0 L{x - s} {-14 * s} L{x + s} {-14 * s} L{x + 2 * s} 0 Z" fill="#e8f0e0" {L}/>'
                f'<path d="M{x - 10 * s} {-14 * s} C{x - 10 * s} {-26 * s} {x + 10 * s} {-26 * s} {x + 10 * s} {-14 * s} Z" fill="url(#shroom)" {L}/>'
                f'<circle cx="{x - 4 * s}" cy="{-20 * s}" r="{1.4 * s}" fill="#ffffff"/><circle cx="{x + 3 * s}" cy="{-22 * s}" r="{1.1 * s}" fill="#ffffff"/>')
    return shadow(80, 20, 0.2) + m(-24, 1.0) + m(2, 1.5) + m(26, 0.8) + '<ellipse cx="0" cy="-20" rx="60" ry="30" fill="url(#shroom)" opacity=".25"/>'

def wisp():
    return ('<ellipse cx="0" cy="-60" rx="30" ry="30" fill="url(#ghost)" opacity=".7"/><path d="M0 -84 C-12 -70 -10 -56 0 -50 C10 -56 12 -70 0 -84 Z" fill="#eaffd8" opacity=".9"/>'
            '<path d="M0 -50 C-6 -40 4 -32 -2 -22" fill="none" stroke="#9cff7a" stroke-width="2" opacity=".5"/>' + shadow(20, 8, 0.1))

# ---- Region 6: Voltaris City
def pylon():
    return (shadow(120, 30, 0.25) +
            '<path d="M-50 0 L-12 -260 L12 -260 L50 0 M-40 -60 L40 -60 M-30 -120 L30 -120 M-22 -180 L22 -180 M-40 -60 L30 -120 M40 -60 L-30 -120 M-30 -120 L22 -180 M30 -120 L-22 -180" fill="none" stroke="#5a6270" stroke-width="3"/>'
            '<path d="M-70 -200 L70 -200 M-56 -240 L56 -240" stroke="#5a6270" stroke-width="4"/>'
            '<path d="M-70 -200 L-70 -188 M70 -200 L70 -188 M-56 -240 L-56 -228 M56 -240 L56 -228" stroke="#c9d0da" stroke-width="3"/>')

def neon_totem():
    return (shadow(60) + f'<rect x="-18" y="-180" width="36" height="180" rx="4" fill="#15161c" {L}/>'
            '<rect x="-13" y="-172" width="26" height="160" rx="3" fill="url(#neon)" opacity=".9"/>'
            '<text x="0" y="-130" text-anchor="middle" font-family="Arial Black" font-size="12" fill="#ffffff" transform="rotate(90 0 -130)">VOLTARIS</text>'
            '<rect x="-30" y="-190" width="60" height="200" fill="url(#neon)" opacity=".12" filter="url(#soft)"/>')

def ev_charger():
    return (shadow(50) + f'<rect x="-16" y="-110" width="32" height="110" rx="6" fill="#eef1f6" {L}/>'
            '<rect x="-10" y="-96" width="20" height="26" rx="3" fill="#15161c"/><path d="M-2 -92 L-6 -82 L0 -82 L-4 -72 L6 -86 L0 -86 L4 -92 Z" fill="#f2c12e"/>'
            '<rect x="-16" y="-110" width="32" height="6" rx="3" fill="#2ad6ff"/>'
            '<path d="M16 -60 C34 -58 36 -30 26 -14 C20 -4 30 0 38 -2" fill="none" stroke="#22262c" stroke-width="4"/>')

# ---- Region 7: Solstice Desert
def clay_pots():
    return (shadow(110, 26) + f'<path d="M-50 0 C-60 -20 -58 -44 -44 -54 L-44 -62 L-24 -62 L-24 -54 C-10 -44 -8 -20 -18 0 Z" fill="url(#clay)" {L}/>'
            f'<path d="M-8 0 C-20 -26 -16 -64 0 -76 L0 -86 L20 -86 L20 -76 C36 -64 40 -26 28 0 Z" fill="url(#clay)" {L}/>'
            f'<path d="M34 0 C30 -14 34 -28 44 -32 L44 -38 L56 -38 L56 -32 C66 -28 68 -14 62 0 Z" fill="url(#clay)" {L}/>'
            '<path d="M-54 -30 L-14 -30 M-12 -40 L32 -40 M-10 -50 L30 -50" stroke="#5a2a14" stroke-width="2" opacity=".6"/>')

def sundial():
    marks = ''.join(f'<path d="M0 -60 L{36 * __import__("math").cos(a):.1f} {-60 + 10 * __import__("math").sin(a):.1f}" stroke="#8a6014" stroke-width="1" opacity=".7"/>' for a in [i * 0.52 for i in range(12)])
    return (shadow(80, 24) + f'<path d="M-16 0 L-12 -54 L12 -54 L16 0 Z" fill="url(#sandst)" {L}/>'
            f'<ellipse cx="0" cy="-60" rx="40" ry="11" fill="url(#sandst)" {L}/>' + marks +
            f'<path d="M0 -60 L0 -86 L20 -60 Z" fill="url(#gold)" {L}/>')

def sandstone_statue():
    return (shadow(110) + f'<rect x="-50" y="-30" width="100" height="30" fill="url(#sandst)" {L}/>'
            f'<path d="M-44 -30 C-44 -50 -30 -56 -10 -56 L20 -56 C36 -56 44 -44 44 -30 Z" fill="url(#sandst)" {L}/>'
            f'<path d="M10 -56 C8 -86 18 -104 34 -104 C46 -104 52 -94 50 -80 C48 -66 40 -60 30 -56 Z" fill="url(#sandst)" {L}/>'
            f'<path d="M30 -104 L24 -124 L36 -110 Z M44 -100 L50 -122 L52 -104 Z" fill="url(#sandst)" {L}/>'
            '<circle cx="40" cy="-86" r="2.4" fill="#2a1a0a"/><path d="M-40 -40 L30 -40" stroke="#94683a" stroke-width="1.4"/>')

def palm_shade():
    leaves = ''.join(f'<path d="M0 -130 C{x * 0.4} {-150 + y * 0.2} {x * 0.8} {-140 + y * 0.4} {x} {-118 + y}" fill="none" stroke="#5a8a2a" stroke-width="9" stroke-linecap="round"/>' for x, y in ((-80, 0), (-50, -16), (-20, -24), (20, -24), (50, -16), (80, 0)))
    return (shadow(160, 40, 0.22) + f'<rect x="-50" y="-120" width="5" height="120" fill="url(#bark)" {L}/><rect x="45" y="-120" width="5" height="120" fill="url(#bark)" {L}/>'
            f'<path d="M-70 -120 L70 -120 L62 -134 L-62 -134 Z" fill="#c9a24a" {L}/>' + leaves.replace('0 -130', '0 -128'))

# ---- Region 8: Celestial Highlands
def floating_crystal():
    return (shadow(50, 14, 0.18) + '<ellipse cx="0" cy="-30" rx="34" ry="8" fill="none" stroke="#bcd0ff" stroke-width="2" opacity=".6"/>'
            f'<path d="M0 -150 L22 -100 L0 -50 L-22 -100 Z" fill="url(#crystal)" {L}/><path d="M0 -150 L0 -50 M-22 -100 L22 -100" stroke="#ffffff" stroke-width="1.2" opacity=".6"/>'
            '<ellipse cx="0" cy="-100" rx="60" ry="70" fill="url(#star)" opacity=".45"/>')

def star_lamp():
    return (shadow(50) + f'<path d="M-16 0 L-12 -16 L12 -16 L16 0 Z" fill="url(#marble)" {L}/><rect x="-5" y="-150" width="10" height="134" fill="url(#marble)" {L}/>'
            f'<path d="M-5 -150 C-20 -150 -26 -160 -24 -168 M5 -150 C20 -150 26 -160 24 -168" fill="none" stroke="url(#gold)" stroke-width="3"/>'
            '<path d="M0 -196 L6 -180 L22 -178 L10 -168 L14 -152 L0 -160 L-14 -152 L-10 -168 L-22 -178 L-6 -180 Z" fill="#fff6d0" stroke="#d8ac3c" stroke-width="1.4"/>'
            '<ellipse cx="0" cy="-172" rx="50" ry="50" fill="url(#star)" opacity=".7"/>')

def cloud_pedestal():
    puffs = ''.join(f'<circle cx="{x}" cy="{y}" r="{r}" fill="#ffffff" opacity=".9"/>' for x, y, r in ((-24, -8, 14), (0, -12, 18), (24, -8, 14), (-12, -20, 12), (12, -20, 12)))
    return (shadow(80, 20, 0.15) + f'<path d="M-16 -20 L-12 -70 L12 -70 L16 -20 Z" fill="url(#marble)" {L}/>' + puffs +
            f'<ellipse cx="0" cy="-72" rx="20" ry="6" fill="url(#gold)" {L}/><circle cx="0" cy="-92" r="16" fill="url(#crystal)" {L}/>'
            '<circle cx="-5" cy="-98" r="4" fill="#ffffff" opacity=".8"/><ellipse cx="0" cy="-92" rx="44" ry="44" fill="url(#star)" opacity=".5"/>')

PROPS3 = [('R1 Notice Board', notice_board), ('R1 Flower Cart', flower_cart), ('R1 Birdbath', birdbath),
          ('R2 Ember Lamp', ember_lamp), ('R2 Steam Vent', steam_vent), ('R2 Obsidian Spikes', obsidian), ('R2 Ember Crystals', ember_crystals),
          ('R2 Pillar Brazier', pillar_brazier), ('R2 Ember Parasol', ember_parasol),
          ('R3 Mooring Post', mooring), ('R3 Buoy', buoy), ('R3 Net Rack', net_rack), ('R3 Anchor', anchor), ('R3 Coral', coral),
          ('R4 Snowman', snowman), ('R4 Ice Sculpture', ice_sculpture), ('R4 Ski Rack', ski_rack), ('R4 Frost Lantern', frost_lantern),
          ('R5 Marsh Lantern', marsh_lantern), ('R5 Gravestone', gravestone), ('R5 Glowing Mushrooms', glow_mushrooms), ('R5 Will-O-Wisp', wisp),
          ('R6 Power Pylon', pylon), ('R6 Neon Totem', neon_totem), ('R6 EV Charger', ev_charger),
          ('R7 Clay Pots', clay_pots), ('R7 Sundial', sundial), ('R7 Sandstone Statue', sandstone_statue), ('R7 Palm-Leaf Shade', palm_shade),
          ('R8 Floating Crystal', floating_crystal), ('R8 Star Lamp', star_lamp), ('R8 Cloud Pedestal', cloud_pedestal)]

FLOOR = {'R1': 'meadow', 'R2': 'volcanic_ash', 'R3': 'beach_sand', 'R4': 'snow', 'R5': 'marsh', 'R6': 'asphalt_road', 'R7': 'desert_sand', 'R8': 'marble'}

if __name__ == '__main__':
    out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    (out / 'props3.json').write_text(json.dumps({'defs': DEFS.replace('</defs>', DEFS2 + DEFS3 + '</defs>'), 'props': [[n, f()] for n, f in PROPS3], 'floors': {n: FLOOR[n[:2]] for n, _ in PROPS3}}), encoding='utf-8')
    print('ok set 3', len(PROPS3))
