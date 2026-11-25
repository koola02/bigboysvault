# Ash, fifth pass (owner: "Make sure the clothes follow the natural gravity and standard fashion measures. The collar
# and the shirt overall still look off"). The jacket rebuilt as a real garment hangs: neckline round the base of the
# neck, a collar standing on it (taller at the back, its top edge rolling out), shoulder seams to the shoulder points,
# sleeves set into the armholes; the body hanging straight down from the shoulders and chest (no tilt against gravity),
# the hem level, lifted a little under the raised arm, pull folds from that armpit to the other hip, drop folds from the
# chest, a little bunching above the hem; the raised arm's sleeve slid back toward the shoulder, bunched.
import pathlib
p = pathlib.Path(__file__).parent / 'ash-kalos.svg'
s = p.read_text(encoding='utf-8')
def rep(o, n):
    global s
    assert s.count(o) == 1, (s.count(o), o[:80]); s = s.replace(o, n)

# the upper body no longer tilted; the head sits on the neck again with a small tilt of its own
rep('  <g transform="rotate(-5 200 420)">\n', '  <g>\n')
assert s.count('translate(-20 7) rotate(7 200 176)') == 2
s = s.replace('translate(-20 7) rotate(7 200 176)', 'translate(0 6) rotate(5 200 176)')

# the jacket
i = s.index('  <!-- the black shirt at the waist')
j = s.index('  <!-- his left arm (our right)')
JACKET = '''  <!-- the jacket, hung as a real one hangs (see the note at the top of fix_ash5.py) -->
  <g stroke="#142a66" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">
    <path d="M128 396 Q200 408 278 402 L280 422 Q200 432 126 418 Z" fill="#2b2b35" stroke="#15151b"/>
    <path d="M178 210 C177 198 178 188 182 182 C194 178 206 178 218 182 C222 188 223 198 222 210 Z" fill="#1e3f96"/>
    <path d="M182 206 L128 222 C122 236 124 252 132 266 C131 302 129 350 128 398 Q200 410 278 406 C276 356 271 304 268 270 C276 256 280 242 276 228 L218 206 C212 214 206 218 200 218 C194 218 188 214 182 206 Z" fill="#2f6ad0"/>
    <path d="M226 214 L276 228 C280 242 276 256 268 270 C271 304 276 356 278 406 Q262 408 246 409 C248 352 244 300 236 262 C232 244 228 228 226 214 Z" fill="#2447a8" stroke="none"/>
    <path d="M182 206 L128 222 M218 206 L276 228 M128 222 C122 236 124 252 132 266 M276 228 C280 242 276 256 268 270" fill="none" stroke-width="1.4"/>
    <path d="M139 270 C139 312 137 356 137 400 M261 274 C262 318 264 360 266 404" fill="none" stroke="#eef1f8" stroke-width="5"/>
    <path d="M128 388 Q200 400 278 396 L278 406 Q200 410 128 398 Z" fill="#eef1f8" stroke="#6a7390"/>
    <path d="M197 252 L203 252 L203 408 L197 408 Z" fill="#eef1f8" stroke="#6a7390" stroke-width="1.4"/>
    <path d="M187 214 L213 214 L200 254 Z" fill="#2b2b35" stroke="#15151b" stroke-width="2"/>
    <path d="M184 210 C176 228 184 246 197 258 L200 254 C193 240 191 226 194 214 Z" fill="#eef1f8" stroke="#6a7390" stroke-width="2"/>
    <path d="M216 210 C224 228 216 246 203 258 L200 254 C207 240 209 226 206 214 Z" fill="#d7dbe6" stroke="#6a7390" stroke-width="2"/>
    <path d="M178 210 C173 200 170 190 166 178 C174 181 181 185 186 188 C186 197 188 206 193 214 Z" fill="#2f6ad0"/>
    <path d="M222 210 C227 200 230 190 234 178 C226 181 219 185 214 188 C214 197 212 206 207 214 Z" fill="#2447a8"/>
    <path d="M166 178 C174 181 181 185 186 188 M234 178 C226 181 219 185 214 188" fill="none" stroke="#eef1f8" stroke-width="2.4"/>
    <g fill="#2447a8" stroke="none">
      <path d="M136 274 C158 296 178 312 198 322 C176 318 154 302 138 284 Z"/>
      <path d="M138 302 C154 318 170 332 190 342 C170 342 154 330 140 314 Z"/>
      <path d="M166 244 C162 288 164 330 170 372 L164 372 C158 330 158 288 162 246 Z"/>
      <path d="M156 378 C160 386 160 392 156 398 L150 398 C154 392 154 386 150 380 Z"/>
      <path d="M182 382 C184 388 184 394 182 400 L176 400 C178 394 178 388 176 384 Z"/>
    </g>
    <path d="M136 274 C158 296 178 312 198 322 M138 302 C154 318 170 332 190 342 M162 246 C158 288 158 330 164 372" fill="none" stroke-width="1.4"/>
    <path d="M150 380 C154 386 154 392 150 398 M176 384 C178 390 178 396 176 400 M228 384 C226 390 226 396 228 402 M254 380 C252 388 252 396 256 402" fill="none" stroke-width="1.4"/>
    <path d="M236 262 C242 300 246 350 246 404" fill="none" stroke-width="1.4"/>
  </g>
'''
s = s[:i] + JACKET + s[j:]

# the raised arm's sleeve: slid back toward the shoulder and bunched there
rep('''    <path d="M-26 -8 C-32 20 -36 48 -36 78 L36 78 C36 48 32 20 26 -8 Z" fill="#2f6ad0" stroke="#142a66"/>
    <path d="M8 -6 C16 22 20 50 22 78 L36 78 C36 48 32 20 26 -8 Z" fill="#2447a8" stroke="none"/>
    <path d="M-24 14 C-12 24 2 26 16 20 M-30 38 C-16 48 2 50 22 42 M-28 58 C-18 64 -8 66 2 64" fill="none" stroke="#142a66" stroke-width="1.4"/>
    <path d="M-36 70 L36 70 L36 80 L-36 80 Z" fill="#eef1f8" stroke="#6a7390"/>
    <path d="M-34 80 C-20 88 20 88 34 80 L30 76 C16 82 -16 82 -30 76 Z" fill="#14306e" stroke="none"/>''',
'''    <path d="M-30 -10 C-36 14 -37 36 -34 58 L34 58 C37 36 36 14 30 -10 Z" fill="#2f6ad0" stroke="#142a66"/>
    <path d="M8 -8 C16 14 20 36 22 58 L34 58 C37 36 36 14 30 -10 Z" fill="#2447a8" stroke="none"/>
    <path d="M-28 4 L-14 10 L-24 16 L-6 22 M-32 30 C-18 38 4 38 24 30 M-32 44 C-18 50 4 50 26 46" fill="none" stroke="#142a66" stroke-width="1.4"/>
    <path d="M-34 50 L34 50 L34 60 L-34 60 Z" fill="#eef1f8" stroke="#6a7390"/>
    <path d="M-32 60 C-18 68 18 68 32 60 L28 56 C14 62 -14 62 -28 56 Z" fill="#14306e" stroke="none"/>''')

# where the raised sleeve meets the jacket's armhole: one piece of cloth, bunched
rep('  <!-- his left arm (our right)', '''  <!-- the raised sleeve's root joined to the armhole -->
  <g stroke="#142a66" stroke-linejoin="round" stroke-linecap="round">
    <path d="M128 220 C140 216 150 220 154 226 L112 258 C120 264 128 268 136 270 C128 254 124 236 128 220 Z" fill="#2f6ad0" stroke="none"/>
    <path d="M154 226 C140 236 126 246 112 258" fill="none" stroke-width="1.6"/>
    <path d="M134 236 L126 246 M142 240 L132 252" fill="none" stroke-width="1.4"/>
  </g>
  <!-- his left arm (our right)''')
p.write_text(s, encoding='utf-8')
print('ok')
