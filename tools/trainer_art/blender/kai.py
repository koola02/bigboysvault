# Kai Arden, an original young hero for Wild Adventures (designed 29 Nov 2026): sandy swept hair under a teal
# headband, bright teal eyes, a short orange windbreaker over a cream tee, olive cargo shorts, a rope satchel worn
# across the body, teal sneakers. About 1.38 m, facing -Y (the camera's front), A-pose for the turnaround.
# Needs toon_kit.py loaded first (exec). Builds into the scene "Trainers", collection "Kai".
import math
from mathutils import Vector


def build_kai():
    sc = scene('Trainers')
    col = collection(sc, 'Kai')
    root = empty('Kai', col)

    SKIN, SKIN_S = '#f6d0b0', '#e0a684'
    m_skin = toon('Kai skin', SKIN, SKIN_S, '#fde4cf')
    m_tee = toon('Kai tee', '#f3ecdc', '#cfc3a8')
    m_jak = toon('Kai jacket', '#f2782a', '#c2501a', '#ff9e58')
    m_jak2 = toon('Kai jacket trim', '#2fb8ac', '#1a8a82')
    m_sho = toon('Kai shorts', '#7d8c56', '#5b6a3a', '#98a86e')
    m_snk = toon('Kai sneakers', '#22a3a0', '#14726f', '#5ad0c8')
    m_sole = toon('Kai soles', '#f4f4f2', '#c8cad0')
    m_hair = toon('Kai hair', '#e0b45e', '#b48236', '#f6d894', steps=(0.34, 0.8))
    m_band = toon('Kai headband', '#1fa39a', '#127068', '#56d2c6')
    m_bag = toon('Kai satchel', '#a8743a', '#7a4e20', '#c89458')
    m_rope = toon('Kai rope', '#d8b070', '#a8803e')
    m_white, m_dark = flat('Eye white', '#ffffff'), flat('Kai eye line', '#1c1418')
    m_iris, m_iris2 = flat('Kai iris', '#1e9a88'), flat('Kai iris dark', '#0c4a42')
    m_pupil, m_mouth = flat('Kai pupil', '#08221e'), flat('Kai mouth', '#8a3a30')
    m_brow = flat('Kai brow', '#a87a36')

    # ---- body (only arms, knees-down and the neck show)
    sx = 1
    body_v = [(0, 0, 0.70), (0, 0, 0.80), (0, 0, 0.92), (0, 0, 1.03), (0, 0, 1.12),
              (0.074, 0, 0.66), (0.082, 0.004, 0.39), (0.085, 0.008, 0.27), (0.088, 0.0, 0.085),
              (-0.074, 0, 0.66), (-0.082, 0.004, 0.39), (-0.085, 0.008, 0.27), (-0.088, 0.0, 0.085),
              (0.135, 0, 1.0), (0.262, 0.005, 0.838), (0.31, 0.0, 0.77), (0.352, -0.005, 0.69),
              (-0.135, 0, 1.0), (-0.262, 0.005, 0.838), (-0.31, 0.0, 0.77), (-0.352, -0.005, 0.69)]
    body_e = [(0, 1), (1, 2), (2, 3), (3, 4), (0, 5), (5, 6), (6, 7), (7, 8), (0, 9), (9, 10), (10, 11), (11, 12),
              (2, 13), (13, 14), (14, 15), (15, 16), (2, 17), (17, 18), (18, 19), (19, 20)]
    body_r = [(0.10, 0.075), (0.088, 0.066), (0.10, 0.072), (0.046, 0.046), (0.04, 0.04),
              0.064, 0.044, 0.047, 0.032, 0.064, 0.044, 0.047, 0.032,
              0.046, 0.036, 0.036, 0.027, 0.046, 0.036, 0.036, 0.027]
    skin('Kai body', col, body_v, body_e, body_r, m_skin, root)

    # ---- tee showing at the front and below the jacket
    skin('Kai tee', col, [(0, 0, 0.7), (0, 0, 0.8), (0, 0, 0.93), (0, 0, 1.035)], [(0, 1), (1, 2), (2, 3)],
         [(0.104, 0.08), (0.098, 0.075), (0.112, 0.082), (0.054, 0.052)], m_tee, root)
    # ---- the windbreaker: short body, short sleeves with teal cuffs, a stand-up collar, open at the front
    jak = skin('Kai jacket', col, [(0, 0, 0.8), (0, 0, 0.93), (0, 0, 1.04), (0, 0.004, 1.1),
                                   (0.14, 0, 1.0), (0.222, 0.002, 0.9), (-0.14, 0, 1.0), (-0.222, 0.002, 0.9)],
               [(0, 1), (1, 2), (2, 3), (1, 4), (4, 5), (1, 6), (6, 7)],
               [(0.122, 0.094), (0.128, 0.098), (0.07, 0.066), (0.062, 0.058), 0.06, 0.053, 0.06, 0.053], m_jak, root, outline=0)
    # open at the front (a V widening downwards), open at the sleeve ends, the neck and the hem
    def jkeep(c, n):
        if c.y < -0.04 and abs(c.x) < 0.02 + 0.06 * max(0.0, (1.06 - c.z) / 0.26):
            return False
        if c.z > 1.095 or c.z < 0.805:
            return False
        if abs(c.x) > 0.205 and c.z < 0.925:
            return False
        return True
    bake(jak, jkeep, cloth=0.006, mat=m_jak)
    for s in (1, -1):
        blob(f'Kai cuff {s}', col, (s * 0.222, 0.002, 0.895), (0.05, 0.05, 0.018), m_jak2, root, rot=(0, s * math.radians(-36), 0))
    # teal zip tape down both front edges and a teal hem band
    for s in (1, -1):
        tube(f'Kai zip {s}', col, [(s * (0.02 + 0.06 * (1.06 - z) / 0.26), -0.1 + 0.03 * max(0, z - 0.99) / 0.1, z) for z in (1.09, 1.03, 0.96, 0.89, 0.82)],
             [0.006] * 5, m_jak2, root, outline=0.003)
    hem = [(0.128 * math.cos(math.tau * i / 30), 0.1 * math.sin(math.tau * i / 30) + 0.004, 0.812) for i in range(31)]
    hem = [p for p in hem if not (p[1] < -0.04 and abs(p[0]) < 0.085)]
    tube('Kai hem', col, hem, [0.01] * len(hem), m_jak2, root, outline=0.003)

    # ---- cargo shorts with side pockets
    skin('Kai shorts', col, [(0, 0, 0.745), (0.078, 0, 0.63), (0.085, 0, 0.47), (-0.078, 0, 0.63), (-0.085, 0, 0.47)],
         [(0, 1), (1, 2), (0, 3), (3, 4)], [(0.112, 0.088), 0.074, 0.066, 0.074, 0.066], m_sho, root)
    belt = [(0.114 * math.cos(math.tau * i / 30), 0.09 * math.sin(math.tau * i / 30), 0.75) for i in range(31)]
    tube('Kai belt', col, belt, [0.011] * 31, toon('Kai belt', '#4a3a2a', '#2e2418'), root, outline=0.003)
    for s in (1, -1):
        box(f'Kai pocket {s}', col, (s * 0.142, 0.0, 0.56), (0.012, 0.035, 0.04), m_sho, root, bevel=0.5, outline=0.004)

    # ---- sneakers: a rounded upper on a white sole, the toe pointing forward (-Y)
    for s in (1, -1):
        box(f'Kai sole {s}', col, (s * 0.09, -0.03, 0.018), (0.05, 0.1, 0.018), m_sole, root, bevel=0.6)
        box(f'Kai sneaker {s}', col, (s * 0.09, -0.025, 0.06), (0.047, 0.088, 0.042), m_snk, root, bevel=0.7)
        blob(f'Kai sock {s}', col, (s * 0.088, 0.0, 0.11), (0.034, 0.034, 0.02), m_sole, root)

    # ---- hands: a soft mitten with a thumb
    for s in (1, -1):
        blob(f'Kai hand {s}', col, (s * 0.366, -0.01, 0.648), (0.027, 0.02, 0.042), m_skin, root, rot=(0, s * math.radians(-24), 0))
        blob(f'Kai thumb {s}', col, (s * 0.35, -0.03, 0.665), (0.012, 0.012, 0.022), m_skin, root, rot=(math.radians(20), s * math.radians(-30), 0))

    # ---- head: round skull, cheeks narrowing to a small chin
    HC = Vector((0, 0, 1.235))

    def head_shape(p):
        x, y, z = p
        if z < 0:
            t = min(1, (-z / 0.13)) ** 1.6
            x *= 1 - 0.38 * t
            y *= 1 - 0.18 * t
            y -= 0.012 * t
        return (x, y, z)
    blob('Kai head', col, HC, (0.118, 0.112, 0.13), m_skin, root, shape=head_shape, segments=32)
    for s in (1, -1):
        blob(f'Kai ear {s}', col, (s * 0.112, 0.008, 1.225), (0.016, 0.022, 0.03), m_skin, root)

    # ---- face: big anime eyes, brows, a small nose and an open grin
    fy = -0.106
    for s in (1, -1):
        ex, ez = s * 0.046, 1.215
        n = (s * 0.32, -1, 0.02)
        disc(f'Kai eye white {s}', col, (ex, fy - 0.004, ez), (0.028, 0.034), m_white, root, normal=n)
        disc(f'Kai iris {s}', col, (ex - s * 0.002, fy - 0.006, ez - 0.002), (0.02, 0.029), m_iris2, root, normal=n)
        disc(f'Kai iris light {s}', col, (ex - s * 0.002, fy - 0.007, ez - 0.008), (0.016, 0.018), m_iris, root, normal=n)
        disc(f'Kai pupil {s}', col, (ex - s * 0.002, fy - 0.008, ez + 0.0), (0.008, 0.014), m_pupil, root, normal=n)
        disc(f'Kai shine {s}', col, (ex - s * 0.008 + 0.003, fy - 0.009, ez + 0.011), (0.006, 0.007), m_white, root, normal=n)
        # the upper lid: a thick dark arc over the eye
        disc(f'Kai lid {s}', col, (ex, fy - 0.0085, ez + 0.025), (0.032, 0.012), m_dark, root, normal=n,
             shape=lambda t: (math.cos(math.pi * t * 2) if t < 0.5 else math.cos(math.pi * (1 - t) * 2),
                              (0.9 * math.sin(math.pi * t * 2) if t < 0.5 else 0.25 * math.sin(math.pi * (1 - t) * 2))))
        disc(f'Kai brow {s}', col, (ex + s * 0.004, fy - 0.006, ez + 0.05), (0.026, 0.006), m_brow, root, normal=n, rot=s * math.radians(-8))
    disc('Kai nose', col, (0, fy - 0.022, 1.182), (0.005, 0.004), toon('Kai nose', SKIN_S, mix(SKIN_S, '#000000', 0.2)), root)
    disc('Kai mouth', col, (0, fy - 0.008, 1.148), (0.022, 0.012), m_mouth, root,
         shape=lambda t: (math.cos(math.tau * t), (0.35 if t < 0.5 else 1.0) * math.sin(math.tau * t)))
    disc('Kai teeth', col, (0, fy - 0.0095, 1.152), (0.017, 0.004), m_white, root)

    # ---- hair: a cap over the skull and tapered sandy clumps; swept to his left, longer at the back
    def cap_shape(p):
        x, y, z = p
        return (x, y, z)
    cap = blob('Kai hair cap', col, HC + Vector((0, 0.008, 0.02)), (0.126, 0.122, 0.128), m_hair, root, segments=32)
    me = cap.data
    import bmesh as _bm
    bm = _bm.new()
    bm.from_mesh(me)
    kill = [v for v in bm.verts if v.co.y < -0.02 and v.co.z < 0.03]
    _bm.ops.delete(bm, geom=kill, context='VERTS')
    bm.to_mesh(me)
    bm.free()

    def strand(name, root_pt, dirn, length, width, bend=(0, 0, -0.3)):
        a = Vector(root_pt)
        d = Vector(dirn).normalized()
        bv = Vector(bend)
        p1 = a + d * length * 0.45 + bv * length * 0.15
        p2 = a + d * length * 0.8 + bv * length * 0.4
        p3 = a + d * length + bv * length * 0.6
        return tube(name, col, [a, p1, p2, p3], [width, width * 0.8, width * 0.45, 0.002], m_hair, root, outline=0.004)

    hz = HC.z
    # bangs, sweeping across the forehead to his left (viewer's right) and down
    bangs = [(-0.07, -0.09, 0.1, (0.45, -0.25, -1), 0.085), (-0.035, -0.105, 0.105, (0.55, -0.3, -1), 0.09), (0.0, -0.108, 0.105, (0.6, -0.3, -1), 0.095),
             (0.035, -0.104, 0.1, (0.7, -0.3, -0.9), 0.09), (0.07, -0.09, 0.09, (0.8, -0.25, -0.8), 0.085), (0.1, -0.06, 0.07, (0.6, -0.1, -1), 0.09)]
    for i, (x, y, dz, d, L) in enumerate(bangs):
        strand(f'Kai bang {i}', (x, y, hz + dz), d, L, 0.024, bend=(0.1, -0.15, -0.2))
    # crown and top spikes, swept back and up a little
    tops = [(-0.08, -0.03, 0.12, (-0.5, 0.2, 0.6), 0.08), (-0.03, -0.04, 0.135, (-0.1, 0.3, 0.8), 0.085), (0.03, -0.035, 0.135, (0.2, 0.35, 0.75), 0.085),
            (0.08, -0.02, 0.12, (0.6, 0.25, 0.55), 0.08), (0.0, 0.03, 0.135, (0.0, 0.8, 0.5), 0.09), (-0.06, 0.05, 0.12, (-0.4, 0.8, 0.3), 0.085), (0.06, 0.05, 0.12, (0.4, 0.8, 0.3), 0.085)]
    for i, (x, y, dz, d, L) in enumerate(tops):
        strand(f'Kai top {i}', (x, y, hz + dz), d, L, 0.026, bend=(0, 0.25, -0.35))
    # sides and back, falling to the nape
    for i, ang in enumerate(range(-150, 151, 30)):
        a = math.radians(ang + 90)
        x, y = 0.115 * math.cos(a), 0.11 * math.sin(a)
        if y < -0.06:
            continue
        strand(f'Kai back {i}', (x, y, hz + 0.04), (x * 1.6, y * 1.6 + 0.02, -1), 0.13, 0.026, bend=(x * 0.6, y * 0.6, -0.1))

    # ---- teal headband across the forehead, knotted at the back with two tails
    tor_pts = []
    for i in range(25):
        a = math.tau * i / 24
        tor_pts.append((0.127 * math.cos(a), 0.121 * math.sin(a) + 0.008, hz + 0.055 + 0.03 * math.sin(a)))
    tube('Kai headband', col, tor_pts, [0.012] * len(tor_pts), m_band, root, outline=0.004)
    for s in (1, -1):
        tube(f'Kai band tail {s}', col, [(s * 0.01, 0.13, hz + 0.085), (s * 0.04, 0.165, hz + 0.03), (s * 0.06, 0.175, hz - 0.04)], [0.011, 0.009, 0.004], m_band, root, outline=0.003)

    # ---- the rope satchel: strap from his right shoulder across to the bag on his left hip
    strap = [(-0.1, -0.075, 1.02), (-0.04, -0.1, 0.94), (0.05, -0.105, 0.84), (0.12, -0.09, 0.76), (0.15, -0.06, 0.72)]
    tube('Kai strap', col, strap, [0.009] * len(strap), m_rope, root, outline=0.003)
    box('Kai satchel', col, (0.165, -0.035, 0.68), (0.03, 0.055, 0.05), m_bag, root, bevel=0.5)
    tube('Kai rope coil', col, [(0.196 + 0.002 * math.cos(math.tau * i / 16), -0.035 + 0.025 * math.cos(math.tau * i / 16), 0.68 + 0.025 * math.sin(math.tau * i / 16)) for i in range(17)],
         [0.006] * 17, m_rope, root, outline=0.002)

    stage(sc, col, height=1.45, center_z=0.71)
    return sc, root
