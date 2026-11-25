# Anime hair built lock by lock (owner, 25 Nov 2026: "Not that spiky but anime way of rendering it. Not the whole chunk
# of spike, just thin spikes. Follow the hair anatomy"). From the rulebook: hair is a helmet of volume in three masses
# (bangs, sides, back); each mass is many locks, every lock wide at the root, one gentle curve, a fine pointed tip;
# sizes vary; back locks darker, front locks lighter with a short highlight; locks overlap so no gaps show.
import math

def lock(rx, ry, ang, L, w, bend=0.0):
    """One lock: root centre (rx, ry), pointing `ang` degrees, `L` long, `w` wide at the root, bent sideways by `bend`
    (a fraction of the length; + curves to the lock's left)."""
    a = math.radians(ang); d = (math.cos(a), math.sin(a)); n = (-d[1], d[0])
    tip = (rx + d[0] * L + n[0] * bend * L * 0.35, ry + d[1] * L + n[1] * bend * L * 0.35)
    l = (rx + n[0] * w / 2, ry + n[1] * w / 2); r = (rx - n[0] * w / 2, ry - n[1] * w / 2)
    m = (rx + d[0] * L * 0.5, ry + d[1] * L * 0.5)
    c1 = (m[0] + n[0] * (w * 0.42 + bend * L * 0.22), m[1] + n[1] * (w * 0.42 + bend * L * 0.22))
    c2 = (m[0] - n[0] * (w * 0.42 - bend * L * 0.22), m[1] - n[1] * (w * 0.42 - bend * L * 0.22))
    return f'M{l[0]:.1f} {l[1]:.1f} Q{c1[0]:.1f} {c1[1]:.1f} {tip[0]:.1f} {tip[1]:.1f} Q{c2[0]:.1f} {c2[1]:.1f} {r[0]:.1f} {r[1]:.1f} Z'

def shine(rx, ry, ang, L, bend=0.0):
    """A short highlight stroke along a lock, a third of the way down."""
    a = math.radians(ang); d = (math.cos(a), math.sin(a)); n = (-d[1], d[0])
    p0 = (rx + d[0] * L * 0.18, ry + d[1] * L * 0.18); p1 = (rx + d[0] * L * 0.5 + n[0] * bend * L * 0.12, ry + d[1] * L * 0.5 + n[1] * bend * L * 0.12)
    return f'M{p0[0]:.1f} {p0[1]:.1f} L{p1[0]:.1f} {p1[1]:.1f}'

def group(locks, fill, line, width=1.6, hi=None):
    out = ''.join(f'    <path d="{lock(*k)}" fill="{fill}" stroke="{line}" stroke-width="{width}" stroke-linejoin="round"/>\n' for k in locks)
    if hi:
        out += ''.join(f'    <path d="{shine(k[0], k[1], k[2], k[3], k[5] if len(k) > 5 else 0)}" fill="none" stroke="{hi}" stroke-width="1.4" stroke-linecap="round"/>\n' for k in locks[::2])
    return out

def mirror_locks(locks):
    return [(400 - k[0], k[1], 180 - k[2], k[3], k[4], -(k[5] if len(k) > 5 else 0)) for k in locks]

HR, HRS, HRL, HRH = '#2a3044', '#1b1f2e', '#12141e', '#4b5a7e'

# ---------------------------------------------------------------- Ash, front (head frame; the cap's lower edge about y 100)
FRONT_BACK_L = [  # behind the head: a few soft locks curving back and down behind the ears, overlapping
    (157, 108, 198, 26, 11, 0.4), (155, 121, 186, 29, 11, -0.35), (156, 134, 172, 27, 11, 0.38), (161, 146, 156, 22, 10, -0.3)]
FRONT_SIDE_L = [  # in front of the ears: long thin locks hanging down over them
    (149, 98, 102, 50, 11, 0.15), (155, 100, 97, 54, 12, -0.1), (161, 101, 93, 46, 11, 0.12), (166, 102, 89, 34, 9, -0.1)]
FRONT_BANGS_BACK = [(176, 98, 90, 20, 11, 0.1), (188, 98, 88, 22, 11, -0.1), (212, 98, 92, 22, 11, 0.1), (224, 98, 90, 20, 11, -0.1)]
FRONT_BANGS = [  # three masses, the middle biggest, one long lock between the eyes
    (171, 100, 98, 22, 12, 0.15), (181, 100, 93, 28, 13, -0.12), (191, 100, 89, 24, 12, 0.1), (199, 100, 86, 38, 14, 0.18),
    (209, 100, 92, 27, 12, -0.12), (219, 100, 96, 30, 13, 0.12), (229, 100, 100, 24, 12, -0.1), (237, 100, 104, 20, 11, 0.1)]
def front_back_layer():
    base = f'    <path d="M150 98 C147 120 149 140 157 156 L243 156 C251 140 253 120 250 98 Z" fill="{HRS}" stroke="none"/>\n'
    return base + group(FRONT_BACK_L, HRS, HRL) + group(mirror_locks(FRONT_BACK_L), HRS, HRL)
def front_front_layer():
    return (group(FRONT_SIDE_L, HR, HRL, hi=HRH) + group(mirror_locks(FRONT_SIDE_L), HR, HRL, hi=HRH)
            + group(FRONT_BANGS_BACK, HRS, HRL) + group(FRONT_BANGS, HR, HRL, hi=HRH)
            + f'    <path d="M150 96 C176 102 224 102 250 96 L250 103 C224 108 176 108 150 103 Z" fill="{HRS}" stroke="none"/>\n')

# ---------------------------------------------------------------- Ash, side facing right (the cap's lower edge from (158,106) back to (246,102) front)
SIDE_BACK = [  # soft locks flowing back and down from under the cap, overlapping; the nape short so the neck shows
    (163, 110, 200, 34, 13, 0.38), (160, 123, 188, 37, 13, -0.34), (161, 137, 172, 34, 13, 0.36), (168, 148, 154, 28, 12, -0.32),
    (179, 155, 132, 22, 11, 0.3), (191, 158, 112, 15, 9, -0.2)]
SIDE_FRONT = [  # in front of the ear, hanging; then bangs forward under the bill
    (202, 104, 100, 44, 11, 0.12), (208, 104, 95, 50, 12, -0.1), (214, 105, 91, 40, 10, 0.1),
    (222, 101, 86, 26, 12, 0.12), (231, 101, 80, 24, 12, -0.1), (239, 101, 74, 21, 11, 0.12), (246, 102, 66, 16, 9, -0.1)]
def side_layers():
    """(back locks, the hair helmet over the skull, front locks) for the side head, drawn in that order round the face."""
    back = group(SIDE_BACK, HRS, HRL) + group([(k[0] + 7, k[1] + 4, k[2] - 6, k[3] - 9, k[4] - 2, -k[5]) for k in SIDE_BACK[:5]], HR, HRL, hi=HRH)
    # (the helmet covers the whole skull under the cap; it has no outline of its own, only its visible back edge is
    # outlined, so nothing peeks out round the cap)
    helmet = (f'    <path d="M214 106 L240 104 C244 86 234 58 200 54 C166 52 144 74 141 100 C139 124 146 148 160 160 C170 165 181 165 189 161 L197 150 L205 120 Z" fill="{HR}" stroke="none"/>\n'
              f'    <path d="M152 92 C143 104 140 120 142 136 C145 150 152 158 162 162 C172 166 182 165 189 161" fill="none" stroke="{HRL}" stroke-width="2.2" stroke-linecap="round"/>\n'
              f'    <path d="M146 132 C146 146 154 156 166 161 C176 164 184 164 189 161 L195 152 C180 156 162 150 152 134 Z" fill="{HRS}" stroke="none"/>\n'
              f'    <path d="M170 110 C162 118 158 128 158 138 M186 108 C180 118 178 128 178 138" fill="none" stroke="{HRH}" stroke-width="1.4" stroke-linecap="round"/>\n')
    front = group(SIDE_FRONT, HR, HRL, hi=HRH)
    return back, helmet, front

# ---------------------------------------------------------------- Ash, back (the cap's lower edge about y 104)
def back_layer():
    base = f'    <path d="M150 100 C146 122 150 144 160 158 C176 170 224 170 240 158 C250 144 254 122 250 100 Z" fill="{HRS}" stroke="none"/>\n'
    # fewer, softer locks fanning down from under the cap, overlapping, lengths varied; the nape at about the ears' bottom
    row1 = [(156, 104, 112, 52, 18, 0.32), (172, 104, 100, 62, 19, -0.3), (188, 104, 93, 66, 19, 0.28), (204, 104, 87, 66, 19, -0.3),
            (220, 104, 80, 62, 19, 0.3), (236, 104, 70, 54, 18, -0.32)]
    row2 = [(164, 106, 104, 48, 16, -0.3), (180, 106, 96, 54, 16, 0.3), (197, 106, 90, 56, 17, -0.26), (213, 106, 84, 54, 16, 0.3),
            (230, 106, 76, 48, 16, -0.3)]
    sides = [(153, 112, 198, 24, 10, 0.4), (151, 126, 182, 24, 10, -0.35)]
    return base + group(row1, HRS, HRL) + group(sides, HRS, HRL) + group(mirror_locks(sides), HRS, HRL) + group(row2, HR, HRL, hi=HRH)
