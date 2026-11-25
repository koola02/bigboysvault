# Ash, fourth pass (owner: "The sleeves still look fitted and the collar doesn't look right and still looks so fitted").
# From the zoomed reference: the collar flares up and out away from the neck (popped), a white facing curves from it down
# the front opening to the zip; the sleeves are wide, nearly to the elbow, the arm thin inside with a gap.
import pathlib
p = pathlib.Path(__file__).parent / 'ash-kalos.svg'
s = p.read_text(encoding='utf-8')
def rep(o, n):
    global s
    assert s.count(o) == 1, (s.count(o), o[:80]); s = s.replace(o, n)

# ---- the collar
rep('''    <path d="M182 190 C190 186 210 186 218 190 L220 212 L180 212 Z" fill="#eef1f8" stroke="#6a7390" stroke-width="2"/>
    <path d="M190 204 L210 204 L200 236 Z" fill="#2b2b35" stroke="#15151b" stroke-width="2"/>
    <path d="M176 220 C170 208 170 194 176 182 C182 184 188 186 192 188 C188 198 190 214 198 234 L190 236 C184 232 179 226 176 220 Z" fill="#2f6ad0"/>
    <path d="M224 220 C230 208 230 194 224 182 C218 184 212 186 208 188 C212 198 210 214 202 234 L210 236 C216 232 221 226 224 220 Z" fill="#2447a8"/>
    <path d="M192 188 C188 198 190 214 198 234 M208 188 C212 198 210 214 202 234" fill="none" stroke="#eef1f8" stroke-width="3"/>
    <path d="M176 182 C182 184 188 186 192 188 M224 182 C218 184 212 186 208 188" fill="none" stroke="#142a66" stroke-width="2"/>''',
'''    <!-- the back of the collar behind the neck, then the black shirt in the V -->
    <path d="M172 200 C186 190 214 190 228 200 L226 212 C212 204 188 204 174 212 Z" fill="#2447a8"/>
    <path d="M186 204 L214 204 L200 250 Z" fill="#2b2b35" stroke="#15151b" stroke-width="2"/>
    <!-- each side: a white facing down the front opening, the blue collar flaring up and out away from the neck -->
    <path d="M182 200 C178 216 184 234 196 252 L203 252 C194 234 190 216 192 200 Z" fill="#eef1f8" stroke="#6a7390" stroke-width="2"/>
    <path d="M218 200 C222 216 216 234 204 252 L197 252 C206 234 210 216 208 200 Z" fill="#d7dbe6" stroke="#6a7390" stroke-width="2"/>
    <path d="M182 200 C174 196 164 188 158 176 C170 178 182 184 190 192 L182 216 C174 214 166 214 156 218 C160 210 170 204 182 200 Z" fill="#2f6ad0"/>
    <path d="M218 200 C226 196 236 188 242 176 C230 178 218 184 210 192 L218 216 C226 214 234 214 244 218 C240 210 230 204 218 200 Z" fill="#2447a8"/>
    <path d="M158 176 C170 178 182 184 190 192 M242 176 C230 178 218 184 210 192" fill="none" stroke="#eef1f8" stroke-width="2.4"/>''')

# ---- the raised arm: the upper arm first, then a wide sleeve nearly to the elbow over it
rep('''    <path d="M-24 -6 C-26 20 -24 40 -22 54 L22 54 C24 40 26 20 24 -6 Z" fill="#2f6ad0" stroke="#142a66"/>
    <path d="M6 -6 C12 20 14 40 16 54 L22 54 C24 40 26 20 24 -6 Z" fill="#2447a8" stroke="none"/>
    <path d="M-20 10 C-10 18 0 20 10 16 M-18 28 C-8 34 4 34 14 30" fill="none" stroke="#142a66" stroke-width="1.4"/>
    <path d="M-23 44 L23 44 L22 58 L-22 58 Z" fill="#eef1f8" stroke="#6a7390"/>
    <path d="M-20 58 C-22 72 -19 88 -14 102 C-8 107 8 107 14 102 C19 88 22 72 20 58 Z" fill="#f5c9a2" stroke="#8a4f3c"/>
    <path d="M4 60 C8 74 10 88 12 100 L16 102 C17 88 18 74 19 58 Z" fill="#e3a07f" stroke="none"/>''',
'''    <path d="M-18 40 C-20 62 -18 84 -14 102 C-8 107 8 107 14 102 C18 84 20 62 18 40 Z" fill="#f5c9a2" stroke="#8a4f3c"/>
    <path d="M4 44 C8 66 10 86 12 100 L16 102 C18 84 20 62 18 40 Z" fill="#e3a07f" stroke="none"/>
    <path d="M-26 -8 C-32 20 -36 48 -36 78 L36 78 C36 48 32 20 26 -8 Z" fill="#2f6ad0" stroke="#142a66"/>
    <path d="M8 -6 C16 22 20 50 22 78 L36 78 C36 48 32 20 26 -8 Z" fill="#2447a8" stroke="none"/>
    <path d="M-24 14 C-12 24 2 26 16 20 M-30 38 C-16 48 2 50 22 42 M-28 58 C-18 64 -8 66 2 64" fill="none" stroke="#142a66" stroke-width="1.4"/>
    <path d="M-36 70 L36 70 L36 80 L-36 80 Z" fill="#eef1f8" stroke="#6a7390"/>
    <path d="M-34 80 C-20 88 20 88 34 80 L30 76 C16 82 -16 82 -30 76 Z" fill="#14306e" stroke="none"/>''')

# ---- the Poké Ball arm: the upper arm first, then a wide sleeve nearly to the elbow, a gap at its opening
rep('''    <path d="M276 222 C292 226 304 240 308 258 L310 276 C296 282 278 282 266 276 L264 254 Z" fill="#2f6ad0" stroke="#142a66"/>
    <path d="M288 228 C300 238 306 250 308 262 L310 276 C302 278 296 280 290 280 Z" fill="#2447a8" stroke="none"/>
    <path d="M272 236 C282 242 290 252 292 262 M268 250 C276 256 282 262 284 270" fill="none" stroke="#142a66" stroke-width="1.4"/>
    <path d="M310 266 C296 272 278 272 266 266 L266 280 C278 286 296 286 310 280 Z" fill="#eef1f8" stroke="#6a7390"/>
    <path d="M268 280 L306 280 C312 296 316 314 314 332 C306 342 294 344 286 340 C278 322 270 300 268 280 Z" fill="#f5c9a2" stroke="#8a4f3c"/>''',
'''    <path d="M276 270 L304 270 C312 290 316 314 314 332 C306 342 294 344 286 340 C280 318 276 296 276 270 Z" fill="#f5c9a2" stroke="#8a4f3c"/>
    <path d="M272 218 C294 222 314 240 322 264 L330 304 C314 316 286 318 266 310 L260 256 Z" fill="#2f6ad0" stroke="#142a66"/>
    <path d="M292 226 C308 238 318 254 322 270 L330 304 C320 310 308 314 298 314 Z" fill="#2447a8" stroke="none"/>
    <path d="M270 238 C284 246 294 258 298 272 M266 262 C278 270 288 280 292 292 M300 236 C304 248 306 260 306 272" fill="none" stroke="#142a66" stroke-width="1.4"/>
    <path d="M330 294 C314 306 286 308 266 300 L266 310 C286 318 314 316 330 304 Z" fill="#eef1f8" stroke="#6a7390"/>
    <path d="M268 310 C288 320 314 318 328 306 L324 302 C310 312 288 314 272 306 Z" fill="#14306e" stroke="none"/>''')
p.write_text(s, encoding='utf-8')
print('ok')
