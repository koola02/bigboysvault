# The second set of props (the owner, 25 Nov 2026: "Approved - next set"): the rest of what the map uses (parked cars,
# shipping containers, beach umbrellas and towels, surfboards, cacti, agave, rocks, bones, shrubs, dead trees) and
# fences, hedges, vending machines, crates and barrels, and the temples' torches, braziers, banners and desert lanterns.
# Same scale and style as props.py. Writes props2.json for props_sheet.mjs.
import json, sys, pathlib
from props import DEFS, shadow, L

DEFS2 = '''<linearGradient id="car" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#5a8fd8"/><stop offset=".5" stop-color="#2f62b4"/><stop offset="1" stop-color="#1b3c74"/></linearGradient>
<linearGradient id="rust" x1="0" x2="1"><stop offset="0" stop-color="#7a2e1c"/><stop offset=".4" stop-color="#c4573a"/><stop offset=".6" stop-color="#a8452c"/><stop offset="1" stop-color="#5e2214"/></linearGradient>
<linearGradient id="cactus" x1="0" x2="1"><stop offset="0" stop-color="#2f5a2a"/><stop offset=".4" stop-color="#6aa04e"/><stop offset=".6" stop-color="#4f8a3c"/><stop offset="1" stop-color="#244a22"/></linearGradient>
<linearGradient id="leaf" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#6fae4c"/><stop offset=".6" stop-color="#3f7c2f"/><stop offset="1" stop-color="#2a5a22"/></linearGradient>
<linearGradient id="rock" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#b8b2a8"/><stop offset=".55" stop-color="#8b857c"/><stop offset="1" stop-color="#5e5952"/></linearGradient>
<linearGradient id="bark" x1="0" x2="1"><stop offset="0" stop-color="#3e2c1e"/><stop offset=".45" stop-color="#7a5c42"/><stop offset="1" stop-color="#34251a"/></linearGradient>
<linearGradient id="bone" x1="0" x2="1"><stop offset="0" stop-color="#cfc5ae"/><stop offset=".5" stop-color="#f4eedd"/><stop offset="1" stop-color="#b9ae95"/></linearGradient>
<linearGradient id="gold" x1="0" x2="1"><stop offset="0" stop-color="#7a5a14"/><stop offset=".4" stop-color="#f2cf6a"/><stop offset=".6" stop-color="#d8ac3c"/><stop offset="1" stop-color="#6a4c10"/></linearGradient>
<linearGradient id="hedge" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#5e9c3e"/><stop offset="1" stop-color="#2c5a24"/></linearGradient>
<radialGradient id="flame"><stop offset="0" stop-color="#fffbe0"/><stop offset=".35" stop-color="#ffd24a"/><stop offset=".75" stop-color="#ff7a1a"/><stop offset="1" stop-color="#e8401a" stop-opacity="0"/></radialGradient>
'''

def car():
    return (shadow(170, 44, 0.32) +
            f'<path d="M-82 -14 L-80 -34 C-78 -42 -70 -46 -60 -48 L-38 -50 L-22 -72 C-18 -77 -12 -79 -6 -79 L34 -79 C42 -79 48 -76 52 -70 L64 -50 L76 -48 C84 -46 86 -40 86 -32 L84 -14 Z" fill="url(#car)" {L}/>'
            f'<path d="M-16 -70 L-30 -51 L-2 -51 L-2 -73 Z M4 -73 L4 -51 L56 -51 L46 -69 C44 -72 40 -73 36 -73 Z" fill="url(#glass)" {L}/>'
            '<path d="M-74 -36 L80 -36" stroke="#9fc0ee" stroke-width="1.2" opacity=".6"/>'
            f'<circle cx="-50" cy="-12" r="14" fill="#1b1c20" {L}/><circle cx="-50" cy="-12" r="6" fill="#b8bcc4"/>'
            f'<circle cx="54" cy="-12" r="14" fill="#1b1c20" {L}/><circle cx="54" cy="-12" r="6" fill="#b8bcc4"/>'
            '<rect x="78" y="-38" width="8" height="5" rx="1.4" fill="#fff3c0"/><rect x="-82" y="-38" width="6" height="5" rx="1.4" fill="#e23a2e"/>')

def container():
    ribs = ''.join(f'<path d="M{x} -112 L{x} -6" stroke="#6e2616" stroke-width="2" opacity=".6"/>' for x in range(-108, 110, 9))
    return (shadow(230, 50, 0.3) +
            f'<rect x="-112" y="-116" width="224" height="114" fill="url(#rust)" {L}/>' + ribs +
            f'<rect x="-112" y="-116" width="224" height="8" fill="#8e3420" {L}/><rect x="-112" y="-10" width="224" height="8" fill="#6e2616" {L}/>'
            '<text x="-90" y="-70" font-family="Arial Black,Arial" font-size="18" fill="#f2e6d8" opacity=".85">VOLTARIS LINE</text>')

def beach_umbrella():
    stripes = ''.join(f'<path d="M0 -150 L{x0} -118 Q{(x0 + x1) / 2} -112 {x1} -118 Z" fill="{c}" {L}/>' for x0, x1, c in ((-78, -46, '#f6f2e8'), (-46, -14, '#2f8fd0'), (-14, 18, '#f6f2e8'), (18, 50, '#2f8fd0'), (50, 80, '#f6f2e8')))
    return (shadow(170, 44, 0.22) +
            '<path d="M-60 -2 L60 -2 L64 22 L-56 22 Z" fill="#e8546a" opacity=".95"/><path d="M-56 4 L62 4 M-54 12 L63 12" stroke="#f8e0e4" stroke-width="3"/>'
            '<path d="M-2 0 L2 -150" stroke="url(#metal)" stroke-width="4"/>' + stripes)

def surfboard():
    return (shadow(40, 16) +
            f'<path d="M0 0 C-20 -20 -22 -110 0 -170 C22 -110 20 -20 0 0 Z" fill="#f4d64e" {L}/>'
            '<path d="M0 -6 L0 -164" stroke="#e2533a" stroke-width="4"/><path d="M-10 -40 C-4 -60 4 -60 10 -40" fill="none" stroke="#2f8fd0" stroke-width="3"/>')

def saguaro():
    return (shadow(70) +
            f'<path d="M-12 0 L-12 -150 C-12 -166 12 -166 12 -150 L12 0 Z" fill="url(#cactus)" {L}/>'
            f'<path d="M-12 -70 L-30 -70 C-40 -70 -42 -80 -42 -90 L-42 -118 C-42 -128 -30 -128 -30 -118 L-30 -84 L-12 -84 Z" fill="url(#cactus)" {L}/>'
            f'<path d="M12 -92 L28 -92 C38 -92 40 -102 40 -112 L40 -128 C40 -138 28 -138 28 -128 L28 -106 L12 -106 Z" fill="url(#cactus)" {L}/>'
            '<path d="M-4 -4 L-4 -156 M4 -4 L4 -156 M-36 -88 L-36 -120 M34 -110 L34 -130" stroke="#2a4a22" stroke-width="1" opacity=".7"/>')

def agave():
    leaves = ''.join(f'<path d="M0 -6 Q{x * 0.5} {y * 0.6} {x} {y} Q{x * 0.6 + 4} {y * 0.5} 4 -4 Z" fill="url(#cactus)" {L}/>' for x, y in ((-46, -40), (-30, -64), (-8, -74), (14, -70), (34, -58), (48, -30), (-50, -14), (52, -10)))
    return shadow(90, 24) + leaves

def rocks():
    return (shadow(120, 32) +
            f'<path d="M-56 0 C-62 -22 -50 -46 -24 -52 C-2 -58 20 -48 26 -28 C30 -14 24 0 10 2 Z" fill="url(#rock)" {L}/>'
            f'<path d="M14 0 C12 -18 26 -32 44 -30 C60 -28 66 -14 60 0 Z" fill="url(#rock)" {L}/>'
            '<path d="M-40 -34 C-30 -40 -18 -42 -8 -38 M28 -20 C36 -24 44 -24 52 -20" fill="none" stroke="#ece8e0" stroke-width="1.6" opacity=".6"/>'
            '<path d="M-56 0 C-52 -6 -40 -6 -30 0 Z" fill="#5f8a3a" opacity=".8"/>')

def bones():
    return (shadow(110, 26, 0.2) +
            f'<path d="M-44 -6 C-50 -20 -40 -34 -24 -34 C-14 -42 4 -40 10 -30 C16 -20 8 -8 -4 -6 Z" fill="url(#bone)" {L}/>'
            '<ellipse cx="-24" cy="-24" rx="5" ry="4" fill="#3a3024"/><ellipse cx="-8" cy="-24" rx="5" ry="4" fill="#3a3024"/>'
            '<path d="M10 -10 L60 -14 M14 -4 L58 -2" stroke="url(#bone)" stroke-width="5" stroke-linecap="round"/>'
            '<path d="M18 -12 C16 -24 24 -28 30 -22 M34 -13 C32 -26 40 -30 46 -24 M48 -14 C46 -26 54 -30 60 -24" fill="none" stroke="#e6dcc4" stroke-width="3" stroke-linecap="round"/>')

def shrub():
    blobs = ''.join(f'<circle cx="{x}" cy="{y}" r="{r}" fill="url(#leaf)" {L}/>' for x, y, r in ((-24, -20, 20), (22, -20, 20), (0, -30, 24), (-10, -46, 16), (12, -44, 16)))
    return shadow(80, 22) + blobs + '<path d="M-14 -40 C-6 -44 4 -44 10 -40 M-30 -20 C-24 -26 -16 -28 -10 -24" fill="none" stroke="#a7d27a" stroke-width="1.6" opacity=".6"/>'

def dead_tree():
    return (shadow(90) +
            f'<path d="M-10 0 L-8 -90 L-30 -140 L-26 -144 L-4 -104 L-2 -160 L4 -160 L6 -110 L30 -150 L34 -146 L10 -94 L10 0 Z" fill="url(#bark)" {L}/>'
            '<path d="M-20 -120 L-44 -128 M18 -128 L40 -136 M0 -150 L-10 -174" stroke="#3e2c1e" stroke-width="3" stroke-linecap="round"/>')

def fence_rail():
    posts = ''.join(f'<rect x="{x - 4}" y="-50" width="8" height="50" rx="1.5" fill="url(#wood)" {L}/>' for x in (-60, 0, 60))
    return shadow(130, 18, 0.2) + f'<rect x="-64" y="-42" width="128" height="6" fill="url(#wood)" {L}/><rect x="-64" y="-22" width="128" height="6" fill="url(#wood)" {L}/>' + posts

def fence_iron():
    bars = ''.join(f'<path d="M{x} -2 L{x} -62 M{x - 3} -58 L{x} -66 L{x + 3} -58" fill="none" stroke="#1d2126" stroke-width="2.4"/>' for x in range(-60, 64, 10))
    return shadow(130, 16, 0.18) + bars + '<path d="M-62 -50 L62 -50 M-62 -10 L62 -10" stroke="#1d2126" stroke-width="3"/>'

def fence_picket():
    pick = ''.join(f'<path d="M{x - 4} 0 L{x - 4} -46 L{x} -52 L{x + 4} -46 L{x + 4} 0 Z" fill="#f4f2ec" {L}/>' for x in range(-58, 62, 12))
    return shadow(130, 16, 0.18) + '<rect x="-62" y="-38" width="124" height="5" fill="#dedad0"/><rect x="-62" y="-14" width="124" height="5" fill="#dedad0"/>' + pick

def hedge():
    bumps = ''.join(f'<circle cx="{x}" cy="-58" r="9" fill="url(#hedge)"/>' for x in range(-56, 60, 14))
    return (shadow(130, 26, 0.25) + f'<rect x="-62" y="-60" width="124" height="60" rx="6" fill="url(#hedge)" {L}/>' + bumps +
            '<path d="M-50 -46 C-40 -50 -30 -48 -22 -44 M10 -36 C20 -40 30 -38 38 -34" fill="none" stroke="#9fd27a" stroke-width="1.6" opacity=".5"/>')

def vending():
    cols = ['#e23a2e', '#2f8fd0', '#f2c12e', '#3fae4a', '#f4f4f4']
    cans = ''.join(f'<rect x="{-28 + (i % 5) * 10}" y="{-112 + (i // 5) * 16}" width="7" height="12" rx="2" fill="{cols[i % 5]}"/>' for i in range(20))
    return (shadow(70, 22) + f'<rect x="-36" y="-136" width="72" height="136" rx="4" fill="url(#red)" {L}/>'
            f'<rect x="-30" y="-120" width="52" height="70" fill="#1a1f26" {L}/>' + cans +
            '<rect x="-30" y="-120" width="52" height="70" fill="url(#glass)" opacity=".5"/>'
            f'<rect x="26" y="-112" width="6" height="20" fill="#2a2a2a"/><rect x="-28" y="-36" width="48" height="14" rx="2" fill="#1a1f26" {L}/>')

def crates():
    def crate(x, y, s):
        return (f'<rect x="{x}" y="{y - s}" width="{s}" height="{s}" fill="url(#wood)" {L}/>'
                f'<path d="M{x} {y - s} L{x + s} {y} M{x + s} {y - s} L{x} {y}" stroke="#5a3a1c" stroke-width="3"/><rect x="{x}" y="{y - s}" width="{s}" height="{s}" fill="none" stroke="#5a3a1c" stroke-width="4"/>')
    barrel = (f'<path d="M30 0 L28 -52 C28 -58 60 -58 60 -52 L58 0 Z" fill="url(#bark)" {L}/>'
              '<path d="M29 -12 L59 -12 M28 -40 L60 -40" stroke="#2a2a2e" stroke-width="3"/><ellipse cx="44" cy="-54" rx="16" ry="4" fill="#6e4a2a" stroke="#14161a"/>')
    return shadow(130, 30, 0.25) + crate(-60, 0, 44) + crate(-16, 0, 40) + crate(-46, -44, 36) + barrel

def torch():
    return (shadow(30) + f'<path d="M-4 0 L-3 -96 L3 -96 L4 0 Z" fill="url(#bark)" {L}/>'
            f'<path d="M-9 -96 L9 -96 L6 -112 L-6 -112 Z" fill="url(#metal)" {L}/>'
            '<path d="M0 -150 C-12 -132 -10 -116 0 -110 C10 -116 12 -132 0 -150 Z" fill="url(#flame)"/>'
            '<ellipse cx="0" cy="-124" rx="40" ry="44" fill="url(#glow)" opacity=".45"/>')

def brazier():
    return (shadow(80, 22) +
            '<path d="M-26 0 L-16 -40 M26 0 L16 -40 M0 4 L0 -36" stroke="url(#metal)" stroke-width="4"/>'
            f'<path d="M-36 -40 L36 -40 L28 -62 L-28 -62 Z" fill="url(#gold)" {L}/>'
            '<path d="M-24 -60 C-30 -84 -14 -100 -6 -116 C0 -100 4 -96 10 -110 C18 -94 30 -84 24 -60 Z" fill="url(#flame)"/>'
            '<ellipse cx="0" cy="-74" rx="60" ry="56" fill="url(#glow)" opacity=".4"/>')

def banner():
    return (shadow(40) + f'<rect x="-3" y="-200" width="6" height="200" fill="url(#gold)" {L}/>'
            f'<circle cx="0" cy="-204" r="6" fill="url(#gold)" {L}/>'
            f'<path d="M3 -190 L54 -190 L54 -110 L40 -122 L28 -108 L16 -122 L3 -110 Z" fill="url(#blue)" {L}/>'
            '<circle cx="28" cy="-156" r="14" fill="none" stroke="#f2cf6a" stroke-width="3"/><path d="M14 -156 L42 -156" stroke="#f2cf6a" stroke-width="3"/>')

def desert_lantern():
    return (shadow(40) + f'<rect x="-3" y="-130" width="6" height="130" fill="url(#gold)" {L}/>'
            f'<path d="M-16 -130 L16 -130 L22 -150 L12 -176 L-12 -176 L-22 -150 Z" fill="url(#gold)" {L}/>'
            '<path d="M-12 -134 L12 -134 L16 -150 L8 -170 L-8 -170 L-16 -150 Z" fill="#ffcf6a" opacity=".85"/>'
            '<path d="M-6 -142 L6 -142 M0 -136 L0 -168 M-10 -152 L10 -152" stroke="#8a6014" stroke-width="1.6"/>'
            f'<path d="M-6 -176 L0 -190 L6 -176 Z" fill="url(#gold)" {L}/><ellipse cx="0" cy="-152" rx="38" ry="38" fill="url(#glow)" opacity=".5"/>')

PROPS2 = [('Parked Car', car), ('Shipping Container', container), ('Beach Umbrella And Towel', beach_umbrella), ('Surfboard', surfboard),
          ('Saguaro Cactus', saguaro), ('Agave', agave), ('Rocks', rocks), ('Bones', bones), ('Shrub', shrub), ('Dead Tree', dead_tree),
          ('Wooden Rail Fence', fence_rail), ('Iron Fence', fence_iron), ('Picket Fence', fence_picket), ('Hedge', hedge),
          ('Vending Machine', vending), ('Crates And Barrel', crates), ('Standing Torch', torch), ('Brazier', brazier),
          ('Temple Banner', banner), ('Desert Lantern', desert_lantern)]

if __name__ == '__main__':
    out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    (out / 'props2.json').write_text(json.dumps({'defs': DEFS.replace('</defs>', DEFS2 + '</defs>'), 'props': [[n, f()] for n, f in PROPS2]}), encoding='utf-8')
    print('ok set 2', len(PROPS2))
