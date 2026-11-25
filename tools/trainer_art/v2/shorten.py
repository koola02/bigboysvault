# Shorter figures (owner, 25 Nov 2026: "All characters look so long. Pls shorten them", then "For young characters
# shorten their height more accordingly"). The head stays exactly as drawn; everything below the neck is made shorter
# (scaled down in height about a line just under the chin), and the whole figure is moved down so the feet stay on the
# ground line. Young characters are also drawn smaller overall (about four-fifths of an adult's height; Brock, 15, a
# little less so). Applied to every finished drawing as a last step. The shortened body is drawn first; the unchanged
# head part goes over it and fades out over 12 units just above the line, so there is no seam.
import re

K = {'boy': 0.75, 'girl': 0.75, 'teen_m': 0.82, 'man': 0.88, 'woman': 0.88, 'old_m': 0.88}       # body below the neck
SCALE = {'boy': 0.88, 'girl': 0.88, 'teen_m': 0.95, 'man': 1.0, 'woman': 1.0, 'old_m': 1.0}       # the whole figure

def shorten(svg, y0, k, ground=800, scale=1.0):
    m = re.match(r'(<svg[^>]*>)(.*)(</svg>\s*)$', svg, re.S)
    head, inner, tail = m.groups()
    d = (ground - y0) * (1 - k)
    uid = f'sh{int(y0)}{int(k * 100)}'
    whole = f'translate(200 {ground}) scale({scale}) translate(-200 {-ground}) ' if scale != 1.0 else ''
    return (f'{head}\n  <defs>'
            f'<linearGradient id="{uid}g" gradientUnits="userSpaceOnUse" x1="0" y1="{y0 - 12:.1f}" x2="0" y2="{y0:.1f}"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient>'
            f'<mask id="{uid}m" maskUnits="userSpaceOnUse" x="-600" y="-600" width="1700" height="2200"><rect x="-600" y="-600" width="1700" height="{y0 + 602:.1f}" fill="url(#{uid}g)"/></mask>'
            f'<clipPath id="{uid}b"><rect x="-600" y="{y0 - 16:.1f}" width="1700" height="2000"/></clipPath></defs>\n'
            f'  <g transform="{whole}translate(0 {d:.1f})">\n'
            f'  <g clip-path="url(#{uid}b)"><g transform="translate(0 {y0:.1f}) scale(1 {k}) translate(0 {-y0:.1f})">{inner}</g></g>\n'
            f'  <g mask="url(#{uid}m)">{inner}</g>\n'
            f'  </g>\n{tail}')
