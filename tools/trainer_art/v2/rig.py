# A small figure rig for the trainer drawings (owner, 25 Nov 2026: "Base everything in body anatomy"). Each view is a
# skeleton of joints placed by the anatomy rulebook (reports/Free anime anatomy drawing references.md); body parts are
# grown round the bones with anime profiles (thigh full at the hip narrowing to the knee, calf bulging behind, a narrow
# ankle; shoulder bump, slim elbow, forearm wide near the elbow); clothes are grown round the body by the garment rules
# (loose jeans following the bone and hanging, wide sleeves, a boxy jacket hanging with gravity, folds at bends).
import math

def _sub(a, b): return (a[0] - b[0], a[1] - b[1])
def _add(a, b): return (a[0] + b[0], a[1] + b[1])
def _mul(a, k): return (a[0] * k, a[1] * k)
def _len(a): return math.hypot(a[0], a[1]) or 1e-9
def _norm(a): l = _len(a); return (a[0] / l, a[1] / l)

def smooth(points, closed=True):
    """Catmull-Rom through the points, as SVG cubic curves."""
    P = points
    n = len(P)
    if n < 3:
        return 'M' + ' L'.join(f'{x:.1f} {y:.1f}' for x, y in P)
    d = f'M{P[0][0]:.1f} {P[0][1]:.1f}'
    rng = range(n) if closed else range(n - 1)
    for i in rng:
        p0 = P[(i - 1) % n] if closed else P[max(i - 1, 0)]
        p1 = P[i]; p2 = P[(i + 1) % n] if closed else P[i + 1]
        p3 = P[(i + 2) % n] if closed else P[min(i + 2, n - 1)]
        c1 = _add(p1, _mul(_sub(p2, p0), 1 / 6)); c2 = _sub(p2, _mul(_sub(p3, p1), 1 / 6))
        d += f' C{c1[0]:.1f} {c1[1]:.1f} {c2[0]:.1f} {c2[1]:.1f} {p2[0]:.1f} {p2[1]:.1f}'
    return d + (' Z' if closed else '')

def _sample(bones, n):
    """Points and tangents along a polyline of bones, evenly by length, tangents eased round the joints."""
    segs = [(_sub(bones[i + 1], bones[i])) for i in range(len(bones) - 1)]
    lens = [_len(s) for s in segs]; total = sum(lens)
    out = []
    for k in range(n + 1):
        t = k / n; dist = t * total; i = 0
        while i < len(segs) - 1 and dist > lens[i]: dist -= lens[i]; i += 1
        u = min(dist / lens[i], 1.0)
        pos = _add(bones[i], _mul(segs[i], u))
        tan = _norm(segs[i])
        # ease the direction through the joint
        if u > 0.8 and i < len(segs) - 1:
            w = (u - 0.8) / 0.4; tan = _norm(_add(_mul(tan, 1 - w), _mul(_norm(segs[i + 1]), w)))
        if u < 0.2 and i > 0:
            w = (0.2 - u) / 0.4; tan = _norm(_add(_mul(tan, 1 - w), _mul(_norm(segs[i - 1]), w)))
        out.append((t, pos, tan))
    return out

def _interp(keys, t):
    """keys: [(t, value), ...] sorted; linear between."""
    for (t0, v0), (t1, v1) in zip(keys, keys[1:]):
        if t <= t1:
            u = (t - t0) / ((t1 - t0) or 1); return v0 + (v1 - v0) * u
    return keys[-1][1]

def limb(bones, left, right, n=28, cap=0.85, cap_start=None, cap_end=None):
    """A body part (or garment tube) round a chain of bones: `left`/`right` are [(t, radius)] profiles for each side
    (left = the side to the left of the bone's direction). Returns the smoothed closed path."""
    S = _sample(bones, n)
    L, R = [], []
    for t, p, tg in S:
        nrm = (-tg[1], tg[0])
        L.append(_add(p, _mul(nrm, _interp(left, t))))
        R.append(_sub(p, _mul(nrm, _interp(right, t))))
    t0, p0, g0 = S[0]; t1, p1, g1 = S[-1]
    ce = cap if cap_end is None else cap_end; cs = cap if cap_start is None else cap_start
    end = _add(p1, _mul(g1, ce * (_interp(left, 1) + _interp(right, 1)) / 2))
    start = _sub(p0, _mul(g0, cs * (_interp(left, 0) + _interp(right, 0)) / 2))
    pts = L + ([end] if ce > 0.01 else []) + R[::-1] + ([start] if cs > 0.01 else [])
    return smooth(pts)

def strip(bones, left, right, side, frac=0.38, n=28, t0=0.0, t1=1.0):
    """The shadow band along one side of a part ('left' or 'right'), `frac` of that side's radius wide."""
    S = [s for s in _sample(bones, n) if t0 <= s[0] <= t1]
    A, B = [], []
    for t, p, tg in S:
        nrm = (-tg[1], tg[0])
        if side == 'left':
            r = _interp(left, t); A.append(_add(p, _mul(nrm, r))); B.append(_add(p, _mul(nrm, r * (1 - frac))))
        else:
            r = _interp(right, t); A.append(_sub(p, _mul(nrm, r))); B.append(_sub(p, _mul(nrm, r * (1 - frac))))
    return smooth(A + B[::-1])

def point_on(bones, t):
    S = _sample(bones, 200); k = min(int(t * 200), 200); return S[k][1], S[k][2]

def across(bones, t, left, right, bow=4, frac=(0.85, 0.85)):
    """A fold line across a part at t: from near the left edge to near the right edge, bowed along the bone."""
    p, tg = point_on(bones, t); nrm = (-tg[1], tg[0])
    a = _add(p, _mul(nrm, _interp(left, t) * frac[0])); b = _sub(p, _mul(nrm, _interp(right, t) * frac[1]))
    m = _add(_mul(_add(a, b), 0.5), _mul(tg, bow))
    return f'M{a[0]:.1f} {a[1]:.1f} Q{m[0]:.1f} {m[1]:.1f} {b[0]:.1f} {b[1]:.1f}'

def angle_pt(origin, deg, length):
    r = math.radians(deg); return (origin[0] + math.cos(r) * length, origin[1] + math.sin(r) * length)

# ---- anatomy profiles for a kid of about 10 (head 130): radii in pixels, t = 0 at the top joint
THIGH_F = [(0, 30), (0.35, 27), (0.85, 21), (1, 20)]                 # front view, each side
CALF_OUT = [(0, 19), (0.28, 22), (0.75, 15), (1, 12)]                # the outer side bulges
CALF_IN = [(0, 18), (0.3, 20), (0.75, 14), (1, 11)]
THIGH_SIDE_FRONT = [(0, 31), (0.4, 28), (0.9, 19), (1, 18)]          # side view: the thigh bulges in front
THIGH_SIDE_BACK = [(0, 32), (0.3, 27), (0.9, 19), (1, 18)]
CALF_SIDE_FRONT = [(0, 16), (0.3, 15), (0.8, 12), (1, 11)]           # the shin is nearly straight
CALF_SIDE_BACK = [(0, 18), (0.28, 25), (0.75, 15), (1, 12)]          # the calf bulges behind
UPPER_ARM = [(0, 17), (0.2, 17), (0.6, 15), (1, 13)]
FOREARM_OUT = [(0, 14), (0.28, 15.5), (0.8, 11), (1, 10)]
FOREARM_IN = [(0, 13), (0.28, 14), (0.8, 10.5), (1, 9.5)]
# ---- clothes: loose jeans follow the bone and hang (nearly even width, a little wider at the hem where they bunch)
JEANS = [(0, 36), (0.5, 31), (0.95, 29), (1, 30)]
SLEEVE = [(0, 25), (0.5, 24), (1, 23)]
