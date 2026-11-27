"""Release 48 (the owner, 28 Nov 2026: "There are so many grill shops and they are so small. Also they look like subway
entrances. Remove them and replace a few of them with modern stalls like burger and mexican food stalls"): two modern
street-food stalls three squares wide, in the city's storefront style (a front view with its right side in shade, a flat
roof, a lit sign box on top): a burger stand and a taco stand, each with a big service window and a stainless counter, a
striped awning, the kitchen behind the glass, menu screens, warm lights.
Run: python tools/map_art/food_stalls.py <out.html>   then   node tools/map_art/lrt_render.mjs <out.html> <dir>
The picture's foot is its front-left corner at (16, 236); its front runs 16..240 (the game scales it to the plot's width).
"""
import sys

W, H = 268, 262

def stall(kind):
    burger = kind == 'burger'
    sign_bg, sign_hi, sign_txt = (('#c0392b', '#e05a48', 'BURGERS') if burger else ('#1f8a86', '#37b0aa', 'TACOS'))
    wall_a, wall_b = (('#f4f1ec', '#d9d4cc') if burger else ('#f1e3cf', '#d8c2a2'))
    trim = '#2a2d33' if burger else '#7a3a24'
    stripes = (('#d6403a', '#f6f3ee') if burger else ('#e07a3c', '#f4ead8'))
    o = [f'<defs><linearGradient id="gl{kind}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#cfe4ee"/><stop offset=".5" stop-color="#8fb4c6"/><stop offset="1" stop-color="#5c7f92"/></linearGradient>'
         f'<linearGradient id="st{kind}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8ecef"/><stop offset="1" stop-color="#9aa3aa"/></linearGradient>'
         f'<linearGradient id="wl{kind}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{wall_a}"/><stop offset="1" stop-color="{wall_b}"/></linearGradient>'
         f'<linearGradient id="sh{kind}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="rgba(20,24,30,.42)"/><stop offset="1" stop-color="rgba(20,24,30,0)"/></linearGradient></defs>']
    o.append(f'<path d="M240,236 L262,214 L262,96 L240,118 Z" fill="url(#sh{kind})"/>')                       # its shadow to the right
    o.append(f'<path d="M228,236 L244,226 L244,104 L228,96 Z" fill="{wall_b}" opacity=".75"/><path d="M228,236 L244,226 L244,104 L228,96 Z" fill="rgba(0,0,0,.28)"/>')   # its right side, in shade
    o.append(f'<rect x="16" y="96" width="212" height="140" fill="url(#wl{kind})"/>')                          # the front
    o.append(f'<rect x="10" y="84" width="224" height="14" fill="#3a3e45"/><rect x="10" y="84" width="224" height="3" fill="#6a7078"/><path d="M234,84 L248,76 L248,90 L234,98 Z" fill="#2a2d33"/><path d="M10,84 L24,76 L248,76 L234,84 Z" fill="#4c5158"/>')   # the flat roof's edge and top
    o.append(f'<rect x="58" y="44" width="128" height="34" rx="4" fill="{trim}"/><rect x="62" y="48" width="120" height="26" rx="3" fill="{sign_bg}"/><rect x="62" y="48" width="120" height="7" rx="3" fill="{sign_hi}"/>')
    o.append(f'<text x="122" y="69" text-anchor="middle" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="19" fill="#ffffff" stroke="rgba(0,0,0,.25)" stroke-width="1">{sign_txt}</text>')
    o.append(f'<rect x="76" y="78" width="4" height="8" fill="#2a2d33"/><rect x="164" y="78" width="4" height="8" fill="#2a2d33"/>')   # the sign's posts
    # the kitchen behind a big service window: a hood, menu screens, a warm glow
    o.append(f'<rect x="34" y="124" width="176" height="62" fill="#3b2f2a"/><rect x="34" y="124" width="176" height="62" fill="rgba(255,196,120,.22)"/>')
    o.append(f'<rect x="48" y="128" width="44" height="18" rx="2" fill="#141820"/><rect x="50" y="130" width="40" height="14" fill="{"#f2c94c" if burger else "#e8734a"}"/><rect x="152" y="128" width="44" height="18" rx="2" fill="#141820"/><rect x="154" y="130" width="40" height="14" fill="{"#e05a48" if burger else "#37b0aa"}"/>')
    for i in range(4): o.append(f'<rect x="{53+i*9}" y="{133+(i%2)*4}" width="6" height="2" fill="rgba(255,255,255,.8)"/><rect x="{157+i*9}" y="{133+((i+1)%2)*4}" width="6" height="2" fill="rgba(255,255,255,.8)"/>')
    o.append('<rect x="100" y="126" width="44" height="14" fill="#8a9298"/><rect x="104" y="140" width="36" height="8" fill="#6a7278"/>')   # the extractor hood
    o.append('<rect x="44" y="160" width="156" height="10" fill="#a9b1b8"/><rect x="60" y="152" width="18" height="8" rx="2" fill="#d8dde0"/><rect x="170" y="150" width="14" height="10" rx="2" fill="#d8dde0"/>')
    o.append(f'<rect x="34" y="124" width="176" height="62" fill="url(#gl{kind})" opacity=".42"/><path d="M40,126 L70,126 L44,184 L34,184 Z" fill="rgba(255,255,255,.22)"/><path d="M120,126 L134,126 L108,184 L94,184 Z" fill="rgba(255,255,255,.14)"/>')
    o.append(f'<rect x="30" y="120" width="184" height="4" fill="{trim}"/><rect x="30" y="186" width="184" height="4" fill="{trim}"/><rect x="30" y="120" width="4" height="70" fill="{trim}"/><rect x="210" y="120" width="4" height="70" fill="{trim}"/><rect x="120" y="124" width="3" height="62" fill="{trim}"/>')
    o.append(f'<rect x="24" y="190" width="196" height="9" fill="url(#st{kind})"/><rect x="24" y="199" width="196" height="3" fill="rgba(0,0,0,.3)"/>')   # the stainless counter
    for x, c in ((40, '#c0392b'), (58, '#f2c94c'), (176, '#2f9e5a')) if burger else ((40, '#e8734a'), (58, '#f2c94c'), (176, '#37b0aa')):   # bottles, napkins, a sauce on the counter
        o.append(f'<rect x="{x}" y="181" width="7" height="10" rx="2" fill="{c}"/>')
    # the awning, striped, its scalloped edge, its shadow on the glass
    n = 11
    for i in range(n):
        x = 22 + i * (200 / n)
        o.append(f'<path d="M{x},104 L{x+200/n},104 L{x+200/n+2},120 L{x+2},120 Z" fill="{stripes[i%2]}"/>')
        o.append(f'<path d="M{x+2},120 q{100/n},9 {200/n},0 Z" fill="{stripes[i%2]}"/>')
    o.append('<rect x="22" y="104" width="200" height="3" fill="rgba(0,0,0,.18)"/><rect x="34" y="128" width="176" height="7" fill="rgba(0,0,0,.18)"/>')
    # the lower front: slatted panels, a kick plate, small lights
    for i in range(14): o.append(f'<rect x="{24+i*14}" y="204" width="10" height="26" fill="{"#7a5636" if burger else "#2c7f7a"}" opacity="{0.85 if i%2 else 0.95}"/>')
    o.append(f'<rect x="16" y="230" width="212" height="6" fill="#4a4e55"/>')
    for x in (60, 120, 180): o.append(f'<circle cx="{x}" cy="102" r="2.4" fill="#ffe7a8"/><circle cx="{x}" cy="102" r="6" fill="rgba(255,231,168,.25)"/>')
    if burger:
        o.append('<rect x="186" y="208" width="30" height="14" rx="3" fill="#141820"/><text x="201" y="219" text-anchor="middle" font-family="Arial" font-weight="700" font-size="10" fill="#ff5a4a">OPEN</text>')
    else:   # papel picado bunting along the roof, a cactus in a pot by the corner
        cols = ['#e05a48', '#f2c94c', '#37b0aa', '#9b59b6', '#e8734a', '#2f9e5a']
        for i in range(10):
            x = 26 + i * 20
            o.append(f'<path d="M{x},92 L{x+16},92 L{x+16},101 L{x+8},104 L{x},101 Z" fill="{cols[i%6]}"/>')
        o.append('<path d="M20,90 Q122,98 226,90" stroke="#3a3a3a" stroke-width="1" fill="none"/>')
        o.append('<rect x="196" y="216" width="18" height="16" rx="2" fill="#b0562e"/><rect x="198" y="196" width="8" height="22" rx="4" fill="#3f8a4a"/><rect x="206" y="202" width="6" height="12" rx="3" fill="#4f9a5a"/>')
    return ''.join(o)

if __name__ == '__main__':
    parts = [f'<svg id="b_stall_{k}" xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">{stall(k)}</svg>' for k in ('burger', 'taco')]
    open(sys.argv[1], 'w', encoding='utf-8').write('<!doctype html><html><body style="margin:0;background:transparent">' + ''.join(parts) + '</body></html>')
    print('ok')
