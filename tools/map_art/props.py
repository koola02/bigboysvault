# Wild Adventures' street furniture and landmarks in the new realistic style (the owner, 25 Nov 2026: "Now show me the
# lamp posts, pillars etc"). Each is drawn at true size for the map at four times its scale (about 1.9 cm a pixel: a
# person about 80 px tall): a street lamp about 4 m (210 px), a bench seat at knee height, a hydrant at knee height.
# Seen from the front and a little above, as the map is; light from the upper left; soft contact shadows; materials with
# real shading (metal, stone, wood, glass). Each prop is an SVG group standing at (0, 0) (its base), y going up negative.
# Writes props.json for props_sheet.mjs.
import json, sys, pathlib

DEFS = '''<defs>
<linearGradient id="metal" x1="0" x2="1"><stop offset="0" stop-color="#20242b"/><stop offset=".38" stop-color="#5d6570"/><stop offset=".55" stop-color="#454c56"/><stop offset="1" stop-color="#191c22"/></linearGradient>
<linearGradient id="green" x1="0" x2="1"><stop offset="0" stop-color="#12261c"/><stop offset=".4" stop-color="#2f5a43"/><stop offset=".6" stop-color="#244a36"/><stop offset="1" stop-color="#0e1e16"/></linearGradient>
<linearGradient id="stone" x1="0" x2="1"><stop offset="0" stop-color="#a69f93"/><stop offset=".35" stop-color="#ece6dc"/><stop offset=".6" stop-color="#d8d1c5"/><stop offset="1" stop-color="#9a9388"/></linearGradient>
<linearGradient id="marble" x1="0" x2="1"><stop offset="0" stop-color="#c9c2b6"/><stop offset=".35" stop-color="#fbf8f2"/><stop offset=".62" stop-color="#ebe5da"/><stop offset="1" stop-color="#bdb5a8"/></linearGradient>
<linearGradient id="granite" x1="0" x2="1"><stop offset="0" stop-color="#4e4c4a"/><stop offset=".4" stop-color="#8a8682"/><stop offset=".62" stop-color="#74706b"/><stop offset="1" stop-color="#43413e"/></linearGradient>
<linearGradient id="wood" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#c08a56"/><stop offset=".5" stop-color="#9c6a3c"/><stop offset="1" stop-color="#6e4624"/></linearGradient>
<linearGradient id="red" x1="0" x2="1"><stop offset="0" stop-color="#7a1418"/><stop offset=".38" stop-color="#d83a34"/><stop offset=".6" stop-color="#b92a26"/><stop offset="1" stop-color="#5e0e12"/></linearGradient>
<linearGradient id="blue" x1="0" x2="1"><stop offset="0" stop-color="#0f2c5a"/><stop offset=".38" stop-color="#3b72c4"/><stop offset=".6" stop-color="#2a5aa6"/><stop offset="1" stop-color="#0b2148"/></linearGradient>
<linearGradient id="glass" x1="0" x2="1"><stop offset="0" stop-color="#9fc4d6" stop-opacity=".55"/><stop offset=".5" stop-color="#e8f6ff" stop-opacity=".75"/><stop offset="1" stop-color="#7fa6ba" stop-opacity=".55"/></linearGradient>
<linearGradient id="water" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#8fd3ee"/><stop offset="1" stop-color="#2f7fae"/></linearGradient>
<linearGradient id="crystal" x1="0" x2="1"><stop offset="0" stop-color="#5f7fe0"/><stop offset=".45" stop-color="#d6e6ff"/><stop offset=".55" stop-color="#9fb8ff"/><stop offset="1" stop-color="#3e55b8"/></linearGradient>
<radialGradient id="glow"><stop offset="0" stop-color="#fff6d0" stop-opacity=".95"/><stop offset=".35" stop-color="#ffd97a" stop-opacity=".55"/><stop offset="1" stop-color="#ffcf60" stop-opacity="0"/></radialGradient>
<radialGradient id="bulb"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#fff1b8"/><stop offset="1" stop-color="#f3c55a"/></radialGradient>
<filter id="soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3"/></filter>
</defs>'''

def shadow(w, h=None, o=0.35):
    h = h or w * 0.28
    return f'<ellipse cx="{w * 0.12:.1f}" cy="2" rx="{w / 2:.1f}" ry="{h / 2:.1f}" fill="#000" opacity="{o}" filter="url(#soft)"/>'

L = 'stroke="#14161a" stroke-width="1.2" stroke-linejoin="round"'

def street_lamp():
    return (shadow(46) +
            f'<path d="M-9 0 L-7 -16 L7 -16 L9 0 Z" fill="url(#metal)" {L}/>'
            f'<rect x="-3.2" y="-205" width="6.4" height="190" fill="url(#metal)" {L}/>'
            f'<path d="M0 -200 C0 -214 10 -220 30 -220 L52 -220" fill="none" stroke="#2a2f37" stroke-width="5" stroke-linecap="round"/>'
            f'<path d="M36 -224 L68 -224 L64 -214 L40 -214 Z" fill="url(#metal)" {L}/>'
            '<ellipse cx="52" cy="-212" rx="12" ry="2.6" fill="url(#bulb)"/>'
            '<ellipse cx="52" cy="-150" rx="34" ry="70" fill="url(#glow)" opacity=".35"/>')

def classic_lamp():
    return (shadow(40) +
            f'<path d="M-11 0 L-9 -10 L9 -10 L11 0 Z" fill="url(#green)" {L}/>'
            f'<path d="M-6 -10 L-4 -40 L4 -40 L6 -10 Z" fill="url(#green)" {L}/>'
            f'<rect x="-2.6" y="-150" width="5.2" height="112" fill="url(#green)" {L}/>'
            f'<path d="M-9 -150 L9 -150 L6 -156 L-6 -156 Z" fill="url(#green)" {L}/>'
            f'<path d="M-11 -156 L11 -156 L14 -184 L-14 -184 Z" fill="url(#glass)" {L}/>'
            '<ellipse cx="0" cy="-170" rx="6" ry="9" fill="url(#bulb)"/>'
            f'<path d="M-17 -184 L17 -184 L8 -196 L-8 -196 Z" fill="url(#green)" {L}/>'
            f'<circle cx="0" cy="-199" r="3" fill="url(#green)" {L}/>'
            '<ellipse cx="0" cy="-170" rx="40" ry="40" fill="url(#glow)" opacity=".5"/>')

def bench():
    slats = ''.join(f'<rect x="-44" y="{-40 + i * 6}" width="88" height="4.4" rx="1.2" fill="url(#wood)" {L}/>' for i in range(3))
    seat = ''.join(f'<rect x="-46" y="{-24 + i * 4}" width="92" height="3.6" rx="1.2" fill="url(#wood)" {L}/>' for i in range(2))
    return (shadow(100, 24) +
            f'<path d="M-40 0 L-40 -44 M40 0 L40 -44" stroke="#22262c" stroke-width="4" stroke-linecap="round"/>'
            + slats + seat +
            f'<path d="M-44 -16 L-44 0 M44 -16 L44 0 M-46 -24 C-50 -24 -52 -20 -50 -16 L-38 -16 M46 -24 C50 -24 52 -20 50 -16 L38 -16" fill="none" stroke="#22262c" stroke-width="3.4" stroke-linecap="round"/>')

def fountain():
    return (shadow(150, 40, 0.3) +
            f'<ellipse cx="0" cy="-4" rx="70" ry="20" fill="url(#stone)" {L}/>'
            f'<path d="M-70 -4 L-70 -20 A70 20 0 0 1 70 -20 L70 -4 A70 20 0 0 1 -70 -4 Z" fill="url(#stone)" {L}/>'
            f'<ellipse cx="0" cy="-20" rx="70" ry="20" fill="#d9d2c6" {L}/>'
            '<ellipse cx="0" cy="-20" rx="62" ry="16" fill="url(#water)"/>'
            '<path d="M-40 -18 Q-20 -14 0 -18 Q20 -22 40 -18" fill="none" stroke="#e8f8ff" stroke-width="1.4" opacity=".7"/>'
            f'<rect x="-8" y="-70" width="16" height="52" fill="url(#stone)" {L}/>'
            f'<ellipse cx="0" cy="-70" rx="26" ry="7" fill="url(#stone)" {L}/>'
            '<ellipse cx="0" cy="-71" rx="22" ry="5" fill="url(#water)"/>'
            '<path d="M0 -100 C-4 -86 -14 -76 -22 -70 M0 -100 C4 -86 14 -76 22 -70 M0 -100 L0 -72" fill="none" stroke="#dff6ff" stroke-width="2.2" opacity=".85"/>'
            '<path d="M-22 -68 C-30 -54 -36 -40 -40 -24 M22 -68 C30 -54 36 -40 40 -24" fill="none" stroke="#dff6ff" stroke-width="1.6" opacity=".75"/>')

def column():
    flutes = ''.join(f'<path d="M{x} -22 L{x} -246" stroke="#b8b0a2" stroke-width="1" opacity=".7"/>' for x in (-14, -7, 0, 7, 14))
    return (shadow(60) +
            f'<rect x="-28" y="-12" width="56" height="12" fill="url(#marble)" {L}/>'
            f'<rect x="-24" y="-22" width="48" height="10" fill="url(#marble)" {L}/>'
            f'<path d="M-19 -22 L-17 -248 L17 -248 L19 -22 Z" fill="url(#marble)" {L}/>' + flutes +
            f'<path d="M-24 -248 L24 -248 L28 -258 L-28 -258 Z" fill="url(#marble)" {L}/>'
            f'<rect x="-32" y="-268" width="64" height="10" fill="url(#marble)" {L}/>'
            f'<path d="M-28 -258 C-34 -258 -36 -264 -32 -266 M28 -258 C34 -258 36 -264 32 -266" fill="none" stroke="#14161a" stroke-width="1.2"/>')

def broken_column():
    flutes = ''.join(f'<path d="M{x} -22 L{x} -120" stroke="#a59c8e" stroke-width="1" opacity=".7"/>' for x in (-12, -5, 2, 9))
    return (shadow(70) +
            f'<rect x="-28" y="-12" width="56" height="12" fill="url(#stone)" {L}/>'
            f'<path d="M-19 -12 L-18 -118 L-6 -130 L4 -116 L12 -126 L18 -110 L19 -12 Z" fill="url(#stone)" {L}/>' + flutes +
            '<path d="M-6 -60 C-2 -54 4 -52 10 -46" fill="none" stroke="#6e675c" stroke-width="1.2"/>'
            f'<path d="M30 -2 L52 -4 L56 -14 L34 -16 Z" fill="url(#stone)" {L}/><path d="M-50 0 L-34 -2 L-36 -10 L-48 -8 Z" fill="url(#stone)" {L}/>'
            '<path d="M-14 -12 C-20 -18 -24 -12 -22 -6 M14 -12 C20 -20 24 -12 22 -4" fill="#5d8a3a" opacity=".85"/>')

def obelisk():
    return (shadow(70) +
            f'<rect x="-30" y="-14" width="60" height="14" fill="url(#granite)" {L}/>'
            f'<path d="M-18 -14 L-13 -280 L13 -280 L18 -14 Z" fill="url(#granite)" {L}/>'
            f'<path d="M-13 -280 L0 -306 L13 -280 Z" fill="#c9a24a" {L}/>'
            '<path d="M-6 -240 L6 -240 M-4 -220 L4 -220 M0 -232 L0 -208 M-6 -190 C-2 -196 2 -196 6 -190" fill="none" stroke="#2e2c2a" stroke-width="1.6" opacity=".7"/>')

def statue():
    return (shadow(80) +
            f'<rect x="-36" y="-40" width="72" height="40" fill="url(#granite)" {L}/>'
            f'<rect x="-40" y="-46" width="80" height="8" fill="url(#granite)" {L}/>'
            f'<rect x="-40" y="-4" width="80" height="6" fill="url(#granite)" {L}/>'
            # a stone figure of a winged Pokémon, seated, wings raised
            f'<path d="M-10 -46 C-16 -70 -14 -96 -4 -112 C-2 -124 6 -126 10 -116 C18 -100 18 -70 12 -46 Z" fill="url(#stone)" {L}/>'
            f'<path d="M-6 -100 C-30 -118 -58 -120 -70 -104 C-52 -104 -36 -96 -18 -82 Z" fill="url(#stone)" {L}/>'
            f'<path d="M10 -100 C34 -120 62 -122 74 -106 C56 -106 40 -98 22 -84 Z" fill="url(#stone)" {L}/>'
            f'<path d="M-2 -116 C-6 -134 2 -146 12 -140 C10 -132 8 -124 6 -116 Z" fill="url(#stone)" {L}/>'
            '<path d="M-56 -108 L-30 -100 M58 -110 L32 -102" stroke="#8f887c" stroke-width="1"/>')

def mailbox():
    return (shadow(34) +
            f'<rect x="-3" y="-50" width="6" height="50" fill="url(#metal)" {L}/>'
            f'<path d="M-15 -50 L15 -50 L15 -72 C15 -82 -15 -82 -15 -72 Z" fill="url(#red)" {L}/>'
            '<rect x="-9" y="-68" width="18" height="2.4" fill="#1a1a1a"/>'
            f'<path d="M15 -66 L22 -66 L22 -60 L15 -60" fill="#e8c03a" {L}/>')

def traffic_light():
    return (shadow(40) +
            f'<rect x="-3.4" y="-190" width="6.8" height="190" fill="url(#metal)" {L}/>'
            f'<rect x="-12" y="-226" width="24" height="64" rx="4" fill="#1f2328" {L}/>'
            '<circle cx="0" cy="-214" r="7" fill="#ff3b2f"/><circle cx="0" cy="-194" r="7" fill="#4a3a10"/><circle cx="0" cy="-174" r="7" fill="#0f3a1c"/>'
            '<circle cx="0" cy="-214" r="16" fill="url(#glow)" opacity=".6"/>'
            f'<rect x="8" y="-120" width="14" height="20" rx="2" fill="#1f2328" {L}/><rect x="11" y="-116" width="8" height="12" fill="#f2f2f2" opacity=".85"/>')

def bus_stop():
    return (shadow(140, 30, 0.28) +
            f'<rect x="-66" y="-118" width="4" height="118" fill="url(#metal)" {L}/><rect x="62" y="-118" width="4" height="118" fill="url(#metal)" {L}/>'
            f'<rect x="-64" y="-110" width="128" height="92" fill="url(#glass)" {L}/>'
            f'<path d="M-74 -118 L74 -118 L68 -128 L-68 -128 Z" fill="url(#metal)" {L}/>'
            f'<rect x="-50" y="-34" width="100" height="5" fill="url(#wood)" {L}/>'
            f'<rect x="40" y="-104" width="20" height="40" fill="#f4f4f0" {L}/><rect x="43" y="-100" width="14" height="6" fill="#2a5aa6"/>'
            '<path d="M-60 -106 L-30 -30" stroke="#ffffff" stroke-width="2" opacity=".4"/>')

def planter():
    flowers = ''.join(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{c}" stroke="#4a1f2a" stroke-width=".6"/>'
                      for x, y, r, c in ((-24, -40, 4, '#e8547a'), (-14, -46, 4.4, '#f6d24a'), (-2, -42, 4, '#ffffff'), (10, -47, 4.4, '#e8547a'), (22, -41, 4, '#c58af0'), (-8, -52, 3.6, '#f6d24a'), (16, -54, 3.6, '#ffffff')))
    return (shadow(80, 22) +
            f'<path d="M-38 -32 L38 -32 L34 0 L-34 0 Z" fill="url(#granite)" {L}/>'
            f'<rect x="-40" y="-36" width="80" height="6" fill="url(#granite)" {L}/>'
            '<path d="M-34 -36 C-30 -50 -18 -56 -6 -50 C2 -60 18 -58 24 -48 C30 -50 36 -44 34 -36 Z" fill="#3d7a32"/>' + flowers)

def parasol():
    return (shadow(150, 40, 0.25) +
            f'<rect x="-2.4" y="-160" width="4.8" height="160" fill="url(#metal)" {L}/>'
            f'<ellipse cx="0" cy="-40" rx="34" ry="9" fill="#f2f0ea" {L}/><path d="M-30 -38 L-30 0 M30 -38 L30 0" stroke="#22262c" stroke-width="3"/>'
            f'<path d="M-80 -150 Q0 -196 80 -150 Q40 -144 0 -146 Q-40 -144 -80 -150 Z" fill="url(#red)" {L}/>'
            '<path d="M-40 -147 Q-30 -172 0 -182 M40 -147 Q30 -172 0 -182 M0 -146 L0 -182" fill="none" stroke="#f6e6e0" stroke-width="2" opacity=".7"/>')

def bin_():
    return (shadow(36) +
            f'<path d="M-15 -52 L15 -52 L13 0 L-13 0 Z" fill="url(#green)" {L}/>'
            f'<rect x="-17" y="-58" width="34" height="7" rx="2" fill="url(#green)" {L}/>'
            '<path d="M-8 -44 L-7 -6 M0 -44 L0 -6 M8 -44 L7 -6" stroke="#0d1c14" stroke-width="1.4" opacity=".7"/>')

def hydrant():
    return (shadow(30) +
            f'<rect x="-11" y="-6" width="22" height="6" fill="url(#red)" {L}/>'
            f'<path d="M-8 -6 L-8 -30 C-8 -40 8 -40 8 -30 L8 -6 Z" fill="url(#red)" {L}/>'
            f'<rect x="-14" y="-26" width="28" height="6" rx="2" fill="url(#red)" {L}/>'
            f'<circle cx="0" cy="-40" r="3" fill="#c0c4ca" {L}/>')

def bollard():
    return shadow(22) + f'<rect x="-6" y="-46" width="12" height="46" rx="5" fill="url(#metal)" {L}/><rect x="-6" y="-38" width="12" height="4" fill="#e8c03a"/>'

def well():
    return (shadow(100, 30) +
            f'<path d="M-40 -40 L40 -40 L38 0 L-38 0 Z" fill="url(#stone)" {L}/>'
            ''.join(f'<path d="M-38 {-30 + i * 10} L38 {-30 + i * 10}" stroke="#8f887c" stroke-width="1"/>' for i in range(3)) +
            f'<ellipse cx="0" cy="-40" rx="40" ry="10" fill="#4a4540" {L}/><ellipse cx="0" cy="-40" rx="32" ry="7" fill="#1e2a30"/>'
            f'<rect x="-36" y="-130" width="6" height="90" fill="url(#wood)" {L}/><rect x="30" y="-130" width="6" height="90" fill="url(#wood)" {L}/>'
            f'<path d="M-50 -126 L0 -156 L50 -126 L44 -120 L0 -146 L-44 -120 Z" fill="#7a4a2e" {L}/>'
            f'<rect x="-30" y="-100" width="60" height="5" fill="url(#wood)" {L}/><path d="M0 -95 L0 -60" stroke="#5a4030" stroke-width="1.4"/><rect x="-6" y="-60" width="12" height="12" fill="url(#wood)" {L}/>')

def crystal():
    return (shadow(60) +
            f'<path d="M-10 0 L-26 -40 L-14 -120 L4 -150 L18 -110 L26 -38 L12 0 Z" fill="url(#crystal)" {L}/>'
            f'<path d="M-30 0 L-40 -30 L-30 -70 L-18 -30 L-16 0 Z" fill="url(#crystal)" {L}/><path d="M20 0 L36 -28 L32 -62 L22 -36 L18 0 Z" fill="url(#crystal)" {L}/>'
            '<path d="M-14 -120 L4 -40 M4 -150 L4 -40" stroke="#ffffff" stroke-width="1.4" opacity=".6"/>'
            '<ellipse cx="0" cy="-80" rx="50" ry="70" fill="url(#glow)" opacity=".25"/>')

def signpost():
    return (shadow(30) +
            f'<rect x="-3.4" y="-110" width="6.8" height="110" fill="url(#wood)" {L}/>'
            f'<path d="M-2 -100 L44 -100 L54 -90 L44 -80 L-2 -80 Z" fill="url(#wood)" {L}/>'
            f'<path d="M2 -72 L-44 -72 L-54 -62 L-44 -52 L2 -52 Z" fill="url(#wood)" {L}/>'
            '<path d="M6 -90 L40 -90 M-6 -62 L-40 -62" stroke="#3a2412" stroke-width="2" opacity=".6"/>')

def bikes():
    def bike(x):
        return (f'<circle cx="{x - 16}" cy="-14" r="13" fill="none" stroke="#1c1e22" stroke-width="2.6"/><circle cx="{x + 16}" cy="-14" r="13" fill="none" stroke="#1c1e22" stroke-width="2.6"/>'
                f'<path d="M{x - 16} -14 L{x - 4} -32 L{x + 12} -32 L{x + 16} -14 M{x - 4} -32 L{x} -14 L{x + 12} -32 M{x - 6} -38 L{x - 2} -38 M{x + 10} -40 L{x + 16} -40" fill="none" stroke="#2a5aa6" stroke-width="3" stroke-linecap="round"/>')
    return shadow(120, 26, 0.25) + f'<path d="M-60 0 L-60 -24 L60 -24 L60 0" fill="none" stroke="url(#metal)" stroke-width="3"/>' + bike(-30) + bike(30)

PROPS = [('Street Lamp', street_lamp), ('Classic Lamp Post', classic_lamp), ('Park Bench', bench), ('Fountain', fountain),
         ('Marble Column', column), ('Ruined Column', broken_column), ('Obelisk', obelisk), ('Statue', statue),
         ('Mailbox', mailbox), ('Traffic Light', traffic_light), ('Bus Stop', bus_stop), ('Flower Planter', planter),
         ('Parasol Table', parasol), ('Litter Bin', bin_), ('Fire Hydrant', hydrant), ('Bollard', bollard),
         ('Stone Well', well), ('Sky Crystal', crystal), ('Signpost', signpost), ('Bicycle Rack', bikes)]

if __name__ == '__main__':
    out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    (out / 'props.json').write_text(json.dumps({'defs': DEFS, 'props': [[n, f()] for n, f in PROPS]}), encoding='utf-8')
    print('ok', len(PROPS))
