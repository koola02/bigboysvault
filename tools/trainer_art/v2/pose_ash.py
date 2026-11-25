# Ash: from a stiff front stance to an anime pose (owner: "it looks robotic"): weight on his right leg (our left), that
# hip up, the shoulders tilted the other way, the head tilted back again (a curved line of action); the free leg bent
# with the foot turned out; narrower hips under the boxy jacket; a wider laughing mouth.
import pathlib, re
p = pathlib.Path(__file__).parent / 'ash-kalos.svg'
s = p.read_text(encoding='utf-8')

def block(start, end):
    i = s.index(start); j = s.index(end, i) if end else len(s)
    return s[i:j]

A = block('  <!-- the back of the hair', '  <!-- his right arm (our left)')
B = block('  <!-- his right arm (our left)', '  <!-- legs:')
E = block('  <!-- the black shirt at the waist', '  <!-- his left arm (our right)')
F = block('  <!-- his left arm (our right)', '  <!-- neck, the head')
G = block('  <!-- neck, the head', '  <!-- the face: big tall eyes')
H = block('  <!-- the face: big tall eyes', '  <!-- bangs:')
I = block('  <!-- bangs:', '  <!-- the cap:')
J = block('  <!-- the cap:', '</svg>')

# the neck goes with the body; ears and face with the head
neck = re.search(r'    <path d="M183 168 L217 168.*?\n    <path d="M183 174 Q200 196 217 174.*?\n', G, re.S).group(0)
G_head = G.replace(neck, '')
NECK = '  <g stroke="#8a4f3c" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">\n' + neck + '  </g>\n'

# a wider laughing mouth
H = H.replace('<path d="M184 163 C186 180 214 180 216 163 C206 166 194 166 184 163 Z" fill="#7a2a2c" stroke="#6a1c22" stroke-width="2"/>',
              '<path d="M177 161 C181 188 219 188 223 161 C208 166 192 166 177 161 Z" fill="#7a2a2c" stroke="#6a1c22" stroke-width="2"/>')
H = H.replace('<path d="M185 163.5 C194 166 206 166 215 163.5 L214 167 C206 169 194 169 186 167 Z" fill="#fbfbff"/>',
              '<path d="M178 161.6 C192 166 208 166 222 161.6 L221 165.5 C208 169 192 169 179 165.5 Z" fill="#fbfbff"/>')
H = H.replace('<path d="M191 174 Q200 179 209 174 Q200 170 191 174 Z" fill="#e98a86"/>',
              '<path d="M188 177 Q200 185 212 177 Q200 171 188 177 Z" fill="#e98a86"/>')
assert 'M177 161' in H and 'M188 177' in H

LEGS = '''  <!-- legs: roomy jeans on narrower hips; his weight on our-left leg (that hip up, the foot under his head), the free
       leg bent at the knee with the foot turned out -->
  <g stroke="#26355a" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">
    <path d="M144 414 C138 478 148 560 162 626 C166 662 168 702 172 738 C174 752 176 762 176 770 L212 770 C212 744 210 704 208 664 C208 646 210 634 210 626 C208 560 206 500 204 460 Z" fill="#5a77a2"/>
    <path d="M204 460 C210 512 218 562 232 612 C238 650 252 700 264 742 C266 752 268 760 270 768 L306 762 C300 730 292 690 286 650 C282 626 282 612 280 600 C278 540 272 470 260 414 Z" fill="#5a77a2"/>
    <path d="M186 476 C190 546 194 606 196 648 C198 700 200 740 202 770 L212 770 C212 744 210 704 208 664 C208 646 210 634 210 626 C208 560 206 500 204 460 Z" fill="#3f5284" stroke="none"/>
    <path d="M248 476 C256 540 266 600 272 642 C280 690 290 730 298 764 L306 762 C300 730 292 690 286 650 C282 626 282 612 280 600 C278 540 272 470 260 414 Z" fill="#3f5284" stroke="none"/>
    <path d="M142 398 Q200 406 262 404 L262 452 Q232 460 204 468 Q172 458 144 448 Z" fill="#5a77a2"/>
    <path d="M236 410 Q252 408 262 404 L262 452 Q250 456 240 460 Z" fill="#3f5284" stroke="none"/>
    <path d="M204 440 L204 478" fill="none" stroke-width="1.4"/>
    <path d="M160 606 Q180 620 206 612 M236 598 Q256 612 280 600" fill="none" stroke-width="1.4"/>
    <path d="M214 486 Q236 540 240 590 M160 500 Q168 520 166 540" fill="none" stroke-width="1.4"/>
    <path d="M176 750 L188 758 L200 750 L210 756 M266 748 L278 756 L290 748 L302 754" fill="none" stroke-width="1.4"/>
  </g>
  <!-- sneakers: the standing foot forward, the free foot turned out -->
  <g stroke="#6a1420" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">
    <path d="M176 762 L212 762 C216 774 218 788 216 798 C208 806 186 808 164 806 C150 804 146 796 152 788 C158 778 168 770 176 762 Z" fill="#e0353a"/>
    <path d="M148 796 C166 804 198 806 216 800 L216 808 C198 814 166 814 148 806 Z" fill="#eef0f4" stroke="#6a7390"/>
    <path d="M182 764 L206 764 L204 778 L184 778 Z" fill="#eef0f4" stroke="#6a7390" stroke-width="1.4"/>
    <path d="M186 769 L202 769 M186 774 L202 774" fill="none" stroke="#6a7390" stroke-width="1.2"/>
    <path d="M156 790 C170 784 190 784 208 790" fill="none" stroke="#2c2d36" stroke-width="4"/>
    <g transform="rotate(-14 288 786)">
      <path d="M268 762 L306 762 C314 770 322 780 328 790 C332 800 324 806 308 806 C290 806 274 804 266 798 C260 786 262 774 268 762 Z" fill="#e0353a"/>
      <path d="M262 800 C278 806 312 808 330 800 L330 808 C312 814 278 814 262 806 Z" fill="#eef0f4" stroke="#6a7390"/>
      <path d="M274 764 L298 764 L300 778 L278 778 Z" fill="#eef0f4" stroke="#6a7390" stroke-width="1.4"/>
      <path d="M278 769 L296 769 M279 774 L297 774" fill="none" stroke="#6a7390" stroke-width="1.2"/>
      <path d="M270 790 C286 784 306 784 322 790" fill="none" stroke="#2c2d36" stroke-width="4"/>
      <path d="M304 770 C312 778 320 786 324 796 L312 800 C310 790 306 780 300 772 Z" fill="#b2234a" stroke="none"/>
    </g>
  </g>
'''

# the body tilts one way (shoulders down on our left), the head tilts back the other way and sits on the moved neck
TORSO = '  <g transform="rotate(-5 200 420)">\n' + B + E + F + NECK + '  </g>\n'
HEAD_BACK = '  <g transform="translate(-20 1) rotate(7 200 176)">\n' + A + '  </g>\n'
HEAD = '  <g transform="translate(-20 1) rotate(7 200 176)">\n' + G_head + H + I + J + '  </g>\n'
head_of_file = s[:s.index('  <!-- the back of the hair')]
out = head_of_file + HEAD_BACK + LEGS + TORSO + HEAD + '</svg>\n'
p.write_text(out, encoding='utf-8')
print('ok')
