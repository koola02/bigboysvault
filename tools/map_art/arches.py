"""Release 46: the region arches redesigned (the owner, 27 Nov 2026: "All region arches are currently oversized. Reduce their
scale and redesign them to look realistic, solid, and architecturally impressive ... The region name must use a beautiful
font that complements each arch ... Region 1: elegant, modest; Regions 2-6: distinctive; Region 7: ancient desert stone;
Region 8: inspired by the Arc de Triomphe ... Save the new designs for our reference. An arch must display the name of the
destination region it leads to").
Each arch is drawn in the style of the region it STANDS in, and carries the name of the region it LEADS to. Drawn at four
times the game's scale; 7 squares wide (448 px) by about 4.5 squares tall. Writes:
  tools/map_art/arches/arches.html     the reference sheet (all eight styles, with sample names)
  page.html                            one SVG per gate in the game (x_arch_<map>_<x0>), for lrt_render.mjs
Run: python tools/map_art/arches.py <out dir>
"""
import json, pathlib, sys

T = 64
W = 7 * T            # the span the arch is drawn for (its pillars sit on the gate's two end squares)

FONTS = {
    'verdant': "'Palatino Linotype', 'Book Antiqua', Georgia, serif",
    'emberfall': "'Copperplate Gothic Bold', 'Copperplate Gothic', 'Trebuchet MS', sans-serif",
    'azure': "'Segoe Script', 'Lucida Handwriting', cursive",
    'frostveil': "'Constantia', 'Cambria', Georgia, serif",
    'duskmire': "'Old English Text MT', 'Blackadder ITC', 'Book Antiqua', serif",
    'voltaris': "'Segoe UI', 'Bahnschrift', Arial, sans-serif",
    'solstice': "'Papyrus', 'Perpetua Titling MT', 'Copperplate Gothic Light', serif",
    'celestial': "'Perpetua Titling MT', 'Trajan Pro', 'Book Antiqua', serif",
}

DEFS = '''<defs>
<linearGradient id="stoneW" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#c9bfae"/><stop offset=".5" stop-color="#e6ddcc"/><stop offset="1" stop-color="#a89d8b"/></linearGradient>
<linearGradient id="stoneH" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ebe3d3"/><stop offset="1" stop-color="#b8ad9a"/></linearGradient>
<linearGradient id="basalt" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2a2422"/><stop offset=".5" stop-color="#4a3f3a"/><stop offset="1" stop-color="#1e1a18"/></linearGradient>
<linearGradient id="emberGlow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffcf6a"/><stop offset="1" stop-color="#e2581e"/></linearGradient>
<linearGradient id="coral" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#e9e4d8"/><stop offset=".5" stop-color="#fbf8f0"/><stop offset="1" stop-color="#cfc8b8"/></linearGradient>
<linearGradient id="teal" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4fb6c4"/><stop offset="1" stop-color="#1f7a8a"/></linearGradient>
<linearGradient id="timber" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5a3c28"/><stop offset=".5" stop-color="#7d5638"/><stop offset="1" stop-color="#4a3020"/></linearGradient>
<linearGradient id="granite" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8b9096"/><stop offset=".5" stop-color="#b4b9bf"/><stop offset="1" stop-color="#6e7379"/></linearGradient>
<linearGradient id="iron" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2b2f2c"/><stop offset=".5" stop-color="#4c524d"/><stop offset="1" stop-color="#1d201e"/></linearGradient>
<linearGradient id="moss" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5c6650"/><stop offset=".5" stop-color="#7d8a6a"/><stop offset="1" stop-color="#4a5240"/></linearGradient>
<linearGradient id="steelV" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6f767e"/><stop offset=".45" stop-color="#d4dadf"/><stop offset="1" stop-color="#5e656c"/></linearGradient>
<linearGradient id="glassV" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9fd0e8"/><stop offset="1" stop-color="#3a6f8c"/></linearGradient>
<linearGradient id="sand" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#b98a52"/><stop offset=".5" stop-color="#dcb27a"/><stop offset="1" stop-color="#9c7040"/></linearGradient>
<linearGradient id="sandH" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e6c38c"/><stop offset="1" stop-color="#b58a55"/></linearGradient>
<linearGradient id="marbleW" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#d9d6cf"/><stop offset=".5" stop-color="#f6f4ef"/><stop offset="1" stop-color="#bdb9b0"/></linearGradient>
<linearGradient id="marbleH" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbfaf6"/><stop offset="1" stop-color="#cfcac0"/></linearGradient>
<linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6dc8a"/><stop offset=".5" stop-color="#c8983a"/><stop offset="1" stop-color="#f2cf6a"/></linearGradient>
<linearGradient id="shade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="rgba(0,0,0,.35)"/><stop offset="1" stop-color="rgba(0,0,0,0)"/></linearGradient>
<pattern id="blocks" width="32" height="20" patternUnits="userSpaceOnUse"><path d="M0 20H32M16 0V10M0 10H32M0 0V10" stroke="rgba(0,0,0,.14)" stroke-width="1.6" fill="none"/></pattern>
<pattern id="bricksS" width="28" height="14" patternUnits="userSpaceOnUse"><path d="M0 14H28M14 0V7M0 7H28M0 7V14" stroke="rgba(80,50,20,.25)" stroke-width="1.4" fill="none"/></pattern>
</defs>'''

def name_plate(cx, y, text, font, fill, bg_fill, stroke, size=34, w=None, script=False):
    w = w or max(200, len(text) * size * 0.62 + 40)
    return (f'<rect x="{cx-w/2}" y="{y}" width="{w}" height="{size+18}" rx="6" fill="{bg_fill}" stroke="{stroke}" stroke-width="3"/>'
            f'<text x="{cx}" y="{y+size+4}" text-anchor="middle" font-family="{font}" font-size="{size}" font-weight="{"400" if script else "700"}" fill="{fill}" letter-spacing="{0 if script else 2}" textLength="{min(w-30, len(text)*size*0.66)}" lengthAdjust="spacingAndGlyphs">{text}</text>')

def shadow(H):
    return f'<ellipse cx="{W/2}" cy="{H-6}" rx="{W/2-10}" ry="14" fill="rgba(0,0,0,.25)"/>'

def arch_verdant(name):   # Region 1: an elegant, modest stone arch with a slate roof cap and ivy
    H = 300; o = [shadow(H)]
    for px in (0, W - 62):
        o.append(f'<rect x="{px+4}" y="70" width="54" height="{H-76}" fill="url(#stoneW)"/><rect x="{px+4}" y="70" width="54" height="{H-76}" fill="url(#blocks)"/>')
        o.append(f'<rect x="{px}" y="{H-34}" width="62" height="28" fill="#b8ad9a"/><rect x="{px}" y="64" width="62" height="12" fill="#efe8da"/>')
        o.append(f'<path d="M{px+6},{H-60} q10,-40 0,-120 q16,30 6,120 z" fill="#4f7a3a" opacity=".85"/>')   # ivy up the post
        o.append(f'<circle cx="{px+31}" cy="110" r="9" fill="#ffd27a" stroke="#6b5a3a" stroke-width="3"/>')     # a lantern
    o.append(f'<path d="M58,{H-200} Q{W/2},{H-280} {W-58},{H-200} L{W-58},{H-170} Q{W/2},{H-240} 58,{H-170} Z" fill="url(#stoneH)"/><path d="M58,{H-200} Q{W/2},{H-280} {W-58},{H-200} L{W-58},{H-170} Q{W/2},{H-240} 58,{H-170} Z" fill="url(#blocks)"/>')
    o.append(f'<rect x="{W/2-16}" y="{H-262}" width="32" height="28" fill="#efe8da" stroke="#a89d8b" stroke-width="2"/>')   # keystone
    o.append(f'<path d="M-4,{H-232} L{W/2},{H-292} L{W+4},{H-232} Z" fill="#5a6470" opacity=".0"/>')
    o.append(name_plate(W / 2, 4, name, FONTS['verdant'], '#3c3428', '#f4efe4', '#a89d8b', 30))
    return H, ''.join(o)

def arch_emberfall(name):   # Region 2: basalt columns, an iron lintel, glowing ember braziers
    H = 300; o = [shadow(H)]
    for px in (0, W - 66):
        for k in range(3): o.append(f'<rect x="{px+k*22}" y="{60+k*8}" width="22" height="{H-66-k*8}" fill="url(#basalt)" stroke="#120e0c" stroke-width="1.5"/>')
        o.append(f'<path d="M{px+8},{H-120} l6,-30 l5,30 z" fill="#ff8a3a" opacity=".7"/>')
        o.append(f'<path d="M{px+10},40 q22,-34 44,0 z" fill="url(#emberGlow)"/><rect x="{px+12}" y="40" width="40" height="14" fill="#2a2422"/>')   # brazier
    o.append(f'<rect x="40" y="{H-232}" width="{W-80}" height="34" fill="url(#basalt)" stroke="#0f0c0a" stroke-width="2"/><rect x="40" y="{H-200}" width="{W-80}" height="6" fill="#e2581e" opacity=".55"/>')
    for k in range(6): o.append(f'<rect x="{70+k*(W-140)/5-6}" y="{H-226}" width="12" height="22" fill="#5c1a0e"/>')
    o.append(name_plate(W / 2, 8, name, FONTS['emberfall'], '#ffd9a0', '#2a1712', '#e2581e', 30))
    return H, ''.join(o)

def arch_azure(name):   # Region 3: a white coastal arch with a teal tiled roof and rope swags
    H = 300; o = [shadow(H)]
    for px in (0, W - 60):
        o.append(f'<rect x="{px+4}" y="74" width="52" height="{H-80}" rx="6" fill="url(#coral)"/>')
        o.append(f'<path d="M{px},74 L{px+30},48 L{px+60},74 Z" fill="url(#teal)"/>')
        o.append(f'<circle cx="{px+30}" cy="{H-90}" r="10" fill="none" stroke="#c9a46a" stroke-width="4"/>')   # a life ring
    o.append(f'<path d="M56,{H-178} Q{W/2},{H-258} {W-56},{H-178}" stroke="url(#coral)" stroke-width="30" fill="none"/>')
    o.append(f'<path d="M56,{H-178} Q{W/2},{H-150} {W-56},{H-178}" stroke="#c9a46a" stroke-width="4" fill="none"/>')   # a rope swag
    o.append(name_plate(W / 2, 6, name, FONTS['azure'], '#165a6a', '#fbf8f0', '#4fb6c4', 34, script=True))
    return H, ''.join(o)

def arch_frostveil(name):   # Region 4: Nordic timber on granite, a snow-laden gabled roof
    H = 320; o = [shadow(H)]
    for px in (0, W - 60):
        o.append(f'<rect x="{px}" y="{H-90}" width="60" height="84" fill="url(#granite)"/><rect x="{px}" y="{H-90}" width="60" height="84" fill="url(#blocks)"/>')
        o.append(f'<rect x="{px+12}" y="96" width="36" height="{H-186}" fill="url(#timber)"/>')
        o.append(f'<path d="M{px+12},{H-140} l36,-60 M{px+48},{H-140} l-36,-60" stroke="#3a2618" stroke-width="5"/>')
    o.append(f'<path d="M-10,110 L{W/2},40 L{W+10},110 Z" fill="#4a3020"/><path d="M-10,110 L{W/2},40 L{W+10},110 L{W+10},118 L{W/2},50 L-10,118 Z" fill="#f4f8fc"/>')   # the snowy gable
    o.append(f'<rect x="20" y="110" width="{W-40}" height="18" fill="url(#timber)"/>')
    for k in range(9): o.append(f'<path d="M{30+k*(W-60)/8},128 l-3,{10+(k%3)*5} l6,0 z" fill="#dff1ff"/>')   # icicles
    o.append(name_plate(W / 2, 134, name, FONTS['frostveil'], '#f4f8fc', '#2e4a66', '#9cc4e4', 26, w=W - 120))
    return H, ''.join(o)

def arch_duskmire(name):   # Region 5: weathered mossy stone with a wrought-iron crown and hanging lanterns
    H = 320; o = [shadow(H)]
    for px in (0, W - 58):
        o.append(f'<rect x="{px+2}" y="90" width="54" height="{H-96}" fill="url(#moss)"/><rect x="{px+2}" y="90" width="54" height="{H-96}" fill="url(#blocks)"/>')
        o.append(f'<path d="M{px+2},90 l27,-26 l27,26 z" fill="#3d4436"/>')
    o.append(f'<path d="M56,{H-206} Q{W/2},{H-300} {W-56},{H-206}" stroke="url(#iron)" stroke-width="10" fill="none"/>')
    for k in range(9):
        x = 56 + k * (W - 112) / 8
        o.append(f'<path d="M{x},{H-206 + abs(k-4)*-8} q8,-26 0,-46" stroke="#2b2f2c" stroke-width="4" fill="none"/>')   # iron scrolls
    for x in (110, W / 2, W - 110):
        o.append(f'<line x1="{x}" y1="{H-246}" x2="{x}" y2="{H-206}" stroke="#2b2f2c" stroke-width="3"/><rect x="{x-9}" y="{H-206}" width="18" height="24" rx="3" fill="#ffcf6a" stroke="#2b2f2c" stroke-width="3"/>')
    o.append(name_plate(W / 2, 6, name, FONTS['duskmire'], '#e9e2c2', '#2b2f2c', '#7d8a6a', 32))
    return H, ''.join(o)

def arch_voltaris(name):   # Region 6: modern brushed steel and glass, the name lit in an LED band
    H = 290; o = [shadow(H)]
    for px in (0, W - 46):
        o.append(f'<rect x="{px}" y="60" width="46" height="{H-66}" fill="url(#steelV)"/><rect x="{px+8}" y="80" width="30" height="{H-120}" fill="url(#glassV)" opacity=".85"/>')
        o.append(f'<rect x="{px+20}" y="80" width="6" height="{H-120}" fill="#6ad0ff" opacity=".6"/>')
    o.append(f'<rect x="-6" y="48" width="{W+12}" height="64" rx="4" fill="url(#steelV)"/><rect x="6" y="58" width="{W-12}" height="44" rx="3" fill="#0f1720"/>')
    o.append(f'<rect x="6" y="100" width="{W-12}" height="3" fill="#6ad0ff"/>')
    o.append(f'<text x="{W/2}" y="92" text-anchor="middle" font-family="{FONTS["voltaris"]}" font-size="32" font-weight="700" fill="#e9f6ff" letter-spacing="6" textLength="{min(W-60, len(name)*24)}" lengthAdjust="spacingAndGlyphs">{name}</text>')
    return H, ''.join(o)

def arch_solstice(name):   # Region 7: an ancient sandstone gate, carved bands, a sun disc
    H = 320; o = [shadow(H)]
    for px in (0, W - 70):
        o.append(f'<path d="M{px+6},{H-6} L{px+14},90 L{px+56},90 L{px+64},{H-6} Z" fill="url(#sand)"/><path d="M{px+6},{H-6} L{px+14},90 L{px+56},90 L{px+64},{H-6} Z" fill="url(#bricksS)"/>')
        for k in range(4): o.append(f'<rect x="{px+18}" y="{120+k*40}" width="34" height="5" fill="#8a5a2a" opacity=".55"/>')
        o.append(f'<path d="M{px+22},{150} l6,-12 l6,12 l6,-12 l6,12" stroke="#7a4a1a" stroke-width="2.5" fill="none" opacity=".7"/>')
    o.append(f'<rect x="-8" y="64" width="{W+16}" height="34" fill="url(#sandH)"/><rect x="-8" y="64" width="{W+16}" height="34" fill="url(#bricksS)"/><rect x="-14" y="56" width="{W+28}" height="10" fill="#e8c890"/>')
    o.append(f'<circle cx="{W/2}" cy="34" r="22" fill="url(#gold)" stroke="#8a5a2a" stroke-width="3"/>')
    for k in range(12): o.append(f'<rect x="{W/2-2}" y="2" width="4" height="10" fill="#c8983a" transform="rotate({k*30} {W/2} 34)"/>')
    o.append(f'<text x="{W/2}" y="90" text-anchor="middle" font-family="{FONTS["solstice"]}" font-size="26" font-weight="700" fill="#4a2a0e" letter-spacing="3" textLength="{min(W-40, len(name)*20)}" lengthAdjust="spacingAndGlyphs">{name}</text>')
    return H, ''.join(o)

def arch_celestial(name):   # Region 8: after the Arc de Triomphe: a solid triumphal arch, attic, cornice, reliefs
    H = 360; o = [shadow(H)]
    o.append(f'<rect x="0" y="70" width="{W}" height="{H-76}" fill="url(#marbleW)"/>')                   # the mass
    o.append(f'<path d="M110,{H-6} L110,{H-170} Q{W/2},{H-270} {W-110},{H-170} L{W-110},{H-6} Z" fill="rgba(40,46,60,.55)"/>')   # the vault (open)
    o.append(f'<path d="M110,{H-170} Q{W/2},{H-270} {W-110},{H-170}" stroke="#e8e3d8" stroke-width="10" fill="none"/>')
    for px in (10, W - 100):   # the reliefs on the piers
        o.append(f'<rect x="{px}" y="{H-160}" width="90" height="120" fill="#ece8df" stroke="#c9c3b6" stroke-width="2"/>')
        o.append(f'<path d="M{px+30},{H-60} q15,-60 30,0 M{px+45},{H-120} l0,-20 M{px+20},{H-90} q25,-20 50,0" stroke="#b9b2a4" stroke-width="4" fill="none"/>')
    o.append(f'<rect x="-6" y="64" width="{W+12}" height="14" fill="url(#marbleH)"/><rect x="-6" y="78" width="{W+12}" height="5" fill="rgba(0,0,0,.18)"/>')   # the cornice
    o.append(f'<rect x="0" y="0" width="{W}" height="64" fill="url(#marbleH)"/>')   # the attic
    for k in range(13): o.append(f'<circle cx="{18+k*(W-36)/12}" cy="12" r="5" fill="#d6d1c6"/>')   # the shields along it
    o.append(f'<rect x="20" y="86" width="{W-40}" height="6" fill="url(#gold)"/>')   # a gilt band under the cornice
    o.append(f'<text x="{W/2}" y="52" text-anchor="middle" font-family="{FONTS["celestial"]}" font-size="28" font-weight="700" fill="#5a4a2a" letter-spacing="4" textLength="{min(W-50, len(name)*21)}" lengthAdjust="spacingAndGlyphs">{name}</text>')
    return H, ''.join(o)

STYLES = {'verdant': arch_verdant, 'emberfall': arch_emberfall, 'azure': arch_azure, 'frostveil': arch_frostveil,
          'duskmire': arch_duskmire, 'voltaris': arch_voltaris, 'solstice': arch_solstice, 'celestial': arch_celestial}
REGION_OF_MAP = {'valley': 'verdant', 'cave': 'verdant', 'emberfall': 'emberfall', 'azure': 'azure', 'frostveil': 'frostveil',
                 'duskmire': 'duskmire', 'voltaris': 'voltaris', 'solstice': 'solstice', 'celestial': 'celestial'}
# every gate in the game: (map, x0, the region it leads to) -- the name shown is that region's
GATES = [('voltaris', 31, 'SOLSTICE DESERT'), ('solstice', 86, 'VOLTARIS CITY'), ('celestial', 77, 'SOLSTICE DESERT'),
         ('voltaris', 5, 'VERDANT VALLEY'), ('frostveil', 168, 'DUSKMIRE MARSH'), ('duskmire', 8, 'FROSTVEIL TUNDRA'),
         ('emberfall', 167, 'FROSTVEIL TUNDRA'), ('frostveil', 87, 'EMBERFALL HIGHLANDS'), ('valley', 86, 'EMBERFALL HIGHLANDS'),
         ('cave', 36, 'EMBERFALL HIGHLANDS'), ('valley', 15, 'AZURE COAST')]

def svg(id_, H, body):
    return f'<svg id="{id_}" xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">{DEFS}{body}</svg>'

if __name__ == '__main__':
    out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    ref = pathlib.Path(__file__).resolve().parent / 'arches'; ref.mkdir(exist_ok=True)
    sample = {'verdant': 'AZURE COAST', 'emberfall': 'FROSTVEIL TUNDRA', 'azure': 'VERDANT VALLEY', 'frostveil': 'DUSKMIRE MARSH',
              'duskmire': 'FROSTVEIL TUNDRA', 'voltaris': 'SOLSTICE DESERT', 'solstice': 'VOLTARIS CITY', 'celestial': 'SOLSTICE DESERT'}
    sheet = ['<!doctype html><html><body style="margin:0;background:#3a4a3a;font-family:Arial">']
    for i, (reg, f) in enumerate(STYLES.items(), 1):
        H, body = f(sample[reg])
        sheet.append(f'<div style="display:inline-block;margin:14px;text-align:center;color:#fff"><div style="font-weight:700;margin-bottom:6px">Region {i}: {reg.title()}</div>{svg("ref_" + reg, H, body)}</div>')
    sheet.append('</body></html>')
    (ref / 'arches.html').write_text(''.join(sheet), encoding='utf-8')
    page = ['<!doctype html><html><body style="margin:0;background:transparent">']
    for mp, x0, name in GATES:
        H, body = STYLES[REGION_OF_MAP[mp]](name)
        page.append(svg(f'x_arch_{mp}_{x0}', H, body))
    page.append('</body></html>')
    (out / 'page.html').write_text(''.join(page), encoding='utf-8')
    print('ok', len(GATES))
