"""Big Boys Vault's navigation icons, release 53 (the owner, 28 Nov 2026: "Completely rethink the website's navigation icon
system ... a much stronger and recognizable Pokémon identity ... modern geometric shapes, refined details, subtle modern
depth ... Absolutely no childish cartoon styling ... Each menu category should have its own recognizable Pokémon-inspired
visual identity and appropriate color").

Each icon is one object from the Pokémon world, drawn as clean geometry in its own colour family, in the site's muted
palette: no black outlines (each shape is edged in a darker tone of its own colour), depth from flat shade planes (the
lower and right side of a form a step darker) and a thin light edge where the light falls, never a gradient.

  home           a Pokémon Center: its domed red roof, the ball emblem, glass doors           crimson
  stores         a Poké Mart: the blue roof band and awning, the shop window                   royal blue
  trainers       a trainer's cap, seen from the front                                          amber
  chat           a speech bubble split like a Poké Ball                                        teal
  vouches        a gym badge: a faceted octagon                                                gold
  orders         a parcel sealed with a ball                                                   bronze
  cart           a market basket with a Poké Ball in it                                        slate and red
  bag            a trainer's bag (the Menu): flap, buckle, ball emblem                         violet
  bookmarks      a contest ribbon: a rosette with tails and a star                             rose
  notifications  the "!" of an encounter                                                       orange
  arcade         a handheld game system                                                        green
  scanner        a Pokédex: the hinge, the big blue lens, the lights, the screen               red
  faq            an Unown "?": the curl with its eye                                           slate
  admin          a Master Ball                                                                 violet
  logout         an Escape Rope: a coil with the way out                                       bronze
  login          a Poké Ball                                                                   red

Original drawings, not copies of official art. Writes static/img/pk.svg (one <symbol> per icon, 48 x 48) and a preview
page (python tools/pk_icons.py preview-dir).
"""
import pathlib, sys
R = pathlib.Path(r"C:\Users\jolhi\Personal Claude Code\marcuru-rs")

# colour families: (base, shade, edge, light)
C = {
    'crimson': ('#d8434b', '#b7323b', '#8f2129', '#f08a8f'),
    'blue':    ('#3c6cc8', '#2d56a6', '#1d3c7a', '#86a8e8'),
    'amber':   ('#e19a35', '#c27e1f', '#8f5a12', '#f5c784'),
    'teal':    ('#2c9ba4', '#1f7f87', '#14595f', '#79d0d6'),
    'gold':    ('#d9aa3d', '#b88a24', '#86621a', '#f2d382'),
    'bronze':  ('#b47c48', '#956134', '#6a4222', '#dcaa7c'),
    'violet':  ('#7657c3', '#5d419f', '#412c75', '#ae99e8'),
    'rose':    ('#cf5088', '#ae3a6c', '#7e2a4f', '#ef95ba'),
    'green':   ('#4e9b5d', '#3a7c47', '#285833', '#8fcd99'),
    'slate':   ('#4f5f82', '#3c4a69', '#28324a', '#8e9cc0'),
    'orange':  ('#e17a31', '#c2621f', '#8f4413', '#f5ac78'),
}
WHITE, WHITE_S, WHITE_E = '#f6f3ed', '#dcd6cc', '#a9a294'
INK = '#222a3b'          # only for a ball's band and small details, never as an outline
GLASS, GLASS_S = '#a9d6ef', '#79b7dc'

def ball(cx, cy, r, fam='crimson', band=None):
    """A Poké Ball: the coloured top, the white bottom, the band, the button; its right side a step darker."""
    b, s, e, l = C[fam]
    w = band or max(1.6, r * 0.2)
    return (f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{WHITE}"/>'
            f'<path d="M{cx-r} {cy}a{r} {r} 0 0 1 {2*r} 0z" fill="{b}"/>'
            f'<path d="M{cx+r*0.2} {cy-r*0.98}a{r} {r} 0 0 1 {r*0.8} {r*0.98}h-{r*0.5}a{r*0.75} {r*0.75} 0 0 0-{r*0.3}-{r*0.6}z" fill="{s}"/>'
            f'<path d="M{cx+r*0.2} {cy+r*0.98}a{r} {r} 0 0 0 {r*0.8}-{r*0.98}h-{r*0.5}a{r*0.75} {r*0.75} 0 0 1-{r*0.3} {r*0.6}z" fill="{WHITE_S}"/>'
            f'<path d="M{cx-r*0.62} {cy-r*0.62}a{r*0.88} {r*0.88} 0 0 1 {r*0.5}-{r*0.22}" fill="none" stroke="{l}" stroke-width="{max(1, r*0.12):.2f}" stroke-linecap="round"/>'
            f'<rect x="{cx-r}" y="{cy-w/2}" width="{2*r}" height="{w}" fill="{INK}"/>'
            f'<circle cx="{cx}" cy="{cy}" r="{r*0.38:.2f}" fill="{INK}"/>'
            f'<circle cx="{cx}" cy="{cy}" r="{r*0.25:.2f}" fill="{WHITE}"/>'
            f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="none" stroke="{e}" stroke-width="1.2"/>')

def sym(id_, title, body):
    return f'<symbol id="{id_}" viewBox="0 0 48 48"><title>{title}</title><g stroke-linejoin="round" stroke-linecap="round">{body}</g></symbol>'

S = {}
b, s, e, l = C['crimson']
S['home'] = ('Home',
    # the Pokémon Center: a cream building, a domed red roof with its eave, the ball emblem, glass doors
    f'<path d="M9 22h30v18.5a1.5 1.5 0 0 1-1.5 1.5h-27A1.5 1.5 0 0 1 9 40.5z" fill="{WHITE}" stroke="{WHITE_E}" stroke-width="1.2"/>'
    f'<path d="M31 22h8v18.5a1.5 1.5 0 0 1-1.5 1.5H31z" fill="{WHITE_S}"/>'
    f'<path d="M6 23.5C6 13 14 7 24 7s18 6 18 16.5z" fill="{b}" stroke="{e}" stroke-width="1.2"/>'
    f'<path d="M30 8.5C37 11 42 16 42 23.5h-9C33 16.5 32 12 30 8.5z" fill="{s}"/>'
    f'<path d="M10 16.5C12.5 12 17 9.5 22 9" fill="none" stroke="{l}" stroke-width="1.4"/>'
    f'<rect x="5" y="22.5" width="38" height="3" rx="1" fill="{e}"/>'
    + ball(24, 16.5, 4.6) +
    f'<rect x="18.5" y="30" width="11" height="12" rx="1" fill="{GLASS}" stroke="#4f8db3" stroke-width="1.1"/>'
    f'<path d="M24 30v12" stroke="#4f8db3" stroke-width="1.1"/><path d="M19.5 31.5l3 3" stroke="#fff" stroke-width="1" opacity=".7"/>'
    f'<rect x="11.5" y="30" width="5" height="5" rx=".8" fill="{GLASS}"/><rect x="31.5" y="30" width="5" height="5" rx=".8" fill="{GLASS_S}"/>')

b, s, e, l = C['blue']
S['stores'] = ('Stores',
    # the Poké Mart: a cream shop, a blue roof band, a blue and white scalloped awning, the window and door
    f'<path d="M8 21h32v19.5a1.5 1.5 0 0 1-1.5 1.5h-29A1.5 1.5 0 0 1 8 40.5z" fill="{WHITE}" stroke="{WHITE_E}" stroke-width="1.2"/>'
    f'<path d="M32 21h8v19.5a1.5 1.5 0 0 1-1.5 1.5H32z" fill="{WHITE_S}"/>'
    f'<path d="M7 8.5a1.5 1.5 0 0 1 1.5-1.5h31A1.5 1.5 0 0 1 41 8.5V15H7z" fill="{b}" stroke="{e}" stroke-width="1.2"/>'
    f'<path d="M33 7h6.5A1.5 1.5 0 0 1 41 8.5V15h-8z" fill="{s}"/>'
    f'<path d="M9.5 9.2h12" stroke="{l}" stroke-width="1.3"/>'
    + ''.join(f'<path d="M{6 + i*6} 15h6v4.2a3 3 0 0 1-6 0z" fill="{b if i % 2 == 0 else WHITE}" stroke="{e if i % 2 == 0 else WHITE_E}" stroke-width="1"/>' for i in range(6)) +
    ball(24, 11, 2.9, 'crimson', 1) +
    f'<rect x="11" y="26" width="10" height="7.5" rx="1" fill="{GLASS}" stroke="#4f8db3" stroke-width="1.1"/>'
    f'<path d="M12.5 27.5l3 3" stroke="#fff" stroke-width="1" opacity=".7"/>'
    f'<rect x="26" y="26" width="9" height="16" rx="1" fill="{b}" stroke="{e}" stroke-width="1.1"/>'
    f'<rect x="28" y="28" width="5" height="6" rx=".6" fill="{GLASS}"/><circle cx="32.6" cy="36.5" r=".9" fill="{l}"/>')

b, s, e, l = C['amber']
S['trainers'] = ('Trainers',
    # a trainer's cap from the front: the crown in two panels, a white front panel with an emblem, the bill
    f'<path d="M8 30.5C8 18 15 9.5 24 9.5S40 18 40 30.5z" fill="{b}" stroke="{e}" stroke-width="1.2"/>'
    f'<path d="M28 10.5C35 13 40 20.5 40 30.5h-7C33 22 31.5 15 28 10.5z" fill="{s}"/>'
    f'<path d="M14.5 17C17 13.5 20 11.8 23 11.5" fill="none" stroke="{l}" stroke-width="1.5"/>'
    f'<path d="M16 30.5c0-8.5 3.5-15.5 8-15.5s8 7 8 15.5z" fill="{WHITE}" stroke="{WHITE_E}" stroke-width="1"/>'
    f'<path d="M26.5 16.5c2.5 2.5 5 7.5 5.5 14h-3.5c-.3-5.5-1.2-10-2-14z" fill="{WHITE_S}"/>'
    f'<path d="M24 19.5l3.2 4.6-3.2 4.6-3.2-4.6z" fill="{C["blue"][0]}" stroke="{C["blue"][2]}" stroke-width=".9"/>'
    f'<circle cx="24" cy="9.8" r="1.6" fill="{e}"/>'
    f'<path d="M5 31.5c0-1.4 1.1-2 2.5-2h33c1.4 0 2.5.6 2.5 2 0 2.6-8.4 7-19 7S5 34.1 5 31.5z" fill="{s}" stroke="{e}" stroke-width="1.2"/>'
    f'<path d="M9 33.4c3.5 1.8 9 3 15 3" fill="none" stroke="{l}" stroke-width="1.1" opacity=".8"/>')

b, s, e, l = C['teal']
S['chat'] = ('Vault Chat',
    # a speech bubble split like a ball: teal top, white bottom, the band and the button
    f'<path d="M7 21.5C7 13.5 14.6 7.5 24 7.5S41 13.5 41 21.5 33.4 35.5 24 35.5c-2.2 0-4.3-.3-6.2-.9L10 39.5l2.2-7.2C8.9 29.6 7 25.8 7 21.5z" fill="{WHITE}" stroke="{WHITE_E}" stroke-width="1.2"/>'
    f'<path d="M7 21.5C7 13.5 14.6 7.5 24 7.5S41 13.5 41 21.5z" fill="{b}" stroke="{e}" stroke-width="1.2"/>'
    f'<path d="M30 8.7c6.5 2 11 7 11 12.8h-8c0-5-1-9.6-3-12.8z" fill="{s}"/>'
    f'<path d="M12 15c2.2-2.8 5.6-4.7 9.6-5.3" fill="none" stroke="{l}" stroke-width="1.4"/>'
    f'<path d="M33 22c0 5.5-2.2 10-6 12.3 6.8-1 12.4-5.5 13.8-11.3z" fill="{WHITE_S}"/>'
    f'<rect x="7" y="20.3" width="34" height="2.4" fill="{INK}"/>'
    f'<circle cx="24" cy="21.5" r="4.6" fill="{INK}"/><circle cx="24" cy="21.5" r="3" fill="{WHITE}"/>')

b, s, e, l = C['gold']
oct_pts = [(24, 5), (37.4, 10.6), (43, 24), (37.4, 37.4), (24, 43), (10.6, 37.4), (5, 24), (10.6, 10.6)]
inner = [(24, 14), (31, 17), (34, 24), (31, 31), (24, 34), (17, 31), (14, 24), (17, 17)]
pts = lambda P: ' '.join(f'{x},{y}' for x, y in P)
facets = ''.join(f'<polygon points="{pts([oct_pts[i], oct_pts[(i+1)%8], inner[(i+1)%8], inner[i]])}" fill="{[l, b, b, s, s, e, s, b][i]}"/>' for i in range(8))
S['vouches'] = ('Vouches',
    # a gym badge: a faceted octagon, lit from the top left, a raised gem in its middle
    f'<polygon points="{pts(oct_pts)}" fill="{b}"/>' + facets +
    f'<polygon points="{pts(inner)}" fill="{C["blue"][0]}"/>'
    f'<polygon points="{pts([inner[7], inner[0], inner[1], (24, 24)])}" fill="{C["blue"][3]}"/>'
    f'<polygon points="{pts([inner[3], inner[4], inner[5], (24, 24)])}" fill="{C["blue"][2]}"/>'
    f'<polygon points="{pts(oct_pts)}" fill="none" stroke="{e}" stroke-width="1.2"/>'
    f'<polygon points="{pts(inner)}" fill="none" stroke="{C["blue"][2]}" stroke-width="1"/>')

b, s, e, l = C['bronze']
S['orders'] = ('Orders',
    # a parcel seen from the front corner: its lid, its two faces, the tape, a ball seal
    f'<path d="M24 6l17 8v20L24 42 7 34V14z" fill="{b}" stroke="{e}" stroke-width="1.2"/>'
    f'<path d="M24 22l17-8v20L24 42z" fill="{s}"/>'
    f'<path d="M7 14l17-8 17 8-17 8z" fill="{l}"/>'
    f'<path d="M15.5 10l17 8v6l-3 1.4V19.4l-17-8z" fill="{WHITE_S}" opacity=".9"/>'
    f'<path d="M7 14l17 8 17-8M24 22v20" fill="none" stroke="{e}" stroke-width="1.1"/>'
    + ball(15.5, 29, 4.2))

S['cart'] = ('Cart',
    # a market basket in slate, a ball sitting in it
    ball(24, 15, 8.5) +
    f'<path d="M6 19.5h36l-3.6 19.2a2 2 0 0 1-2 1.6H11.6a2 2 0 0 1-2-1.6z" fill="{C["slate"][0]}" stroke="{C["slate"][2]}" stroke-width="1.2"/>'
    f'<path d="M30 19.5h12l-3.6 19.2a2 2 0 0 1-2 1.6H30z" fill="{C["slate"][1]}"/>'
    f'<rect x="5" y="18" width="38" height="4" rx="1.6" fill="{C["slate"][2]}"/>'
    f'<path d="M16 26v9M24 26v9M32 26v9" stroke="{C["slate"][3]}" stroke-width="1.6"/>')

b, s, e, l = C['violet']
S['bag'] = ('Menu',
    # a trainer's bag: the body, the flap with a ball emblem, the strap, a buckle
    f'<path d="M15 12a9 9 0 0 1 18 0" fill="none" stroke="{e}" stroke-width="2.6"/>'
    f'<path d="M8 19.5A5.5 5.5 0 0 1 13.5 14h21a5.5 5.5 0 0 1 5.5 5.5V37a5 5 0 0 1-5 5H13a5 5 0 0 1-5-5z" fill="{b}" stroke="{e}" stroke-width="1.2"/>'
    f'<path d="M32 14h2.5a5.5 5.5 0 0 1 5.5 5.5V37a5 5 0 0 1-5 5H32z" fill="{s}"/>'
    f'<path d="M8 19.5A5.5 5.5 0 0 1 13.5 14h21a5.5 5.5 0 0 1 5.5 5.5V27c0 2-1.6 3.4-3.6 3.4H11.6C9.6 30.4 8 29 8 27z" fill="{l}" stroke="{e}" stroke-width="1.1"/>'
    f'<path d="M11 18.5c1-1.4 2.4-2 4-2h8" fill="none" stroke="#fff" stroke-width="1.2" opacity=".55"/>'
    + ball(24, 22.5, 4.4) +
    f'<rect x="21" y="34" width="6" height="4.2" rx="1" fill="{C["gold"][0]}" stroke="{C["gold"][2]}" stroke-width="1"/>')

b, s, e, l = C['rose']
petals = ''.join(f'<circle cx="{24 + 9.2 * __import__("math").cos(a):.2f}" cy="{17 + 9.2 * __import__("math").sin(a):.2f}" r="4.6" fill="{b if i % 2 else s}" stroke="{e}" stroke-width="1"/>' for i, a in enumerate([k * 3.14159 / 5 for k in range(10)]))
S['bookmarks'] = ('Bookmarks',
    # a contest ribbon: two tails, a rosette of petals, a gold star at its heart
    f'<path d="M17 24l-4 19 6-3.5 4 4.5 1-16z" fill="{s}" stroke="{e}" stroke-width="1.1"/>'
    f'<path d="M31 24l4 19-6-3.5-4 4.5-1-16z" fill="{b}" stroke="{e}" stroke-width="1.1"/>'
    + petals +
    f'<circle cx="24" cy="17" r="8.6" fill="{WHITE}" stroke="{e}" stroke-width="1.1"/>'
    f'<path d="M24 10.6l1.9 4 4.4.5-3.3 3 .9 4.4L24 20.3l-3.9 2.2.9-4.4-3.3-3 4.4-.5z" fill="{C["gold"][0]}" stroke="{C["gold"][2]}" stroke-width=".9"/>'
    f'<path d="M24 10.6l1.9 4 4.4.5-3.3 3-3 -2.3z" fill="{C["gold"][3]}"/>')

b, s, e, l = C['orange']
S['notifications'] = ('Notifications',
    # the "!" over a Pokémon's head when it's spotted: a white balloon, an orange edge, a bold mark
    f'<path d="M24 5c9.4 0 17 6.6 17 15s-7.6 15-17 15c-1.3 0-2.6-.1-3.9-.4L13 40l1.5-7.4C10 29.9 7 25.3 7 20 7 11.6 14.6 5 24 5z" fill="{WHITE}" stroke="{e}" stroke-width="1.4"/>'
    f'<path d="M31 6.6C36.9 9 41 14.1 41 20s-4.1 11-10 13.4c3.3-3.6 5-8.3 5-13.4s-1.7-9.8-5-13.4z" fill="{WHITE_S}"/>'
    f'<path d="M21.6 11.5h4.8l-.9 13.2h-3z" fill="{b}" stroke="{e}" stroke-width="1"/>'
    f'<circle cx="24" cy="29.2" r="2.6" fill="{b}" stroke="{e}" stroke-width="1"/>')

b, s, e, l = C['green']
S['arcade'] = ('Vault Arcade',
    # a handheld: the body, its screen with a lit pixel field, the cross pad, two buttons
    f'<rect x="11" y="4.5" width="26" height="39" rx="3" fill="{WHITE}" stroke="{WHITE_E}" stroke-width="1.2"/>'
    f'<path d="M31 4.5h3a3 3 0 0 1 3 3v33a3 3 0 0 1-3 3h-3z" fill="{WHITE_S}"/>'
    f'<rect x="14" y="8" width="20" height="15.5" rx="1.6" fill="{C["slate"][1]}"/>'
    f'<rect x="16.5" y="10.2" width="15" height="11" rx=".6" fill="{l}"/>'
    f'<path d="M19 18.5h3v-3h3v-3h3" fill="none" stroke="{e}" stroke-width="1.6"/><rect x="18" y="12" width="2" height="2" fill="{s}"/>'
    f'<path d="M17 29.5h2.4v-2.4h3v2.4h2.4v3h-2.4v2.4h-3v-2.4H17z" fill="{INK}"/>'
    f'<circle cx="31" cy="29.5" r="2.2" fill="{b}" stroke="{e}" stroke-width="1"/><circle cx="27" cy="32.6" r="2.2" fill="{b}" stroke="{e}" stroke-width="1"/>'
    f'<path d="M22 38.5l2-1.2M26 38.5l2-1.2" stroke="{WHITE_E}" stroke-width="1.3"/>')

b, s, e, l = C['crimson']
S['scanner'] = ('Scanner',
    # a Pokédex: the red body, its hinge, the big blue lens, three lights, the screen below
    f'<rect x="8" y="5" width="32" height="38" rx="3.2" fill="{b}" stroke="{e}" stroke-width="1.2"/>'
    f'<path d="M34 5h2.8A3.2 3.2 0 0 1 40 8.2v31.6a3.2 3.2 0 0 1-3.2 3.2H34z" fill="{s}"/>'
    f'<rect x="8" y="5" width="5" height="38" rx="2" fill="{e}"/>'
    f'<path d="M15 8.5h8" stroke="{l}" stroke-width="1.4"/>'
    f'<circle cx="21" cy="16" r="6.2" fill="{WHITE}" stroke="{C["blue"][2]}" stroke-width="1"/>'
    f'<circle cx="21" cy="16" r="4.6" fill="{C["blue"][0]}"/><circle cx="19.6" cy="14.6" r="1.6" fill="{C["blue"][3]}"/>'
    f'<circle cx="30.5" cy="12" r="1.6" fill="#e8584f" stroke="{e}" stroke-width=".8"/><circle cx="34.5" cy="12" r="1.6" fill="{C["gold"][0]}" stroke="{e}" stroke-width=".8"/><circle cx="38" cy="12" r="1.3" fill="{C["green"][0]}" stroke="{e}" stroke-width=".8"/>'
    f'<rect x="16" y="26" width="19" height="11.5" rx="1.4" fill="{C["green"][3]}" stroke="{C["green"][2]}" stroke-width="1"/>'
    f'<path d="M18.5 30h9M18.5 33.5h12" stroke="{C["green"][2]}" stroke-width="1.2"/>')

b, s, e, l = C['slate']
S['faq'] = ('FAQs',
    # an Unown in its "?" form: the curl, its eye, the point below
    f'<path d="M13.5 17.5C13.5 10.6 18.2 6 24.6 6 31 6 35.5 10.4 35.5 16c0 5-3.2 7.6-6.4 9.6-2.6 1.6-3.6 3-3.6 5.4v2" fill="none" stroke="{e}" stroke-width="8.6"/>'
    f'<path d="M13.5 17.5C13.5 10.6 18.2 6 24.6 6 31 6 35.5 10.4 35.5 16c0 5-3.2 7.6-6.4 9.6-2.6 1.6-3.6 3-3.6 5.4v2" fill="none" stroke="{b}" stroke-width="6.2"/>'
    f'<path d="M16.5 13.2c1.3-2.6 3.6-4.2 6.6-4.6" fill="none" stroke="{l}" stroke-width="1.5"/>'
    f'<circle cx="24.8" cy="16.6" r="5.4" fill="{WHITE}" stroke="{e}" stroke-width="1.2"/>'
    f'<circle cx="25.6" cy="17" r="2.6" fill="{INK}"/><circle cx="24.6" cy="16" r=".9" fill="#fff"/>'
    f'<circle cx="25.5" cy="40" r="3.6" fill="{b}" stroke="{e}" stroke-width="1.2"/><circle cx="24.4" cy="38.9" r="1" fill="{l}"/>')

b, s, e, l = C['violet']
mb = ball(24, 24, 18, 'violet')
S['admin'] = ('Admin',
    # a Master Ball: the violet top with its two pink bumps and the M
    mb +
    f'<circle cx="16.5" cy="15.5" r="3.6" fill="#e66aa8" stroke="#9e3a6f" stroke-width="1"/><circle cx="31.5" cy="15.5" r="3.6" fill="#e66aa8" stroke="#9e3a6f" stroke-width="1"/>'
    f'<path d="M19.5 18.5v-7l4.5 4.6 4.5-4.6v7" fill="none" stroke="#fff" stroke-width="2"/>')

b, s, e, l = C['bronze']
S['logout'] = ('Log Out',
    # an Escape Rope: a coil of rope, its end running out to the way out
    f'<circle cx="20" cy="25" r="14" fill="none" stroke="{e}" stroke-width="6.4"/>'
    f'<circle cx="20" cy="25" r="14" fill="none" stroke="{b}" stroke-width="4.6"/>'
    f'<circle cx="20" cy="25" r="8" fill="none" stroke="{e}" stroke-width="6.4"/>'
    f'<circle cx="20" cy="25" r="8" fill="none" stroke="{s}" stroke-width="4.6"/>'
    f'<path d="M9 20.5a11.5 11.5 0 0 1 8-7" fill="none" stroke="{l}" stroke-width="1.4"/>'
    + ''.join(f'<path d="M{20 + 14 * __import__("math").cos(a):.2f} {25 + 14 * __import__("math").sin(a):.2f}l1.2 1.4" stroke="{e}" stroke-width="1"/>' for a in [k * 0.6 for k in range(10)]) +
    f'<path d="M33.5 21h7.5" stroke="{e}" stroke-width="6.4"/><path d="M33.5 21h7.5" stroke="{b}" stroke-width="4.6"/>'
    f'<path d="M37.5 14.5L44 21l-6.5 6.5" fill="none" stroke="{C["blue"][2]}" stroke-width="3.4"/>')

S['login'] = ('Log In', ball(24, 24, 18))

def build():
    syms = [sym(k, t, body) for k, (t, body) in S.items()]
    return ('<svg xmlns="http://www.w3.org/2000/svg" style="display:none">\n'
            '<!-- Big Boys Vault navigation icons (static/img/pk.svg), release 53: drawn by tools/pk_icons.py; change them there and run it. Original drawings. -->\n'
            + '\n'.join(syms) + '\n</svg>\n')

if __name__ == '__main__':
    svg = build()
    (R / 'static/img/pk.svg').write_text(svg, encoding='utf-8')
    if len(sys.argv) > 1:
        pv = pathlib.Path(sys.argv[1]); pv.mkdir(parents=True, exist_ok=True)
        cells = ''.join(f'<div class="c"><svg viewBox="0 0 48 48"><use href="#{k}"/></svg><span>{t}</span></div>' for k, (t, _) in S.items())
        page = f'''<!doctype html><meta charset="utf-8"><style>
body{{margin:0;font:13px system-ui;display:grid;grid-template-columns:1fr 1fr 1fr}}
.p{{padding:18px;display:grid;grid-template-columns:repeat(4,1fr);gap:14px}}
.c{{display:flex;flex-direction:column;align-items:center;gap:6px}}
.c svg{{width:56px;height:56px}} .s .c svg{{width:28px;height:28px}}
.d{{background:#1d2029;color:#ddd}} .l{{background:#f7f3ec;color:#222}} .m{{background:#dde2eb;color:#222}}
</style>{svg}<div class="p d">{cells}</div><div class="p l">{cells}</div><div class="p m s">{cells}</div>'''
        (pv / 'index.html').write_text(page, encoding='utf-8')
    print('ok', len(S))
